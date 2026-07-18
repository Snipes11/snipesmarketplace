// backend/models/PlayerStats.js
const mongoose = require('mongoose');

const playerStatsSchema = new mongoose.Schema({
  // Player identification
  walletAddress: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  
  // Basic player info
  username: {
    type: String,
    default: null
  },
  avatar: {
    type: String, // IPFS hash or URL
    default: null
  },
  
  // Core stats
  experience: {
    type: Number,
    default: 0,
    min: 0
  },
  level: {
    type: Number,
    default: 1,
    min: 1
  },
  
  // Battle stats
  wins: {
    type: Number,
    default: 0,
    min: 0
  },
  losses: {
    type: Number,
    default: 0,
    min: 0
  },
  winStreak: {
    type: Number,
    default: 0,
    min: 0
  },
  maxWinStreak: {
    type: Number,
    default: 0,
    min: 0
  },
  
  // Economic stats  
  totalEarnings: {
    type: Number,
    default: 0,
    min: 0
  },
  totalSpent: {
    type: Number,
    default: 0,
    min: 0
  },
  
  // Activity stats
  battlesPlayed: {
    type: Number,
    default: 0,
    min: 0
  },
  lastActive: {
    type: Date,
    default: Date.now
  },
  
  // Achievements
  achievements: [{
    name: String,
    description: String,
    unlockedAt: {
      type: Date,
      default: Date.now
    }
  }],
  
  // Rankings (updated by leaderboard system)
  globalRank: {
    type: Number,
    default: null
  },
  weeklyRank: {
    type: Number,
    default: null
  },
  
  // Timestamps
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
});

// Indexes for efficient queries
playerStatsSchema.index({ experience: -1 }); // Leaderboard by exp
playerStatsSchema.index({ level: -1, experience: -1 }); // Level + exp
playerStatsSchema.index({ wins: -1 }); // Wins leaderboard
playerStatsSchema.index({ winStreak: -1 }); // Win streak leaderboard
playerStatsSchema.index({ lastActive: -1 }); // Recent activity

// Virtual for win rate
playerStatsSchema.virtual('winRate').get(function() {
  if (this.battlesPlayed === 0) return 0;
  return (this.wins / this.battlesPlayed * 100).toFixed(2);
});

// Virtual for net profit
playerStatsSchema.virtual('netProfit').get(function() {
  return this.totalEarnings - this.totalSpent;
});

// Method to update stats after a battle
playerStatsSchema.methods.updateAfterBattle = function(isWinner, expGained, tokensEarned = 0) {
  this.experience += expGained;
  this.level = Math.floor(this.experience / 1000) + 1; // 1000 exp per level
  this.battlesPlayed += 1;
  
  if (isWinner) {
    this.wins += 1;
    this.winStreak += 1;
    this.maxWinStreak = Math.max(this.maxWinStreak, this.winStreak);
    this.totalEarnings += tokensEarned;
  } else {
    this.losses += 1;
    this.winStreak = 0;
  }
  
  this.lastActive = new Date();
  this.updatedAt = new Date();
  
  return this.save();
};

// Static method to get leaderboard
playerStatsSchema.statics.getLeaderboard = function(type = 'experience', limit = 50, skip = 0) {
  const sortOptions = {
    experience: { experience: -1, level: -1 },
    wins: { wins: -1, winStreak: -1 },
    winStreak: { winStreak: -1, wins: -1 },
    level: { level: -1, experience: -1 }
  };

  return this.find({})
    .sort(sortOptions[type] || sortOptions.experience)
    .limit(limit)
    .skip(skip)
    .select('-achievements -createdAt') // Exclude heavy fields
    .lean();
};

// Update timestamps before save
playerStatsSchema.pre('save', function(next) {
  this.updatedAt = new Date();
  next();
});

module.exports = mongoose.model('PlayerStats', playerStatsSchema);