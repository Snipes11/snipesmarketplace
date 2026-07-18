const { getDexScreenerPrice } = require('./priceFeeds');
const { sellToken } = require('./jupiterSwap');
const Wallet = require('../../models/Wallet');
const BotConfig = require('../../models/BotConfig');
const mongoose = require('mongoose');

// Define Trade schema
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
  // Advanced tracking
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

const CHECK_INTERVAL = 10000; // 10 seconds

/**
 * Start trading bot that monitors positions
 */
async function startTradingBot() {
  console.log('🤖 Trading Bot started - Monitoring positions');

  setInterval(async () => {
    try {
      // Get all pending buy positions
      const positions = await Trade.find({
        type: 'buy',
        status: 'pending'
      });

      for (const position of positions) {
        try {
          await monitorPosition(position);
        } catch (error) {
          console.error(`Error monitoring position ${position._id}:`, error.message);
        }
      }
    } catch (error) {
      console.error('Trading bot error:', error.message);
    }
  }, CHECK_INTERVAL);
}

/**
 * Monitor a single position for TP/SL, partial sells, and trailing stop
 */
async function monitorPosition(position) {
  try {
    // Get current price
    const priceData = await getDexScreenerPrice(position.mint);

    if (!priceData || !priceData.priceNative) {
      return;
    }

    const currentPrice = priceData.priceNative;
    const entryPrice = position.entryPrice;

    if (!entryPrice) {
      return;
    }

    // Calculate profit/loss percentage
    const pnlPercent = ((currentPrice - entryPrice) / entryPrice) * 100;

    // Get user config
    const config = await BotConfig.findOne({ walletAddress: position.walletAddress });

    if (!config) {
      return;
    }

    // Initialize tracking fields if not exists
    if (!position.highestPrice) {
      position.highestPrice = currentPrice;
      position.partialSellsExecuted = position.partialSellsExecuted || [];
    }

    // Update highest price for trailing stop
    if (currentPrice > position.highestPrice) {
      position.highestPrice = currentPrice;
      await position.save();
    }

    let sellPercentage = 100; // Default: sell entire position
    let sellReason = '';

    // Check Partial Sells
    if (config.partialSellEnabled && config.partialSells && config.partialSells.length > 0) {
      for (const partialSell of config.partialSells) {
        const alreadyExecuted = position.partialSellsExecuted.includes(partialSell.profitTarget);
        
        if (!alreadyExecuted && pnlPercent >= partialSell.profitTarget) {
          sellPercentage = partialSell.percentage;
          sellReason = `Partial Sell: ${partialSell.percentage}% at +${pnlPercent.toFixed(2)}%`;
          position.partialSellsExecuted.push(partialSell.profitTarget);
          await executeSell(position, currentPrice, sellReason, config, sellPercentage);
          return; // Exit after partial sell
        }
      }
    }

    // Check Trailing Stop-Loss
    if (config.trailingStopEnabled && position.highestPrice) {
      const dropFromPeak = ((position.highestPrice - currentPrice) / position.highestPrice) * 100;
      
      if (dropFromPeak >= config.trailingStopDistance) {
        sellReason = `Trailing Stop: ${dropFromPeak.toFixed(2)}% drop from peak`;
        await executeSell(position, currentPrice, sellReason, config, 100);
        return;
      }
    }

    // Check Take Profit (full exit)
    if (pnlPercent >= config.takeProfit) {
      sellReason = `Take Profit hit: +${pnlPercent.toFixed(2)}%`;
      await executeSell(position, currentPrice, sellReason, config, 100);
      return;
    }

    // Check Stop Loss (full exit)
    if (pnlPercent <= -config.stopLoss) {
      sellReason = `Stop Loss hit: ${pnlPercent.toFixed(2)}%`;
      await executeSell(position, currentPrice, sellReason, config, 100);
      return;
    }

  } catch (error) {
    console.error('Monitor position error:', error.message);
  }
}

/**
 * Execute sell order (full or partial)
 */
async function executeSell(position, exitPrice, reason, config, sellPercentage = 100) {
  try {
    // Get wallet
    const wallet = await Wallet.findOne({
      userId: position.userId,
      isMainRpc: true
    });

    if (!wallet) {
      console.error(`No wallet found for position ${position._id}`);
      return;
    }

    // Decrypt private key
    const privateKey = wallet.getPrivateKey();

    // Get token balance to sell
    const { getTokenBalance } = require('./jupiterSwap');
    const tokenBalance = await getTokenBalance(wallet.publicKey, position.mint);

    if (tokenBalance === 0) {
      console.log(`No tokens to sell for position ${position._id}`);
      position.status = 'completed';
      position.exitReason = 'No tokens in wallet';
      position.completedAt = new Date();
      await position.save();
      return;
    }

    // Calculate amount to sell based on percentage
    const amountToSell = (tokenBalance * sellPercentage) / 100;
    console.log(`🔄 Selling ${sellPercentage}% (${amountToSell} tokens) of ${position.mint}`);

    // Execute sell (convert to lamports)
    const tokenAmount = Math.floor(amountToSell * 1e9);
    const result = await sellToken(
      privateKey,
      position.mint,
      tokenAmount,
      config.slippage,
      config.priorityFee
    );

    if (!result.success) {
      console.error(`Sell failed for ${position.mint}:`, result.error);
      return;
    }

    // Update trade record
    if (sellPercentage === 100) {
      // Full exit - close position
      position.status = 'completed';
      position.exitPrice = exitPrice;
      position.exitReason = reason;
      position.completedAt = new Date();
    } else {
      // Partial exit - keep position open, record partial sell
      if (!position.partialSells) {
        position.partialSells = [];
      }
      position.partialSells.push({
        percentage: sellPercentage,
        price: exitPrice,
        reason: reason,
        signature: result.signature,
        timestamp: new Date()
      });
    }
    await position.save();

    // Calculate final P&L
    const pnl = ((exitPrice - position.entryPrice) / position.entryPrice) * 100;

    console.log(`✅ Sell executed: ${result.signature} | ${sellPercentage}% | P&L: ${pnl.toFixed(2)}%`);

    // Send notification
    await notifySell(position.userId, position, pnl, result.signature, reason, sellPercentage);

  } catch (error) {
    console.error('Execute sell error:', error.message);
  }
}

/**
 * Send sell notification to Discord
 */
async function notifySell(userId, position, pnl, signature, reason, sellPercentage = 100) {
  try {
    const { getDiscordBot } = require('./discordBot');
    const bot = getDiscordBot();

    if (!bot) return;

    const user = await bot.users.fetch(userId);
    if (!user) return;

    const emoji = pnl > 0 ? '🎉' : '😞';
    const pnlColor = pnl > 0 ? '+' : '';
    const exitType = sellPercentage === 100 ? 'POSITION CLOSED' : `PARTIAL SELL (${sellPercentage}%)`;

    await user.send(
      `${emoji} **${exitType}**\n\n` +
      `Token: \`${position.mint.slice(0, 12)}...\`\n` +
      `Reason: **${reason}**\n` +
      `P&L: **${pnlColor}${pnl.toFixed(2)}%**\n` +
      `Invested: ${position.amount} SOL\n` +
      `TX: https://solscan.io/tx/${signature}`
    );
  } catch (error) {
    console.error('Notification error:', error.message);
  }
}

module.exports = { startTradingBot };
