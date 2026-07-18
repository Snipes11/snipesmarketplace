const express = require('express');
const router = express.Router();
const Wallet = require('../models/Wallet');
const BotConfig = require('../models/BotConfig');
const mongoose = require('mongoose');
const { Connection, PublicKey, Keypair, LAMPORTS_PER_SOL } = require('@solana/web3.js');
const bs58 = require('bs58');

// Get or create Trade model
const tradeSchema = new mongoose.Schema({
  userId: String,
  walletAddress: { type: String, index: true },
  mint: String,
  tokenMint: String,
  amount: Number,
  amountIn: Number,
  type: { type: String, enum: ['buy', 'sell'] },
  status: { type: String, default: 'pending' },
  entryPrice: Number,
  exitPrice: Number,
  exitReason: String,
  completedAt: Date,
  lpInitial: Number,
  poolAddress: String,
  buyTx: String,
  sellTx: String,
  tpPct: Number,
  slPct: Number,
  createdAt: { type: Date, default: Date.now },
});

const Trade = mongoose.models.Trade || mongoose.model('Trade', tradeSchema);

// Get all wallets for a user
router.get('/wallets/:userId', async (req, res) => {
  try {
    const wallets = await Wallet.find({ userId: req.params.userId });
    
    // Update balances
    for (const wallet of wallets) {
      try {
        const connection = new Connection(wallet.rpcUrl);
        const balance = await connection.getBalance(new PublicKey(wallet.publicKey));
        wallet.balance = balance / LAMPORTS_PER_SOL;
        await wallet.save();
      } catch (e) {
        console.error('Balance fetch error:', e.message);
      }
    }
    
    res.json(wallets.map(w => ({
      _id: w._id,
      label: w.label,
      publicKey: w.publicKey,
      rpcUrl: w.rpcUrl,
      isMainRpc: w.isMainRpc,
      balance: w.balance,
      createdAt: w.createdAt
    })));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Add new wallet
router.post('/wallets', async (req, res) => {
  try {
    const { userId, label, privateKey, rpcUrl, isMainRpc } = req.body;
    
    if (!userId || !label || !privateKey) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    // Validate private key and get public key
    let keypair;
    try {
      const privateKeyBytes = bs58.decode(privateKey);
      keypair = Keypair.fromSecretKey(privateKeyBytes);
    } catch (e) {
      return res.status(400).json({ error: 'Invalid private key format' });
    }

    // If this is the main RPC, unset others
    if (isMainRpc) {
      await Wallet.updateMany({ userId }, { isMainRpc: false });
    }

    const wallet = new Wallet({
      userId,
      label,
      publicKey: keypair.publicKey.toString(),
      rpcUrl: rpcUrl || 'https://api.mainnet-beta.solana.com',
      isMainRpc: isMainRpc || false
    });

    wallet.setPrivateKey(privateKey);
    await wallet.save();

    // Get initial balance
    try {
      const connection = new Connection(wallet.rpcUrl);
      const balance = await connection.getBalance(keypair.publicKey);
      wallet.balance = balance / LAMPORTS_PER_SOL;
      await wallet.save();
    } catch (e) {}

    res.json({
      _id: wallet._id,
      label: wallet.label,
      publicKey: wallet.publicKey,
      rpcUrl: wallet.rpcUrl,
      isMainRpc: wallet.isMainRpc,
      balance: wallet.balance
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Update wallet
router.put('/wallets/:id', async (req, res) => {
  try {
    const { label, rpcUrl, isMainRpc } = req.body;
    const wallet = await Wallet.findById(req.params.id);
    
    if (!wallet) {
      return res.status(404).json({ error: 'Wallet not found' });
    }

    if (label) wallet.label = label;
    if (rpcUrl) wallet.rpcUrl = rpcUrl;
    
    if (isMainRpc !== undefined) {
      if (isMainRpc) {
        await Wallet.updateMany({ userId: wallet.userId }, { isMainRpc: false });
      }
      wallet.isMainRpc = isMainRpc;
    }

    await wallet.save();
    res.json(wallet);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Delete wallet
router.delete('/wallets/:id', async (req, res) => {
  try {
    const wallet = await Wallet.findByIdAndDelete(req.params.id);
    if (!wallet) {
      return res.status(404).json({ error: 'Wallet not found' });
    }
    res.json({ message: 'Wallet deleted' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get bot configuration
router.get('/config/:userId', async (req, res) => {
  try {
    let config = await BotConfig.findOne({ userId: req.params.userId });
    
    if (!config) {
      const wallet = await Wallet.findOne({ userId: req.params.userId, isMainRpc: true });
      if (wallet) {
        config = new BotConfig({
          userId: req.params.userId,
          walletAddress: wallet.publicKey
        });
        await config.save();
      }
    }
    
    res.json(config || {});
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Update bot configuration
router.post('/config', async (req, res) => {
  try {
    const { userId, ...settings } = req.body;
    
    let config = await BotConfig.findOne({ userId });
    
    if (!config) {
      // Try to find main RPC wallet first, then any wallet
      let wallet = await Wallet.findOne({ userId, isMainRpc: true });
      if (!wallet) {
        wallet = await Wallet.findOne({ userId });
      }
      if (!wallet) {
        console.log('No wallet found for userId:', userId);
        return res.status(400).json({ error: 'Please add a wallet first' });
      }
      config = new BotConfig({ userId, walletAddress: wallet.publicKey, ...settings });
    } else {
      Object.assign(config, settings);
    }
    
    await config.save();
    res.json(config);
  } catch (error) {
    console.error('Config save error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Toggle bot on/off (compatibility endpoint)
router.post('/trading-bot/toggle', async (req, res) => {
  try {
    const { walletAddress, isActive } = req.body;
    
    if (!walletAddress) {
      return res.status(400).json({ success: false, error: 'Wallet address required' });
    }
    
    let config = await BotConfig.findOne({ walletAddress });
    
    if (!config) {
      // Create config if not exists
      config = await BotConfig.create({
        walletAddress,
        autoTrade: isActive
      });
    } else {
      config.autoTrade = isActive;
      await config.save();
    }
    
    res.json({ 
      success: true, 
      isActive: config.autoTrade,
      message: config.autoTrade ? 'Trading bot activated' : 'Trading bot deactivated'
    });
  } catch (error) {
    console.error('Toggle bot error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Get bot stats (compatibility endpoint)
router.get('/trading-bot/stats/:walletAddress', async (req, res) => {
  try {
    const { walletAddress } = req.params;
    
    const config = await BotConfig.findOne({ walletAddress });
    
    const [activeTrades, completedTrades] = await Promise.all([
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
      isActive: config?.autoTrade || false,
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
