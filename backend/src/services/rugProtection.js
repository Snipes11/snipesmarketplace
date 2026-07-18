const { Connection, PublicKey } = require('@solana/web3.js');
const mongoose = require('mongoose');

// Import models (they're defined inline in tradeCommands.js, so we recreate them here)
const BotConfig = require('../../models/BotConfig');

// Define Trade schema inline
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
  createdAt: { type: Date, default: Date.now },
});

const Trade = mongoose.models.Trade || mongoose.model("Trade", tradeSchema);

// Store price history for active trades
const priceHistory = new Map();

/**
 * Monitor active trades for rug protection
 * Checks price every 5 seconds and closes position if drop exceeds threshold within 1 minute
 */
async function startRugProtectionMonitor() {
  console.log('🛡️ Rug Protection Monitor started');
  
  setInterval(async () => {
    try {
      // Get all active trades
      const activeTrades = await Trade.find({ 
        status: 'pending',
        type: 'buy'
      });

      for (const trade of activeTrades) {
        const config = await BotConfig.findOne({ walletAddress: trade.walletAddress });
        
        if (!config || config.rugProtection === 0) continue;

        // Get current price
        const currentPrice = await getTokenPrice(trade.mint);
        
        if (!currentPrice) continue;

        // Initialize price history for this trade if not exists
        if (!priceHistory.has(trade._id.toString())) {
          priceHistory.set(trade._id.toString(), []);
        }

        const history = priceHistory.get(trade._id.toString());
        const now = Date.now();

        // Add current price to history
        history.push({ price: currentPrice, timestamp: now });

        // Remove prices older than 1 minute
        const oneMinuteAgo = now - 60000;
        const recentPrices = history.filter(p => p.timestamp > oneMinuteAgo);
        priceHistory.set(trade._id.toString(), recentPrices);

        // Check if we have enough history (at least 2 data points)
        if (recentPrices.length < 2) continue;

        // Get highest price in last minute
        const highestPrice = Math.max(...recentPrices.map(p => p.price));
        
        // Calculate price drop percentage
        const priceDrop = ((highestPrice - currentPrice) / highestPrice) * 100;

        // If price dropped more than threshold, close position
        if (priceDrop >= config.rugProtection) {
          console.log(`🚨 RUG DETECTED! Trade ${trade._id}: Price dropped ${priceDrop.toFixed(2)}% in 1 minute`);
          
          await closePosition(trade, currentPrice, priceDrop);
          
          // Clean up price history
          priceHistory.delete(trade._id.toString());

          // Send notification to user
          await notifyRugDetection(trade, priceDrop, config.rugProtection);
        }
      }

      // Clean up history for completed/cancelled trades
      const activeTradeIds = new Set(activeTrades.map(t => t._id.toString()));
      for (const [tradeId] of priceHistory) {
        if (!activeTradeIds.has(tradeId)) {
          priceHistory.delete(tradeId);
        }
      }

    } catch (error) {
      console.error('Rug protection monitor error:', error.message);
    }
  }, 5000); // Check every 5 seconds
}

/**
 * Get current token price from Solana
 * @param {string} mint - Token mint address
 * @returns {number|null} Current price in SOL
 */
async function getTokenPrice(mint) {
  try {
    // TODO: Implement actual price fetching from Jupiter/Raydium/etc
    // For now, return mock price for testing
    const mockPrice = Math.random() * 0.1; // Random price between 0-0.1 SOL
    return mockPrice;
  } catch (error) {
    console.error('Error fetching token price:', error.message);
    return null;
  }
}

/**
 * Close position and update trade status
 * @param {Object} trade - Trade document
 * @param {number} exitPrice - Exit price
 * @param {number} priceDrop - Percentage drop
 */
async function closePosition(trade, exitPrice, priceDrop) {
  try {
    trade.status = 'completed';
    trade.exitPrice = exitPrice;
    trade.exitReason = `Rug protection triggered: ${priceDrop.toFixed(2)}% drop`;
    trade.completedAt = new Date();
    await trade.save();

    console.log(`✅ Position closed for trade ${trade._id}`);
  } catch (error) {
    console.error('Error closing position:', error.message);
  }
}

/**
 * Send notification to user about rug detection
 * @param {Object} trade - Trade document
 * @param {number} priceDrop - Percentage drop
 * @param {number} threshold - Rug protection threshold
 */
async function notifyRugDetection(trade, priceDrop, threshold) {
  try {
    // Get Discord bot instance
    const { getDiscordBot } = require('./discordBot');
    const bot = getDiscordBot();
    
    if (!bot || !trade.userId) return;

    const user = await bot.users.fetch(trade.userId);
    if (!user) return;

    await user.send(
      `🚨 **RUG PROTECTION ACTIVATED**\n\n` +
      `Your position in \`${trade.mint.slice(0, 8)}...\` was automatically closed.\n\n` +
      `📉 Price dropped **${priceDrop.toFixed(2)}%** within 1 minute\n` +
      `⚙️ Your threshold: **${threshold}%**\n` +
      `💰 Position size: **${trade.amount} SOL**\n\n` +
      `This helped protect you from a potential rug pull!`
    );

    console.log(`📨 Notification sent to user ${trade.userId}`);
  } catch (error) {
    console.error('Error sending rug notification:', error.message);
  }
}

module.exports = { startRugProtectionMonitor };
