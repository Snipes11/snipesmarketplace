// backend/routes/players.js
const express = require('express');
const router = express.Router();
const PlayerStats = require('../models/PlayerStats');

// Register a new player
router.post('/register', async (req, res) => {
  try {
    const { walletAddress, playerData } = req.body;

    if (!walletAddress) {
      return res.status(400).json({ 
        success: false, 
        message: 'Wallet address is required' 
      });
    }

    // Check if player already exists
    let existingPlayer = await PlayerStats.findOne({ walletAddress });
    
    if (existingPlayer) {
      return res.json({
        success: true,
        alreadyRegistered: true,
        player: existingPlayer,
        message: 'Player already registered'
      });
    }

    // Create new player
    const newPlayer = new PlayerStats({
      walletAddress,
      wins: playerData?.wins || 0,
      losses: playerData?.losses || 0,
      level: playerData?.level || 1,
      exp: playerData?.exp || 0,
      winStreak: playerData?.winStreak || 0,
      lastBattle: null
    });

    await newPlayer.save();

    res.json({
      success: true,
      alreadyRegistered: false,
      player: newPlayer,
      message: 'Player registered successfully'
    });

  } catch (error) {
    console.error('Error registering player:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to register player',
      error: error.message 
    });
  }
});

// Get player stats
router.get('/stats/:walletAddress', async (req, res) => {
  try {
    const { walletAddress } = req.params;

    const player = await PlayerStats.findOne({ walletAddress });
    
    if (!player) {
      return res.status(404).json({
        success: false,
        message: 'Player not found'
      });
    }

    res.json({
      success: true,
      player: {
        ...player.toObject(),
        winRate: player.wins + player.losses > 0 ? 
          ((player.wins / (player.wins + player.losses)) * 100).toFixed(1) : '0.0'
      }
    });

  } catch (error) {
    console.error('Error fetching player stats:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to fetch player stats',
      error: error.message 
    });
  }
});

// Update player stats (for development/testing)
router.put('/stats/:walletAddress', async (req, res) => {
  try {
    const { walletAddress } = req.params;
    const updates = req.body;

    const player = await PlayerStats.findOneAndUpdate(
      { walletAddress },
      updates,
      { new: true, runValidators: true }
    );

    if (!player) {
      return res.status(404).json({
        success: false,
        message: 'Player not found'
      });
    }

    res.json({
      success: true,
      player,
      message: 'Player stats updated successfully'
    });

  } catch (error) {
    console.error('Error updating player stats:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to update player stats',
      error: error.message 
    });
  }
});

module.exports = router;