// backend/routes/botRoutes.js
const express = require('express');
const router = express.Router();

// Create User model if using CommonJS
const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  walletAddress: { type: String, required: true, unique: true, index: true },
  username: String,
  tpPct: { type: Number, default: 20 },
  slPct: { type: Number, default: 10 },
  plan: { type: String, default: 'FREE' },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

const User = mongoose.models.User || mongoose.model('User', userSchema);

const tradeSchema = new mongoose.Schema({
  walletAddress: { type: String, required: true, index: true },
  tokenMint: String,
  amountIn: Number,
  lpInitial: Number,
  poolAddress: String,
  buyTx: String,
  sellTx: String,
  status: { type: String, default: 'OPEN' },
  tpPct: Number,
  slPct: Number,
  createdAt: { type: Date, default: Date.now }
});

const Trade = mongoose.models.Trade || mongoose.model('Trade', tradeSchema);

// Get user settings
router.get('/settings/:walletAddress', async (req, res) => {
  try {
    const { walletAddress } = req.params;
    let user = await User.findOne({ walletAddress });
    
    if (!user) {
      // Create default settings if user doesn't exist
      user = new User({
        walletAddress,
        tpPct: 20,
        slPct: 10,
        plan: 'FREE'
      });
      await user.save();
    }
    
    res.json({
      success: true,
      settings: {
        tp: user.tpPct || 20,
        sl: user.slPct || 10,
        plan: user.plan || 'FREE'
      }
    });
  } catch (error) {
    console.error('Error fetching user settings:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Update user settings
router.post('/settings', async (req, res) => {
  try {
    const { walletAddress, tp, sl } = req.body;
    
    if (!walletAddress) {
      return res.status(400).json({ 
        success: false, 
        error: 'Wallet address is required' 
      });
    }
    
    let user = await User.findOne({ walletAddress });
    
    if (!user) {
      user = new User({ 
        walletAddress,
        tpPct: tp,
        slPct: sl 
      });
    } else {
      user.tpPct = tp;
      user.slPct = sl;
      user.updatedAt = new Date();
    }
    
    await user.save();
    
    res.json({ 
      success: true, 
      message: 'Settings saved successfully',
      settings: {
        tp: user.tpPct,
        sl: user.slPct
      }
    });
  } catch (error) {
    console.error('Error saving user settings:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Get user trades
router.get('/trades/:walletAddress', async (req, res) => {
  try {
    const { walletAddress } = req.params;
    
    const trades = await Trade.find({ walletAddress })
      .sort({ createdAt: -1 })
      .limit(50);
    
    res.json({ success: true, trades });
  } catch (error) {
    console.error('Error fetching trades:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Create new trade
router.post('/trade', async (req, res) => {
  try {
    const { 
      walletAddress, 
      tokenMint, 
      amountIn, 
      lpInitial, 
      poolAddress, 
      buyTx, 
      tpPct, 
      slPct 
    } = req.body;
    
    if (!walletAddress || !tokenMint || !buyTx) {
      return res.status(400).json({ 
        success: false, 
        error: 'Missing required fields' 
      });
    }
    
    const trade = new Trade({
      walletAddress,
      tokenMint,
      amountIn,
      lpInitial,
      poolAddress,
      buyTx,
      tpPct,
      slPct,
      status: 'OPEN'
    });
    
    await trade.save();
    
    res.json({ 
      success: true, 
      message: 'Trade created successfully',
      trade 
    });
  } catch (error) {
    console.error('Error creating trade:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Update trade (close position)
router.put('/trade/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { sellTx, status } = req.body;
    
    const trade = await Trade.findById(id);
    
    if (!trade) {
      return res.status(404).json({ 
        success: false, 
        error: 'Trade not found' 
      });
    }
    
    if (sellTx) trade.sellTx = sellTx;
    if (status) trade.status = status;
    
    await trade.save();
    
    res.json({ 
      success: true, 
      message: 'Trade updated successfully',
      trade 
    });
  } catch (error) {
    console.error('Error updating trade:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

module.exports = router;
