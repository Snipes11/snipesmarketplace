import mongoose from 'mongoose';

const gameCharacterSchema = new mongoose.Schema({
  // Character Identity
  characterId: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  nftAddress: {
    type: String,
    required: true,
    index: true // Links to actual NFT on Solana
  },
  ownerAddress: {
    type: String,
    required: true,
    index: true
  },
  name: {
    type: String,
    required: true,
    maxlength: 50
  },
  
  // Character Stats (0-100 scale)
  stats: {
    attack: { type: Number, default: 50, min: 1, max: 100 },
    defense: { type: Number, default: 50, min: 1, max: 100 },
    speed: { type: Number, default: 50, min: 1, max: 100 },
    health: { type: Number, default: 100, min: 1, max: 100 },
    maxHealth: { type: Number, default: 100, min: 1, max: 100 },
    energy: { type: Number, default: 100, min: 0, max: 100 },
    maxEnergy: { type: Number, default: 100, min: 1, max: 100 }
  },
  
  // Character Level & Experience
  level: { type: Number, default: 1, min: 1, max: 100 },
  experience: { type: Number, default: 0, min: 0 },
  experienceToNext: { type: Number, default: 100 },
  
  // Battle Statistics
  battleStats: {
    wins: { type: Number, default: 0 },
    losses: { type: Number, default: 0 },
    draws: { type: Number, default: 0 },
    totalBattles: { type: Number, default: 0 },
    winRate: { type: Number, default: 0 },
    totalDamageDealt: { type: Number, default: 0 },
    totalDamageTaken: { type: Number, default: 0 }
  },
  
  // Equipment & Items
  equipment: {
    weapon: {
      itemId: String,
      name: String,
      attackBonus: { type: Number, default: 0 },
      defenseBonus: { type: Number, default: 0 },
      speedBonus: { type: Number, default: 0 }
    },
    armor: {
      itemId: String,
      name: String,
      attackBonus: { type: Number, default: 0 },
      defenseBonus: { type: Number, default: 0 },
      speedBonus: { type: Number, default: 0 }
    },
    accessory: {
      itemId: String,
      name: String,
      attackBonus: { type: Number, default: 0 },
      defenseBonus: { type: Number, default: 0 },
      speedBonus: { type: Number, default: 0 }
    }
  },
  
  // Inventory
  inventory: [{
    itemId: String,
    itemType: String, // 'weapon', 'armor', 'accessory', 'consumable', 'material'
    name: String,
    quantity: { type: Number, default: 1 },
    rarity: { type: String, enum: ['common', 'uncommon', 'rare', 'epic', 'legendary'] },
    acquiredAt: { type: Date, default: Date.now }
  }],
  
  // Status Effects
  statusEffects: [{
    effectType: String, // 'poison', 'boost', 'shield', etc.
    duration: Number, // in seconds
    value: Number,
    appliedAt: { type: Date, default: Date.now }
  }],
  
  // Character State
  isInBattle: { type: Boolean, default: false },
  currentBattleId: String,
  lastBattleAt: Date,
  lastActionAt: { type: Date, default: Date.now },
  
  // Energy System (for rate limiting)
  energyRegenRate: { type: Number, default: 1 }, // energy per minute
  lastEnergyUpdate: { type: Date, default: Date.now },
  
  // Treasure Hunt Progress
  treasureHuntStats: {
    treasuresFound: { type: Number, default: 0 },
    totalCluesUsed: { type: Number, default: 0 },
    successRate: { type: Number, default: 0 },
    lastTreasureFoundAt: Date
  },
  
  // Building & Crafting
  buildingStats: {
    itemsCrafted: { type: Number, default: 0 },
    itemsUpgraded: { type: Number, default: 0 },
    totalResourcesSpent: { type: Number, default: 0 },
    craftingLevel: { type: Number, default: 1 }
  },
  
  // Timestamps
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

// Indexes for better query performance
gameCharacterSchema.index({ ownerAddress: 1, level: -1 });
gameCharacterSchema.index({ 'battleStats.wins': -1 });
gameCharacterSchema.index({ isInBattle: 1 });
gameCharacterSchema.index({ lastActionAt: 1 });

// Virtual for total combat power
gameCharacterSchema.virtual('combatPower').get(function() {
  const baseStats = this.stats.attack + this.stats.defense + this.stats.speed;
  const equipmentBonus = Object.values(this.equipment).reduce((total, item) => {
    if (item) {
      return total + (item.attackBonus || 0) + (item.defenseBonus || 0) + (item.speedBonus || 0);
    }
    return total;
  }, 0);
  
  return Math.floor((baseStats + equipmentBonus) * (this.level / 10));
});

// Methods
gameCharacterSchema.methods.updateEnergy = function() {
  const now = new Date();
  const timeDiff = (now - this.lastEnergyUpdate) / (1000 * 60); // minutes
  const energyGain = Math.floor(timeDiff * this.energyRegenRate);
  
  this.stats.energy = Math.min(this.stats.maxEnergy, this.stats.energy + energyGain);
  this.lastEnergyUpdate = now;
  
  return this.stats.energy;
};

gameCharacterSchema.methods.canBattle = function() {
  this.updateEnergy();
  return this.stats.energy >= 10 && !this.isInBattle && this.stats.health > 0;
};

gameCharacterSchema.methods.gainExperience = function(exp) {
  this.experience += exp;
  
  // Level up check
  while (this.experience >= this.experienceToNext) {
    this.experience -= this.experienceToNext;
    this.level++;
    this.experienceToNext = Math.floor(100 * Math.pow(1.2, this.level - 1));
    
    // Stat increases on level up
    this.stats.maxHealth += 5;
    this.stats.maxEnergy += 3;
    this.stats.attack += Math.floor(Math.random() * 3) + 1;
    this.stats.defense += Math.floor(Math.random() * 3) + 1;
    this.stats.speed += Math.floor(Math.random() * 3) + 1;
    
    // Heal to full on level up
    this.stats.health = this.stats.maxHealth;
    this.stats.energy = this.stats.maxEnergy;
  }
  
  this.updatedAt = new Date();
};

gameCharacterSchema.methods.addItem = function(item) {
  const existingItem = this.inventory.find(invItem => 
    invItem.itemId === item.itemId && invItem.itemType !== 'equipment'
  );
  
  if (existingItem) {
    existingItem.quantity += item.quantity || 1;
  } else {
    this.inventory.push(item);
  }
  
  this.updatedAt = new Date();
};

gameCharacterSchema.methods.equipItem = function(itemId, slot) {
  const item = this.inventory.find(invItem => invItem.itemId === itemId);
  if (!item) return false;
  
  // Unequip current item if any
  if (this.equipment[slot] && this.equipment[slot].itemId) {
    this.addItem(this.equipment[slot]);
  }
  
  // Equip new item
  this.equipment[slot] = item;
  
  // Remove from inventory
  this.inventory = this.inventory.filter(invItem => invItem.itemId !== itemId);
  
  this.updatedAt = new Date();
  return true;
};

// Pre-save middleware
gameCharacterSchema.pre('save', function(next) {
  this.updatedAt = new Date();
  next();
});

export default mongoose.models.GameCharacter || mongoose.model('GameCharacter', gameCharacterSchema);