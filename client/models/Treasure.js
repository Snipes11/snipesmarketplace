import mongoose from 'mongoose';

const treasureSchema = new mongoose.Schema({
  // Treasure Identity
  treasureId: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  
  // Treasure Type
  treasureType: {
    type: String,
    enum: ['inscription', 'token', 'nft', 'item', 'clue'],
    required: true
  },
  
  // Location & Discovery
  location: {
    coordinates: {
      x: { type: Number, required: true },
      y: { type: Number, required: true },
      zone: { type: String, required: true } // 'forest', 'desert', 'mountain', 'ocean', etc.
    },
    
    // On-chain reference
    inscriptionRef: String, // Reference to inscription containing the treasure
    blockHeight: Number,
    transactionSignature: String,
    
    // Discovery mechanism
    discoveryMethod: {
      type: String,
      enum: ['coordinates', 'riddle', 'puzzle', 'sequence'],
      default: 'coordinates'
    }
  },
  
  // Clues & Hints
  clues: [{
    clueType: {
      type: String,
      enum: ['text', 'image', 'coordinate', 'riddle', 'cipher']
    },
    content: String, // The actual clue content
    order: Number, // Order in which clues should be revealed
    difficulty: {
      type: String,
      enum: ['easy', 'medium', 'hard', 'expert'],
      default: 'medium'
    },
    isRevealed: { type: Boolean, default: false },
    revealedAt: Date
  }],
  
  // Treasure Contents
  contents: {
    tokens: { type: Number, default: 0 }, // Amount of SNIPES tokens
    sol: { type: Number, default: 0 }, // Amount of SOL
    
    items: [{
      itemId: String,
      name: String,
      itemType: { type: String, enum: ['weapon', 'armor', 'accessory', 'consumable', 'material', 'special'] },
      rarity: { type: String, enum: ['common', 'uncommon', 'rare', 'epic', 'legendary'] },
      quantity: { type: Number, default: 1 },
      attributes: {
        attackBonus: { type: Number, default: 0 },
        defenseBonus: { type: Number, default: 0 },
        speedBonus: { type: Number, default: 0 },
        healthBonus: { type: Number, default: 0 },
        special: String // Special effect description
      }
    }],
    
    // Special inscription content
    inscriptionData: {
      content: String,
      contentType: String,
      title: String,
      description: String
    },
    
    // NFT references
    nftRewards: [{
      mintAddress: String,
      name: String,
      image: String
    }]
  },
  
  // Discovery Conditions
  requirements: {
    minimumLevel: { type: Number, default: 1 },
    requiredItems: [String], // itemIds that must be in inventory
    timeWindow: {
      startTime: Date, // When treasure becomes available
      endTime: Date // When treasure expires
    },
    maxFinders: { type: Number, default: 1 }, // How many people can find this treasure
    energyCost: { type: Number, default: 5 } // Energy required to search
  },
  
  // Discovery State
  discoveryState: {
    status: {
      type: String,
      enum: ['hidden', 'active', 'partially_found', 'claimed', 'expired'],
      default: 'hidden'
    },
    totalClues: { type: Number, default: 0 },
    revealedClues: { type: Number, default: 0 },
    discoveredBy: [String], // wallet addresses of discoverers
    claimedBy: [String], // wallet addresses of claimers
    
    // Discovery attempts
    attempts: [{
      walletAddress: String,
      characterId: String,
      attemptedAt: { type: Date, default: Date.now },
      success: Boolean,
      cluesUsed: [Number], // which clue indices were used
      coordinates: { x: Number, y: Number }
    }]
  },
  
  // Treasure Chain (for complex multi-part treasures)
  treasureChain: {
    isPartOfChain: { type: Boolean, default: false },
    chainId: String,
    position: Number, // Position in the chain
    nextTreasureId: String, // ID of next treasure in chain
    previousTreasureId: String // ID of previous treasure in chain
  },
  
  // Rarity & Value
  rarity: {
    type: String,
    enum: ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic'],
    default: 'common'
  },
  difficulty: {
    type: String,
    enum: ['trivial', 'easy', 'medium', 'hard', 'expert', 'master'],
    default: 'medium'
  },
  estimatedValue: { type: Number, default: 0 }, // in tokens
  
  // Creator Information
  creator: {
    walletAddress: String,
    characterId: String,
    creationReward: { type: Number, default: 0 } // Reward for creating the treasure
  },
  
  // Analytics
  analytics: {
    totalAttempts: { type: Number, default: 0 },
    successfulFinds: { type: Number, default: 0 },
    averageTimeToFind: { type: Number, default: 0 }, // in minutes
    popularityScore: { type: Number, default: 0 },
    clueEffectiveness: [{ // How helpful each clue was
      clueIndex: Number,
      timesUsed: Number,
      successRate: Number
    }]
  },
  
  // Timestamps
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
  activatedAt: Date,
  expiresAt: Date
});

