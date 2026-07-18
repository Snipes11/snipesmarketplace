// backend/models/Battle.js  
const mongoose = require('mongoose');

const battleSchema = new mongoose.Schema({
  // Battle identification
  battleId: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  
  // Participants
  player1: {
    walletAddress: {
      type: String,
      required: true
    },
    character: {
      name: String,
      level: Number,
      nftMint: String
    },
    stakeAmount: {
      type: Number,
      required: true
    }
  },
  
  player2: {
    walletAddress: String,
    character: {
      name: String, 
      level: Number,
      nftMint: String
    },
    stakeAmount: Number
  },
  
  // Battle details
  entryFee: {
    type: Number,
    required: true
  },
  totalPrize: {
    type: Number,
    default: 0
  },
  
  // Battle state
  status: {
    type: String,
    enum: ['waiting', 'ongoing', 'ended', 'cancelled'],
    default: 'waiting'
  },
  
  // Results
  winner: {
    type: String, // wallet address
    default: null
  },
  loser: {
    type: String,
    default: null
  },
  
  // Experience and rewards
  experienceAwarded: {
    winner: Number,
    loser: Number
  },
  
  // Battle metrics
  duration: Number, // in seconds
  
  // Blockchain data
  onChainData: {
    transactionSignature: String,
    blockTime: Number,
    programId: String
  },
  
  // Timestamps
  createdAt: {
    type: Date,
    default: Date.now
  },
  startedAt: {
    type: Date,
    default: null
  },
  endedAt: {
    type: Date,
    default: null
  }
});

// Indexes for efficient queries
battleSchema.index({ 'player1.walletAddress': 1 });
battleSchema.index({ 'player2.walletAddress': 1 });
battleSchema.index({ status: 1 });
battleSchema.index({ createdAt: -1 });
battleSchema.index({ winner: 1 });

// Virtual for battle duration in readable format
battleSchema.virtual('durationFormatted').get(function() {
  if (!this.duration) return null;
  
  const minutes = Math.floor(this.duration / 60);
  const seconds = this.duration % 60;
  return `${minutes}m ${seconds}s`;
});

// Method to end battle and update player stats
battleSchema.methods.endBattle = async function(winnerAddress, experienceGained = {}) {
  this.status = 'ended';
  this.winner = winnerAddress;
  this.loser = winnerAddress === this.player1.walletAddress ? 
    this.player2.walletAddress : this.player1.walletAddress;
  this.endedAt = new Date();
  
  if (this.startedAt) {
    this.duration = Math.floor((this.endedAt - this.startedAt) / 1000);
  }
  
  this.experienceAwarded = experienceGained;
  this.totalPrize = (this.player1.stakeAmount + (this.player2.stakeAmount || 0)) + (this.entryFee * 2);
  
  await this.save();
  
  // Update player stats
  const PlayerStats = require('./PlayerStats');
  
  // Update winner stats
  await PlayerStats.findOneAndUpdate(
    { walletAddress: this.winner },
    { $inc: { lastActive: new Date() } },
    { upsert: true }
  );
  
  // Update loser stats  
  await PlayerStats.findOneAndUpdate(
    { walletAddress: this.loser },
    { $inc: { lastActive: new Date() } },
    { upsert: true }
  );
  
  return this;
};

// Static method to get battle history for a player
battleSchema.statics.getPlayerBattles = function(walletAddress, limit = 20, skip = 0) {
  return this.find({
    $or: [
      { 'player1.walletAddress': walletAddress },
      { 'player2.walletAddress': walletAddress }
    ]
  })
    .sort({ createdAt: -1 })
    .limit(limit)
    .skip(skip)
    .lean();
};

// Static method to get recent battles
battleSchema.statics.getRecentBattles = function(limit = 10) {
  return this.find({ status: 'ended' })
    .sort({ endedAt: -1 })
    .limit(limit)
    .populate('player1.walletAddress player2.walletAddress')
    .lean();
};

module.exports = mongoose.model('Battle', battleSchema);