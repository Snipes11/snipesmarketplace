import mongoose from 'mongoose';

const battleSchema = new mongoose.Schema({
  // Battle Identity
  battleId: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  
  // Battle Type
  battleType: {
    type: String,
    enum: ['pvp', 'pve', 'tournament', 'arena'],
    required: true
  },
  
  // Participants
  participants: [{
    characterId: { type: String, required: true },
    ownerAddress: { type: String, required: true },
    position: { type: Number, required: true }, // 1 = attacker, 2 = defender
    
    // Pre-battle stats
    initialStats: {
      attack: Number,
      defense: Number,
      speed: Number,
      health: Number,
      energy: Number
    },
    
    // Battle results
    damageDealt: { type: Number, default: 0 },
    damageTaken: { type: Number, default: 0 },
    finalHealth: Number,
    isWinner: { type: Boolean, default: false },
    
    // Rewards
    rewards: {
      tokens: { type: Number, default: 0 },
      experience: { type: Number, default: 0 },
      items: [{
        itemId: String,
        name: String,
        rarity: String,
        quantity: { type: Number, default: 1 }
      }]
    }
  }],
  
  // Battle Configuration
  config: {
    maxRounds: { type: Number, default: 10 },
    energyCost: { type: Number, default: 10 },
    stakingAmount: { type: Number, default: 0 }, // SOL amount staked
    isRanked: { type: Boolean, default: false }
  },
  
  // Battle Log
  battleLog: [{
    round: Number,
    action: String, // 'attack', 'defend', 'special', 'item'
    actor: String, // characterId
    target: String, // characterId
    damage: { type: Number, default: 0 },
    effect: String, // description of what happened
    timestamp: { type: Date, default: Date.now }
  }],
  
  // Battle State
  currentRound: { type: Number, default: 0 },
  status: {
    type: String,
    enum: ['pending', 'active', 'completed', 'cancelled'],
    default: 'pending'
  },
  winner: String, // characterId of winner
  
  // Timing
  startedAt: Date,
  completedAt: Date,
  duration: Number, // in seconds
  
  // On-chain verification
  transactionSignature: String,
  blockTime: Number,
  isVerified: { type: Boolean, default: false },
  
  // Arena specific
  arenaLevel: { type: Number, default: 1 },
  spectators: [String], // wallet addresses watching
  
  // Timestamps
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

// Indexes
battleSchema.index({ status: 1, createdAt: -1 });
battleSchema.index({ 'participants.characterId': 1 });
battleSchema.index({ 'participants.ownerAddress': 1 });
battleSchema.index({ battleType: 1, status: 1 });
battleSchema.index({ arenaLevel: 1, status: 1 });

// Methods
battleSchema.methods.addBattleAction = function(action) {
  this.battleLog.push({
    round: this.currentRound,
    ...action,
    timestamp: new Date()
  });
  this.updatedAt = new Date();
};

battleSchema.methods.calculateDamage = function(attacker, defender) {
  const attackPower = attacker.initialStats.attack + Math.floor(Math.random() * 20) - 10;
  const defensePower = defender.initialStats.defense + Math.floor(Math.random() * 10) - 5;
  
  const baseDamage = Math.max(1, attackPower - defensePower);
  const criticalChance = attacker.initialStats.speed / 1000;
  const isCritical = Math.random() < criticalChance;
  
  return {
    damage: isCritical ? Math.floor(baseDamage * 1.5) : baseDamage,
    isCritical
  };
};

battleSchema.methods.executeRound = function() {
  if (this.status !== 'active' || this.currentRound >= this.config.maxRounds) {
    return false;
  }
  
  this.currentRound++;
  
  const [participant1, participant2] = this.participants;
  
  // Determine turn order based on speed
  const turnOrder = participant1.initialStats.speed >= participant2.initialStats.speed ? 
    [participant1, participant2] : [participant2, participant1];
  
  // Execute attacks
  turnOrder.forEach((attacker, index) => {
    const defender = turnOrder[1 - index];
    
    if (defender.finalHealth <= 0) return; // Skip if defender is already defeated
    
    const { damage, isCritical } = this.calculateDamage(attacker, defender);
    
    defender.finalHealth -= damage;
    defender.damageTaken += damage;
    attacker.damageDealt += damage;
    
    this.addBattleAction({
      action: 'attack',
      actor: attacker.characterId,
      target: defender.characterId,
      damage,
      effect: `${isCritical ? 'CRITICAL HIT! ' : ''}Dealt ${damage} damage`
    });
    
    // Check for knockout
    if (defender.finalHealth <= 0) {
      defender.finalHealth = 0;
      attacker.isWinner = true;
      this.winner = attacker.characterId;
      this.status = 'completed';
      this.completedAt = new Date();
      this.duration = Math.floor((this.completedAt - this.startedAt) / 1000);
      
      this.addBattleAction({
        action: 'knockout',
        actor: attacker.characterId,
        target: defender.characterId,
        damage: 0,
        effect: `${defender.characterId} has been defeated!`
      });
    }
  });
  
  // Check for time limit
  if (this.currentRound >= this.config.maxRounds && this.status === 'active') {
    // Determine winner by remaining health
    const healthRemaining = this.participants.map(p => p.finalHealth);
    if (healthRemaining[0] > healthRemaining[1]) {
      this.participants[0].isWinner = true;
      this.winner = this.participants[0].characterId;
    } else if (healthRemaining[1] > healthRemaining[0]) {
      this.participants[1].isWinner = true;
      this.winner = this.participants[1].characterId;
    }
    // If equal health, it's a draw (no winner)
    
    this.status = 'completed';
    this.completedAt = new Date();
    this.duration = Math.floor((this.completedAt - this.startedAt) / 1000);
  }
  
  this.updatedAt = new Date();
  return true;
};

battleSchema.methods.calculateRewards = function() {
  const winner = this.participants.find(p => p.isWinner);
  const loser = this.participants.find(p => !p.isWinner);
  
  if (!winner) {
    // Draw - small rewards for both
    this.participants.forEach(participant => {
      participant.rewards.tokens = 1;
      participant.rewards.experience = 5;
    });
    return;
  }
  
  // Calculate base rewards
  const baseTokens = 5 + (this.arenaLevel * 2);
  const baseExp = 10 + (this.arenaLevel * 5);
  
  // Winner rewards
  winner.rewards.tokens = baseTokens;
  winner.rewards.experience = baseExp;
  
  // Chance for item drop
  const itemDropChance = 0.1 + (this.arenaLevel * 0.05);
  if (Math.random() < itemDropChance) {
    winner.rewards.items.push({
      itemId: `item_${Date.now()}_${Math.random().toString(36).substring(2)}`,
      name: this.generateRandomItem(),
      rarity: this.generateItemRarity(),
      quantity: 1
    });
  }
  
  // Loser gets smaller rewards
  if (loser) {
    loser.rewards.tokens = Math.floor(baseTokens * 0.3);
    loser.rewards.experience = Math.floor(baseExp * 0.5);
  }
  
  this.updatedAt = new Date();
};

battleSchema.methods.generateRandomItem = function() {
  const items = [
    'Iron Sword', 'Steel Shield', 'Leather Armor', 'Magic Ring',
    'Health Potion', 'Mana Crystal', 'Speed Boots', 'Power Gauntlets',
    'Dragon Scale', 'Phoenix Feather', 'Lightning Bolt', 'Ice Shard'
  ];
  return items[Math.floor(Math.random() * items.length)];
};

battleSchema.methods.generateItemRarity = function() {
  const roll = Math.random();
  if (roll < 0.5) return 'common';
  if (roll < 0.75) return 'uncommon';
  if (roll < 0.9) return 'rare';
  if (roll < 0.98) return 'epic';
  return 'legendary';
};

// Pre-save middleware
battleSchema.pre('save', function(next) {
  this.updatedAt = new Date();
  next();
});

export default mongoose.models.Battle || mongoose.model('Battle', battleSchema);