// Indexes
treasureSchema.index({ 'location.coordinates.x': 1, 'location.coordinates.y': 1 });
treasureSchema.index({ 'location.coordinates.zone': 1, 'discoveryState.status': 1 });
treasureSchema.index({ 'discoveryState.status': 1, rarity: 1 });
treasureSchema.index({ 'requirements.timeWindow.startTime': 1, 'requirements.timeWindow.endTime': 1 });
treasureSchema.index({ 'creator.walletAddress': 1 });
treasureSchema.index({ 'treasureChain.chainId': 1, 'treasureChain.position': 1 });

// Virtual for completion percentage
treasureSchema.virtual('completionPercentage').get(function() {
  if (this.discoveryState.totalClues === 0) return 0;
  return Math.floor((this.discoveryState.revealedClues / this.discoveryState.totalClues) * 100);
});

// Virtual for is discoverable
treasureSchema.virtual('isDiscoverable').get(function() {
  const now = new Date();
  const timeValid = !this.requirements.timeWindow.startTime || 
    (now >= this.requirements.timeWindow.startTime && 
     (!this.requirements.timeWindow.endTime || now <= this.requirements.timeWindow.endTime));
  
  const spotsAvailable = this.discoveryState.claimedBy.length < this.requirements.maxFinders;
  
  return this.discoveryState.status === 'active' && timeValid && spotsAvailable;
});

// Methods
treasureSchema.methods.revealNextClue = function() {
  const nextClue = this.clues.find(clue => !clue.isRevealed);
  if (nextClue) {
    nextClue.isRevealed = true;
    nextClue.revealedAt = new Date();
    this.discoveryState.revealedClues++;
    
    if (this.discoveryState.revealedClues === this.discoveryState.totalClues) {
      this.discoveryState.status = 'active';
    }
    
    this.updatedAt = new Date();
    return nextClue;
  }
  return null;
};

