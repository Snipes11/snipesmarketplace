// backend/routes/leaderboard.js
const express = require('express');
const router = express.Router();
const PlayerStats = require('../models/PlayerStats');
const Battle = require('../models/Battle');

// Get leaderboard with different sorting options
router.get('/', async (req, res) => {
  try {
    const { 
      type = 'experience', 
      limit = 50, 
      page = 1,
      timeframe = 'all'
    } = req.query;

    const limitNum = Math.min(parseInt(limit), 100); // Max 100 results
    const skip = (parseInt(page) - 1) * limitNum;

    let dateFilter = {};
    if (timeframe === 'week') {
      dateFilter = {
        lastActive: { 
          $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) 
        }
      };
    } else if (timeframe === 'month') {
      dateFilter = {
        lastActive: { 
          $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) 
        }
      };
    }

    // Define sort options
    const sortOptions = {
      experience: { experience: -1, level: -1 },
      wins: { wins: -1, winStreak: -1 },
      winStreak: { winStreak: -1, wins: -1 },
      level: { level: -1, experience: -1 },
      winRate: { wins: -1, losses: 1 } // Higher wins, lower losses
    };

    const players = await PlayerStats.find(dateFilter)
      .sort(sortOptions[type] || sortOptions.experience)
      .limit(limitNum)
      .skip(skip)
      .select('-achievements -createdAt -updatedAt')
      .lean();

    // Add rankings and calculated fields
    const playersWithRank = players.map((player, index) => ({
      ...player,
      rank: skip + index + 1,
      winRate: player.battlesPlayed > 0 ? 
        ((player.wins / player.battlesPlayed) * 100).toFixed(2) : '0.00',
      netProfit: (player.totalEarnings || 0) - (player.totalSpent || 0)
    }));

    // Get total count for pagination
    const totalPlayers = await PlayerStats.countDocuments(dateFilter);

    res.json({
      success: true,
      data: {
        leaderboard: playersWithRank,
        pagination: {
          currentPage: parseInt(page),
          totalPages: Math.ceil(totalPlayers / limitNum),
          totalPlayers,
          hasMore: skip + limitNum < totalPlayers
        },
        metadata: {
          type,
          timeframe,
          generatedAt: new Date().toISOString()
        }
      }
    });

  } catch (error) {
    console.error('Leaderboard error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch leaderboard',
      details: error.message
    });
  }
});

// Get player stats and ranking
router.get('/player/:walletAddress', async (req, res) => {
  try {
    const { walletAddress } = req.params;
    const { includeHistory = 'false' } = req.query;

    // Get player stats
    const player = await PlayerStats.findOne({ walletAddress }).lean();
    
    if (!player) {
      return res.status(404).json({
        success: false,
        error: 'Player not found'
      });
    }

    // Calculate rankings
    const experienceRank = await PlayerStats.countDocuments({
      experience: { $gt: player.experience }
    }) + 1;

    const winsRank = await PlayerStats.countDocuments({
      wins: { $gt: player.wins }
    }) + 1;

    const winStreakRank = await PlayerStats.countDocuments({
      winStreak: { $gt: player.winStreak }
    }) + 1;

    // Add calculated fields
    const playerWithStats = {
      ...player,
      rankings: {
        experience: experienceRank,
        wins: winsRank,
        winStreak: winStreakRank
      },
      winRate: player.battlesPlayed > 0 ? 
        ((player.wins / player.battlesPlayed) * 100).toFixed(2) : '0.00',
      netProfit: (player.totalEarnings || 0) - (player.totalSpent || 0)
    };

    const response = {
      success: true,
      data: {
        player: playerWithStats
      }
    };

    // Include battle history if requested
    if (includeHistory === 'true') {
      const battleHistory = await Battle.getPlayerBattles(walletAddress, 20);
      response.data.battleHistory = battleHistory;
    }

    res.json(response);

  } catch (error) {
    console.error('Player stats error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch player stats',
      details: error.message
    });
  }
});

// Update player stats (called by game events)
router.post('/player/:walletAddress/update', async (req, res) => {
  try {
    const { walletAddress } = req.params;
    const { 
      battleResult, 
      experienceGained, 
      tokensEarned = 0,
      battleId 
    } = req.body;

    // Validate required fields
    if (!battleResult || experienceGained === undefined) {
      return res.status(400).json({
        success: false,
        error: 'Missing required fields: battleResult, experienceGained'
      });
    }

    // Find or create player stats
    let player = await PlayerStats.findOne({ walletAddress });
    
    if (!player) {
      player = new PlayerStats({
        walletAddress,
        experience: 0,
        level: 1,
        wins: 0,
        losses: 0,
        winStreak: 0,
        maxWinStreak: 0,
        battlesPlayed: 0,
        totalEarnings: 0
      });
    }

    // Update stats based on battle result
    const isWinner = battleResult === 'win';
    await player.updateAfterBattle(isWinner, experienceGained, tokensEarned);

    res.json({
      success: true,
      data: {
        player: {
          walletAddress: player.walletAddress,
          experience: player.experience,
          level: player.level,
          wins: player.wins,
          losses: player.losses,
          winStreak: player.winStreak,
          battlesPlayed: player.battlesPlayed
        },
        battleId
      }
    });

  } catch (error) {
    console.error('Update player stats error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to update player stats',
      details: error.message
    });
  }
});

// Get leaderboard statistics
router.get('/stats', async (req, res) => {
  try {
    // Get aggregated statistics
    const totalPlayers = await PlayerStats.countDocuments();
    const totalBattles = await Battle.countDocuments({ status: 'ended' });
    
    const avgLevel = await PlayerStats.aggregate([
      { $group: { _id: null, avgLevel: { $avg: '$level' } } }
    ]);

    const topPlayer = await PlayerStats.findOne()
      .sort({ experience: -1 })
      .select('walletAddress username experience level')
      .lean();

    // Recent activity
    const recentBattles = await Battle.find({ status: 'ended' })
      .sort({ endedAt: -1 })
      .limit(5)
      .select('player1 player2 winner endedAt totalPrize')
      .lean();

    res.json({
      success: true,
      data: {
        statistics: {
          totalPlayers,
          totalBattles,
          averageLevel: avgLevel[0]?.avgLevel?.toFixed(2) || '1.00',
          topPlayer
        },
        recentActivity: recentBattles
      }
    });

  } catch (error) {
    console.error('Leaderboard stats error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch leaderboard statistics',
      details: error.message
    });
  }
});

module.exports = router;