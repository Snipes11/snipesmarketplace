/**
 * Trading Bot Dashboard - Backend API
 * Endpoints for managing bot configuration and viewing positions
 */

const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');

// Import models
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

const botConfigSchema = new mongoose.Schema({
  walletAddress: { type: String, required: true, unique: true },
  userId: String,
  takeProfit: { type: Number, default: 50 },
  stopLoss: { type: Number, default: 20 },
  slippage: { type: Number, default: 1 },
  priorityFee: { type: Number, default: 0.0001 },
  trailingStopEnabled: { type: Boolean, default: false },
  trailingStopDistance: { type: Number, default: 10 },
  partialSellEnabled: { type: Boolean, default: false },
  partialSells: [{
    profitTarget: Number,
    percentage: Number
  }],
  rugProtection: { type: Boolean, default: true },
  autoMonitor: { type: Boolean, default: false },
  isActive: { type: Boolean, default: true },
  createdAt: { type: Date, default: Date.now }
});

const Trade = mongoose.models.Trade || mongoose.model("Trade", tradeSchema);
const BotConfig = mongoose.models.BotConfig || mongoose.model("BotConfig", botConfigSchema);

/**
 * GET /api/trading-bot/config/:walletAddress
 * Get bot configuration for a wallet
 */
router.get('/config/:walletAddress', async (req, res) => {
  try {
    const { walletAddress } = req.params;
    
    let config = await BotConfig.findOne({ walletAddress });
    
    if (!config) {
      // Create default config
      config = await BotConfig.create({
        walletAddress,
        takeProfit: 50,
        stopLoss: 20,
        slippage: 1,
        priorityFee: 0.0001,
        trailingStopEnabled: false,
        trailingStopDistance: 10,
        partialSellEnabled: false,
        partialSells: [],
        rugProtection: true,
        autoMonitor: false,
        isActive: false
      });
    }
    
    res.json({ success: true, config });
  } catch (error) {
    console.error('Get config error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * POST /api/trading-bot/config
 * Update bot configuration
 */
router.post('/config', async (req, res) => {
  try {
    const { walletAddress, ...configData } = req.body;
    
    if (!walletAddress) {
      return res.status(400).json({ success: false, error: 'Wallet address required' });
    }
    
    const config = await BotConfig.findOneAndUpdate(
      { walletAddress },
      { walletAddress, ...configData },
      { upsert: true, new: true }
    );
    
    res.json({ success: true, config });
  } catch (error) {
    console.error('Update config error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * GET /api/trading-bot/positions/:walletAddress
 * Get active positions for a wallet
 */
router.get('/positions/:walletAddress', async (req, res) => {
  try {
    const { walletAddress } = req.params;
    const { status = 'pending' } = req.query;
    
    const positions = await Trade.find({
      walletAddress,
      type: 'buy',
      status
    }).sort({ createdAt: -1 }).limit(50);
    
    // Calculate current P&L for each position
    const positionsWithPnL = await Promise.all(positions.map(async (pos) => {
      const pnl = pos.exitPrice 
        ? ((pos.exitPrice - pos.entryPrice) / pos.entryPrice) * 100
        : null;
      
      return {
        ...pos.toObject(),
        currentPnL: pnl
      };
    }));
    
    res.json({ success: true, positions: positionsWithPnL });
  } catch (error) {
    console.error('Get positions error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * GET /api/trading-bot/history/:walletAddress
 * Get trade history (completed positions)
 */
router.get('/history/:walletAddress', async (req, res) => {
  try {
    const { walletAddress } = req.params;
    const { limit = 20 } = req.query;
    
    const history = await Trade.find({
      walletAddress,
      status: 'completed'
    }).sort({ completedAt: -1 }).limit(parseInt(limit));
    
    // Calculate statistics
    const stats = {
      totalTrades: history.length,
      profitableTrades: 0,
      totalPnL: 0,
      avgPnL: 0,
      bestTrade: 0,
      worstTrade: 0
    };
    
    history.forEach(trade => {
      if (trade.entryPrice && trade.exitPrice) {
        const pnl = ((trade.exitPrice - trade.entryPrice) / trade.entryPrice) * 100;
        stats.totalPnL += pnl;
        
        if (pnl > 0) stats.profitableTrades++;
        if (pnl > stats.bestTrade) stats.bestTrade = pnl;
        if (pnl < stats.worstTrade) stats.worstTrade = pnl;
      }
    });
    
    if (stats.totalTrades > 0) {
      stats.avgPnL = stats.totalPnL / stats.totalTrades;
      stats.winRate = (stats.profitableTrades / stats.totalTrades) * 100;
    }
    
    res.json({ success: true, history, stats });
  } catch (error) {
    console.error('Get history error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * POST /api/trading-bot/toggle
 * Toggle bot on/off
 */
router.post('/toggle', async (req, res) => {
  try {
    const { walletAddress, isActive } = req.body;
    
    if (!walletAddress) {
      return res.status(400).json({ success: false, error: 'Wallet address required' });
    }
    
    const config = await BotConfig.findOneAndUpdate(
      { walletAddress },
      { isActive },
      { upsert: true, new: true }
    );
    
    res.json({ 
      success: true, 
      isActive: config.isActive,
      message: config.isActive ? 'Trading bot activated' : 'Trading bot deactivated'
    });
  } catch (error) {
    console.error('Toggle bot error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * DELETE /api/trading-bot/position/:id
 * Manually close a position
 */
router.delete('/position/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { reason = 'Manual close' } = req.body;
    
    const position = await Trade.findByIdAndUpdate(
      id,
      {
        status: 'completed',
        exitReason: reason,
        completedAt: new Date()
      },
      { new: true }
    );
    
    if (!position) {
      return res.status(404).json({ success: false, error: 'Position not found' });
    }
    
    res.json({ success: true, position });
  } catch (error) {
    console.error('Close position error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * GET /api/trading-bot/stats/:walletAddress
 * Get overall bot statistics
 */
router.get('/stats/:walletAddress', async (req, res) => {
  try {
    const { walletAddress } = req.params;
    
    const [config, activeTrades, completedTrades] = await Promise.all([
      BotConfig.findOne({ walletAddress }),
      Trade.countDocuments({ walletAddress, status: 'pending', type: 'buy' }),
      Trade.find({ walletAddress, status: 'completed' })
    ]);
    
    let totalPnL = 0;
    let profitableTrades = 0;
    
    completedTrades.forEach(trade => {
      if (trade.entryPrice && trade.exitPrice) {
        const pnl = ((trade.exitPrice - trade.entryPrice) / trade.entryPrice) * 100;
        totalPnL += pnl;
        if (pnl > 0) profitableTrades++;
      }
    });
    
    const stats = {
      isActive: config?.isActive || false,
      activePositions: activeTrades,
      completedTrades: completedTrades.length,
      totalPnL: totalPnL.toFixed(2),
      winRate: completedTrades.length > 0 
        ? ((profitableTrades / completedTrades.length) * 100).toFixed(2)
        : 0,
      config: config ? {
        takeProfit: config.takeProfit,
        stopLoss: config.stopLoss,
        trailingStop: config.trailingStopEnabled,
        partialSells: config.partialSellEnabled
      } : null
    };
    
    res.json({ success: true, stats });
  } catch (error) {
    console.error('Get stats error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

module.exports = router;