treasureSchema.methods.attemptDiscovery = function(walletAddress, characterId, coordinates, cluesUsed = []) {
  if (!this.isDiscoverable) {
    return { success: false, reason: 'Treasure not discoverable' };
  }
  
  // Check if coordinates are close enough
  const distance = Math.sqrt(
    Math.pow(coordinates.x - this.location.coordinates.x, 2) + 
    Math.pow(coordinates.y - this.location.coordinates.y, 2)
  );
  
  const maxDistance = this.difficulty === 'easy' ? 5 : 
                     this.difficulty === 'medium' ? 3 : 
                     this.difficulty === 'hard' ? 2 : 1;
  
  const success = distance <= maxDistance;
  
  // Record attempt
  this.discoveryState.attempts.push({
    walletAddress,
    characterId,
    attemptedAt: new Date(),
    success,
    cluesUsed,
    coordinates
  });
  
  this.analytics.totalAttempts++;
  
  if (success) {
    this.discoveryState.discoveredBy.push(walletAddress);
    this.analytics.successfulFinds++;
    
    // Calculate time to find
    const timeToFind = (new Date() - this.activatedAt) / (1000 * 60); // minutes
    this.analytics.averageTimeToFind = 
      ((this.analytics.averageTimeToFind * (this.analytics.successfulFinds - 1)) + timeToFind) / 
      this.analytics.successfulFinds;
    
    // Update clue effectiveness
    cluesUsed.forEach(clueIndex => {
      let effectiveness = this.analytics.clueEffectiveness.find(e => e.clueIndex === clueIndex);
      if (!effectiveness) {
        effectiveness = { clueIndex, timesUsed: 0, successRate: 0 };
        this.analytics.clueEffectiveness.push(effectiveness);
      }
      effectiveness.timesUsed++;
      effectiveness.successRate = 
        ((effectiveness.successRate * (effectiveness.timesUsed - 1)) + 1) / effectiveness.timesUsed;
    });
  }
  
  this.updatedAt = new Date();
  
  return { 
    success, 
    distance: Math.floor(distance * 10) / 10,
    treasure: success ? this : null
  };
};

treasureSchema.methods.claimTreasure = function(walletAddress, characterId) {
  if (!this.discoveryState.discoveredBy.includes(walletAddress)) {
    return { success: false, reason: 'Must discover treasure before claiming' };
  }
  
  if (this.discoveryState.claimedBy.includes(walletAddress)) {
    return { success: false, reason: 'Already claimed by this address' };
  }
  
  if (this.discoveryState.claimedBy.length >= this.requirements.maxFinders) {
    return { success: false, reason: 'Treasure already fully claimed' };
  }
  
  this.discoveryState.claimedBy.push(walletAddress);
  
  if (this.discoveryState.claimedBy.length >= this.requirements.maxFinders) {
    this.discoveryState.status = 'claimed';
  }
  
  this.updatedAt = new Date();
  
  return { 
    success: true, 
    contents: this.contents,
    characterId 
  };
};

treasureSchema.methods.checkExpiration = function() {
  const now = new Date();
  if (this.requirements.timeWindow.endTime && now > this.requirements.timeWindow.endTime) {
    this.discoveryState.status = 'expired';
    this.expiresAt = now;
    this.updatedAt = new Date();
    return true;
  }
  return false;
};

// Static methods
treasureSchema.statics.generateRandomTreasure = function(zone, difficulty = 'medium') {
  const rarity = this.generateRarity(difficulty);
  const contents = this.generateContents(rarity);
  const clues = this.generateClues(difficulty);
  
  return {
    treasureId: `treasure_${Date.now()}_${Math.random().toString(36).substring(2)}`,
    treasureType: 'item',
    location: {
      coordinates: {
        x: Math.floor(Math.random() * 1000),
        y: Math.floor(Math.random() * 1000),
        zone
      },
      discoveryMethod: 'coordinates'
    },
    clues,
    contents,
    rarity,
    difficulty,
    requirements: {
      minimumLevel: difficulty === 'easy' ? 1 : difficulty === 'medium' ? 5 : 
                   difficulty === 'hard' ? 10 : 20,
      energyCost: difficulty === 'easy' ? 5 : difficulty === 'medium' ? 10 : 
                 difficulty === 'hard' ? 15 : 25
    },
    discoveryState: {
      status: 'hidden',
      totalClues: clues.length,
      revealedClues: 0
    }
  };
};

treasureSchema.statics.generateRarity = function(difficulty) {
  const rarityRolls = {
    easy: [0.6, 0.3, 0.08, 0.02, 0], // common, uncommon, rare, epic, legendary
    medium: [0.4, 0.35, 0.15, 0.08, 0.02],
    hard: [0.2, 0.3, 0.25, 0.15, 0.1],
    expert: [0.1, 0.2, 0.25, 0.25, 0.2]
  };
  
  const rolls = rarityRolls[difficulty] || rarityRolls.medium;
  const random = Math.random();
  let cumulative = 0;
  
  const rarities = ['common', 'uncommon', 'rare', 'epic', 'legendary'];
  
  for (let i = 0; i < rolls.length; i++) {
    cumulative += rolls[i];
    if (random <= cumulative) {
      return rarities[i];
    }
  }
  
  return 'common';
};

