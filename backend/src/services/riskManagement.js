const BotConfig = require('../../models/BotConfig');
const mongoose = require('mongoose');

// Trade schema
const tradeSchema = new mongoose.Schema({
  walletAddress: { type: String, required: true },
  mint: { type: String, required: true },
  amount: Number,
  type: { type: String, enum: ['buy', 'sell'], required: true },
  status: { type: String, enum: ['pending', 'completed', 'failed'], default: 'pending' },
  userId: String,
  entryPrice: Number,
  exitPrice: Number,
  exitReason: String,
  completedAt: Date,
  tokenAmount: Number,
  signature: String,
  highestPrice: Number,
  partialSellsExecuted: [Number],
  partialSells: [{
    percentage: Number,
    price: Number,
    reason: String,
    signature: String,
    timestamp: Date
  }],
  createdAt: { type: Date, default: Date.now },
});

const Trade = mongoose.models.Trade || mongoose.model("Trade", tradeSchema);

// Track last trade times for cooldown
const lastTradeTime = new Map();

/**
 * Check if user can make a new trade
 */
async function canTrade(userId, config) {
  const checks = {
    canTrade: true,
    reasons: []
  };

  try {
    // Check max open positions
    if (config.maxOpenPositions > 0) {
      const openPositions = await Trade.countDocuments({
        userId: userId,
        type: 'buy',
        status: 'pending'
      });

      if (openPositions >= config.maxOpenPositions) {
        checks.canTrade = false;
        checks.reasons.push(`Max open positions reached (${openPositions}/${config.maxOpenPositions})`);
      }
    }

    // Check daily loss limit
    if (config.maxDailyLoss > 0) {
      const todayStart = new Date();
      todayStart.setHours(0, 0, 0, 0);

      const todayTrades = await Trade.find({
        userId: userId,
        status: 'completed',
        completedAt: { $gte: todayStart }
      });

      let totalLoss = 0;
      for (const trade of todayTrades) {
        if (trade.entryPrice && trade.exitPrice) {
          const pnl = trade.exitPrice - trade.entryPrice;
          if (pnl < 0) {
            totalLoss += Math.abs(pnl * trade.amount);
          }
        }
      }

      if (totalLoss >= config.maxDailyLoss) {
        checks.canTrade = false;
        checks.reasons.push(`Daily loss limit reached (${totalLoss.toFixed(4)}/${config.maxDailyLoss} SOL)`);
      }
    }

    // Check cooldown period
    if (config.cooldownMinutes > 0) {
      const lastTrade = lastTradeTime.get(userId);
      if (lastTrade) {
        const minutesSinceLastTrade = (Date.now() - lastTrade) / 60000;
        if (minutesSinceLastTrade < config.cooldownMinutes) {
          checks.canTrade = false;
          const remainingMinutes = (config.cooldownMinutes - minutesSinceLastTrade).toFixed(1);
          checks.reasons.push(`Cooldown active (${remainingMinutes} minutes remaining)`);
        }
      }
    }

    return checks;
  } catch (error) {
    console.error('Can trade check error:', error.message);
    return {
      canTrade: false,
      reasons: ['Error checking trade permissions']
    };
  }
}

/**
 * Check if token is blacklisted or not whitelisted
 */
async function isTokenAllowed(tokenMint, config) {
  // Check blacklist
  if (config.blacklist && config.blacklist.includes(tokenMint)) {
    return {
      allowed: false,
      reason: 'Token is blacklisted'
    };
  }

  // Check whitelist (if enabled)
  if (config.whitelist && config.whitelist.length > 0) {
    if (!config.whitelist.includes(tokenMint)) {
      return {
        allowed: false,
        reason: 'Token not in whitelist'
      };
    }
  }

  return {
    allowed: true,
    reason: null
  };
}

/**
 * Record trade execution for cooldown tracking
 */
function recordTrade(userId) {
  lastTradeTime.set(userId, Date.now());
}

/**
 * Get trading statistics for user
 */
async function getTradingStats(userId, days = 7) {
  try {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    const trades = await Trade.find({
      userId: userId,
      status: 'completed',
      completedAt: { $gte: startDate }
    });

    let totalTrades = trades.length;
    let wins = 0;
    let losses = 0;
    let totalPnl = 0;
    let totalVolume = 0;

    for (const trade of trades) {
      if (trade.entryPrice && trade.exitPrice) {
        const pnl = ((trade.exitPrice - trade.entryPrice) / trade.entryPrice) * 100;
        totalPnl += pnl;
        totalVolume += trade.amount;

        if (pnl > 0) {
          wins++;
        } else {
          losses++;
        }
      }
    }

    const winRate = totalTrades > 0 ? (wins / totalTrades) * 100 : 0;
    const avgPnl = totalTrades > 0 ? totalPnl / totalTrades : 0;

    return {
      period: `${days} days`,
      totalTrades,
      wins,
      losses,
      winRate: winRate.toFixed(2) + '%',
      avgPnl: avgPnl.toFixed(2) + '%',
      totalVolume: totalVolume.toFixed(4) + ' SOL',
      totalPnl: totalPnl.toFixed(2) + '%'
    };
  } catch (error) {
    console.error('Get trading stats error:', error.message);
    return null;
  }
}

/**
 * Check if trading should be paused due to performance
 */
async function shouldPauseTrading(userId) {
  try {
    const stats = await getTradingStats(userId, 1); // Last 24 hours

    if (!stats) {
      return { shouldPause: false, reason: null };
    }

    // Pause if win rate is below 20% with at least 5 trades
    if (stats.totalTrades >= 5 && parseFloat(stats.winRate) < 20) {
      return {
        shouldPause: true,
        reason: `Low win rate: ${stats.winRate} (last 24h)`
      };
    }

    // Pause if average P&L is less than -30% with at least 3 trades
    if (stats.totalTrades >= 3 && parseFloat(stats.avgPnl) < -30) {
      return {
        shouldPause: true,
        reason: `High average loss: ${stats.avgPnl} (last 24h)`
      };
    }

    return { shouldPause: false, reason: null };
  } catch (error) {
    return { shouldPause: false, reason: null };
  }
}

module.exports = {
  canTrade,
  isTokenAllowed,
  recordTrade,
  getTradingStats,
  shouldPauseTrading
};
