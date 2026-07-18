const mongoose = require('mongoose');

const PlayerSchema = new mongoose.Schema({
  wallet: { type: String, required: true, unique: true },
  name: { type: String, default: 'Player' },

  // Balances for off-chain game currency mirror of on-chain holdings (fast)
  currency: { type: Number, default: 0 }, // SNP units for UI convenience
  gems: { type: Number, default: 0 },

  // Progress
  xp: { type: Number, default: 0 },
  level: { type: Number, default: 1 },
  wins: { type: Number, default: 0 },
  losses: { type: Number, default: 0 },
  winStreak: { type: Number, default: 0 },

  // Inventory & strategy
  inventory: { type: Array, default: [] },
  strategy: { type: String, default: 'balanced' },

  // Stake record (on-chain staking should be validated via server)
  stakedAmount: { type: Number, default: 0 },
  stakedOnChain: { type: Boolean, default: false },

  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Player', PlayerSchema);