treasureSchema.statics.generateContents = function(rarity) {
  const baseTokens = {
    common: 10, uncommon: 25, rare: 50, epic: 100, legendary: 250
  };
  
  return {
    tokens: baseTokens[rarity] + Math.floor(Math.random() * baseTokens[rarity] * 0.5),
    sol: rarity === 'legendary' ? 0.01 : rarity === 'epic' ? 0.005 : 0,
    items: [{
      itemId: `item_${Date.now()}_${Math.random().toString(36).substring(2)}`,
      name: this.generateItemName(rarity),
      itemType: this.generateItemType(),
      rarity,
      quantity: 1,
      attributes: this.generateItemAttributes(rarity)
    }]
  };
};

treasureSchema.statics.generateClues = function(difficulty) {
  const clueCount = {
    easy: 2, medium: 3, hard: 4, expert: 5
  }[difficulty] || 3;
  
  const clues = [];
  for (let i = 0; i < clueCount; i++) {
    clues.push({
      clueType: 'text',
      content: this.generateClueText(i, difficulty),
      order: i + 1,
      difficulty,
      isRevealed: false
    });
  }
  
  return clues;
};

treasureSchema.statics.generateClueText = function(index, difficulty) {
  const clueTemplates = [
    "Where shadows dance and light grows dim...",
    "Ancient stones mark the sacred ground...",
    "The wise owl hoots thrice at midnight...",
    "Follow the path of fallen leaves...",
    "Where water meets the sky's embrace..."
  ];
  
  return clueTemplates[index] || "A mystery awaits the worthy seeker...";
};

treasureSchema.statics.generateItemName = function(rarity) {
  const prefixes = {
    common: ['Simple', 'Basic', 'Plain'],
    uncommon: ['Fine', 'Quality', 'Refined'],
    rare: ['Superior', 'Exquisite', 'Masterwork'],
    epic: ['Legendary', 'Heroic', 'Mythical'],
    legendary: ['Divine', 'Godlike', 'Transcendent']
  };
  
  const items = ['Sword', 'Shield', 'Armor', 'Ring', 'Amulet', 'Boots', 'Gloves'];
  
  const prefix = prefixes[rarity][Math.floor(Math.random() * prefixes[rarity].length)];
  const item = items[Math.floor(Math.random() * items.length)];
  
  return `${prefix} ${item}`;
};

treasureSchema.statics.generateItemType = function() {
  const types = ['weapon', 'armor', 'accessory'];
  return types[Math.floor(Math.random() * types.length)];
};

treasureSchema.statics.generateItemAttributes = function(rarity) {
  const multiplier = {
    common: 1, uncommon: 2, rare: 3, epic: 5, legendary: 8
  }[rarity] || 1;
  
  return {
    attackBonus: Math.floor(Math.random() * 10 * multiplier),
    defenseBonus: Math.floor(Math.random() * 8 * multiplier),
    speedBonus: Math.floor(Math.random() * 6 * multiplier),
    healthBonus: Math.floor(Math.random() * 20 * multiplier)
  };
};

// Pre-save middleware
treasureSchema.pre('save', function(next) {
  this.updatedAt = new Date();
  
  // Auto-activate if time window has started
  if (!this.activatedAt && 
      this.requirements.timeWindow.startTime && 
      new Date() >= this.requirements.timeWindow.startTime) {
    this.activatedAt = new Date();
    if (this.discoveryState.revealedClues === this.discoveryState.totalClues) {
      this.discoveryState.status = 'active';
    }
  }
  
  next();
});

export default mongoose.models.Treasure || mongoose.model('Treasure', treasureSchema);