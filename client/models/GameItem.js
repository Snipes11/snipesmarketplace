import mongoose from 'mongoose';

const gameItemSchema = new mongoose.Schema({
  // Item Identity
  itemId: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  
  // Basic Properties
  name: {
    type: String,
    required: true,
    maxlength: 100
  },
  description: {
    type: String,
    maxlength: 500
  },
  
  // Item Classification
  itemType: {
    type: String,
    enum: ['weapon', 'armor', 'accessory', 'consumable', 'material', 'special', 'blueprint'],
    required: true,
    index: true
  },
  category: {
    type: String,
    enum: ['combat', 'crafting', 'utility', 'decoration', 'currency'],
    default: 'utility'
  },
  
  // Rarity & Value
  rarity: {
    type: String,
    enum: ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic'],
    default: 'common',
    index: true
  },
  tier: { type: Number, default: 1, min: 1, max: 10 }, // Upgrade tier
  
  // Attributes & Stats
  attributes: {
    // Combat bonuses
    attackBonus: { type: Number, default: 0 },
    defenseBonus: { type: Number, default: 0 },
    speedBonus: { type: Number, default: 0 },
    healthBonus: { type: Number, default: 0 },
    energyBonus: { type: Number, default: 0 },
    
    // Special effects
    criticalChance: { type: Number, default: 0, min: 0, max: 100 },
    criticalDamage: { type: Number, default: 0 },
    lifeSteal: { type: Number, default: 0, min: 0, max: 100 },
    
    // Resistances
    fireResistance: { type: Number, default: 0 },
    iceResistance: { type: Number, default: 0 },
    lightningResistance: { type: Number, default: 0 },
    poisonResistance: { type: Number, default: 0 },
    
    // Utility
    experienceBonus: { type: Number, default: 0 },
    lootBonus: { type: Number, default: 0 },
    energyRegenBonus: { type: Number, default: 0 }
  },
  
  // Usage Properties
  stackable: { type: Boolean, default: false },
  maxStack: { type: Number, default: 1 },
  consumable: { type: Boolean, default: false },
  tradeable: { type: Boolean, default: true },
  
  // Durability (for equipment)
  durability: {
    current: { type: Number, default: 100 },
    maximum: { type: Number, default: 100 },
    degradationRate: { type: Number, default: 1 } // Per use
  },
  
  // Requirements
  requirements: {
    minimumLevel: { type: Number, default: 1 },
    characterClass: [String], // Which character types can use this
    previousItems: [String], // ItemIds that must be owned first
    questCompletion: [String] // Quest IDs that must be completed
  },
  
  // Crafting Information
  crafting: {
    isCraftable: { type: Boolean, default: false },
    craftingLevel: { type: Number, default: 1 },
    
    materials: [{
      itemId: String,
      name: String,
      quantity: { type: Number, required: true },
      consumeOnCraft: { type: Boolean, default: true }
    }],
    
    craftingTime: { type: Number, default: 60 }, // seconds
    energyCost: { type: Number, default: 10 },
    successRate: { type: Number, default: 100, min: 1, max: 100 },
    
    // What you get when crafting
    craftingResults: [{
      itemId: String,
      quantity: { type: Number, default: 1 },
      chance: { type: Number, default: 100 } // % chance to get this result
    }]
  },
  
  // Upgrade Information
  upgrading: {
    isUpgradeable: { type: Boolean, default: false },
    maxTier: { type: Number, default: 5 },
    
    upgradeRequirements: [{
      tier: Number, // What tier this requirement is for
      materials: [{
        itemId: String,
        name: String,
        quantity: Number
      }],
      cost: { type: Number, default: 0 }, // Token cost
      successRate: { type: Number, default: 100 },
      destructionRate: { type: Number, default: 0 } // Chance item is destroyed on failure
    }],
    
    tierBonuses: [{
      tier: Number,
      bonuses: {
        attackBonus: { type: Number, default: 0 },
        defenseBonus: { type: Number, default: 0 },
        speedBonus: { type: Number, default: 0 },
        specialEffect: String
      }
    }]
  },
  
  // Market Information
  market: {
    baseValue: { type: Number, default: 1 }, // Base token value
    marketValue: { type: Number, default: 1 }, // Current market value
    
    // Trading restrictions
    bindOnPickup: { type: Boolean, default: false },
    bindOnEquip: { type: Boolean, default: false },
    
    // Market history
    averagePrice: { type: Number, default: 0 },
    totalSales: { type: Number, default: 0 },
    lastSalePrice: { type: Number, default: 0 },
    lastSaleDate: Date
  },
  
  // Special Effects & Abilities
  specialEffects: [{
    effectType: {
      type: String,
      enum: ['passive', 'active', 'triggered', 'consumable']
    },
    name: String,
    description: String,
    cooldown: { type: Number, default: 0 }, // seconds
    duration: { type: Number, default: 0 }, // seconds (0 = permanent)
    
    // Effect parameters
    value: Number,
    percentage: Boolean, // Is the value a percentage?
    target: {
      type: String,
      enum: ['self', 'enemy', 'ally', 'all']
    },
    
    // Trigger conditions
    trigger: {
      type: String,
      enum: ['onEquip', 'onUse', 'onAttack', 'onDefend', 'onHit', 'onCrit']
    }
  }],
  
  // Lore & Flavor
  lore: {
    flavorText: String,
    origin: String, // Where this item comes from
    discoveredBy: String, // First person to find/craft this item
    discoveredAt: Date
  },
  
  // Visual Representation
  appearance: {
    iconUrl: String,
    modelUrl: String, // 3D model if available
    color: { type: String, default: '#FFFFFF' },
    glowEffect: { type: Boolean, default: false },
    particleEffect: String
  },
  
  // Item Sets (for equipment that work together)
  itemSet: {
    setId: String,
    setName: String,
    setBonuses: [{
      itemsRequired: Number, // How many set items needed
      bonuses: {
        attackBonus: { type: Number, default: 0 },
        defenseBonus: { type: Number, default: 0 },
        speedBonus: { type: Number, default: 0 },
        specialEffect: String
      }
    }]
  },
  
  // Analytics & Tracking
  analytics: {
    totalCrafted: { type: Number, default: 0 },
    totalDestroyed: { type: Number, default: 0 },
    totalUpgraded: { type: Number, default: 0 },
    totalTraded: { type: Number, default: 0 },
    
    // Usage statistics
    averageUsageTime: { type: Number, default: 0 }, // seconds
    popularityScore: { type: Number, default: 0 },
    
    // Performance in battles
    battleUsage: {
      timesUsed: { type: Number, default: 0 },
      winsWhileEquipped: { type: Number, default: 0 },
      damageDealt: { type: Number, default: 0 },
      damageBlocked: { type: Number, default: 0 }
    }
  },
  
  // Seasonal & Event Information
  seasonal: {
    isSeasonalItem: { type: Boolean, default: false },
    season: String, // 'winter2024', 'halloween2024', etc.
    eventId: String,
    availableUntil: Date,
    commemorative: { type: Boolean, default: false }
  },
  
  // Creation & Update Info
  creator: {
    walletAddress: String,
    characterId: String,
    createdVia: {
      type: String,
      enum: ['system', 'player_craft', 'admin', 'event', 'treasure']
    }
  },
  
  // Status
  isActive: { type: Boolean, default: true },
  isDeprecated: { type: Boolean, default: false },
  deprecationReason: String,
  
  // Timestamps
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

// Indexes for better query performance
gameItemSchema.index({ itemType: 1, rarity: 1 });
gameItemSchema.index({ 'market.marketValue': -1 });
gameItemSchema.index({ 'requirements.minimumLevel': 1 });
gameItemSchema.index({ 'crafting.isCraftable': 1 });
gameItemSchema.index({ 'upgrading.isUpgradeable': 1 });
gameItemSchema.index({ 'seasonal.isSeasonalItem': 1, 'seasonal.availableUntil': 1 });
gameItemSchema.index({ 'analytics.popularityScore': -1 });

// Virtual for total combat power contribution
gameItemSchema.virtual('combatPower').get(function() {
  const attrs = this.attributes;
  const tierMultiplier = 1 + (this.tier - 1) * 0.2;
  
  return Math.floor((
    attrs.attackBonus + 
    attrs.defenseBonus + 
    attrs.speedBonus + 
    (attrs.healthBonus / 10) +
    (attrs.criticalChance / 10)
  ) * tierMultiplier);
});

// Virtual for rarity multiplier
gameItemSchema.virtual('rarityMultiplier').get(function() {
  const multipliers = {
    common: 1,
    uncommon: 1.5,
    rare: 2.5,
    epic: 4,
    legendary: 6,
    mythic: 10
  };
  return multipliers[this.rarity] || 1;
});

// Virtual for current market value
gameItemSchema.virtual('currentValue').get(function() {
  return Math.floor(this.market.baseValue * this.rarityMultiplier * (1 + (this.tier - 1) * 0.3));
});

// Virtual for is available
gameItemSchema.virtual('isAvailable').get(function() {
  if (!this.isActive || this.isDeprecated) return false;
  
  if (this.seasonal.isSeasonalItem && this.seasonal.availableUntil) {
    return new Date() <= this.seasonal.availableUntil;
  }
  
  return true;
});

// Methods
gameItemSchema.methods.canBeUsedBy = function(character) {
  // Level requirement
  if (character.level < this.requirements.minimumLevel) {
    return { canUse: false, reason: 'Level too low' };
  }
  
  // Character class requirement
  if (this.requirements.characterClass.length > 0) {
    if (!this.requirements.characterClass.includes(character.characterClass)) {
      return { canUse: false, reason: 'Wrong character class' };
    }
  }
  
  // Previous items requirement
  if (this.requirements.previousItems.length > 0) {
    const hasRequired = this.requirements.previousItems.every(itemId => 
      character.inventory.some(invItem => invItem.itemId === itemId)
    );
    if (!hasRequired) {
      return { canUse: false, reason: 'Missing required items' };
    }
  }
  
  return { canUse: true };
};

gameItemSchema.methods.calculateUpgradeCost = function(targetTier) {
  if (!this.upgrading.isUpgradeable || targetTier > this.upgrading.maxTier) {
    return null;
  }
  
  const requirement = this.upgrading.upgradeRequirements.find(req => req.tier === targetTier);
  if (!requirement) return null;
  
  return {
    materials: requirement.materials,
    cost: requirement.cost,
    successRate: requirement.successRate,
    destructionRate: requirement.destructionRate
  };
};

gameItemSchema.methods.applyTierBonuses = function() {
  // Find bonuses for current tier
  const tierBonus = this.upgrading.tierBonuses.find(bonus => bonus.tier === this.tier);
  if (!tierBonus) return;
  
  // Apply tier bonuses to base attributes
  Object.keys(tierBonus.bonuses).forEach(key => {
    if (key !== 'specialEffect' && this.attributes[key] !== undefined) {
      this.attributes[key] += tierBonus.bonuses[key];
    }
  });
  
  this.updatedAt = new Date();
};

gameItemSchema.methods.use = function(character, target = null) {
  if (!this.consumable) {
    return { success: false, reason: 'Item is not consumable' };
  }
  
  const canUse = this.canBeUsedBy(character);
  if (!canUse.canUse) {
    return { success: false, reason: canUse.reason };
  }
  
  // Apply consumable effects
  const effects = [];
  this.specialEffects.forEach(effect => {
    if (effect.effectType === 'consumable') {
      effects.push({
        type: effect.name,
        value: effect.value,
        duration: effect.duration,
        target: effect.target
      });
    }
  });
  
  this.analytics.battleUsage.timesUsed++;
  this.updatedAt = new Date();
  
  return { 
    success: true, 
    effects,
    message: `Used ${this.name}`
  };
};

gameItemSchema.methods.repair = function(percentage = 100) {
  if (this.durability.current >= this.durability.maximum) {
    return { success: false, reason: 'Item is already at full durability' };
  }
  
  const repairAmount = Math.floor((this.durability.maximum * percentage) / 100);
  this.durability.current = Math.min(
    this.durability.maximum, 
    this.durability.current + repairAmount
  );
  
  this.updatedAt = new Date();
  
  return { 
    success: true, 
    repairedAmount: repairAmount,
    currentDurability: this.durability.current 
  };
};

gameItemSchema.methods.degrade = function(amount = null) {
  if (this.durability.current <= 0) return false;
  
  const degradeAmount = amount || this.durability.degradationRate;
  this.durability.current = Math.max(0, this.durability.current - degradeAmount);
  
  this.updatedAt = new Date();
  
  return this.durability.current > 0;
};

// Static methods for item generation
gameItemSchema.statics.generateRandomItem = function(rarity = 'common', itemType = null) {
  const types = itemType ? [itemType] : ['weapon', 'armor', 'accessory'];
  const selectedType = types[Math.floor(Math.random() * types.length)];
  
  const item = {
    itemId: `item_${Date.now()}_${Math.random().toString(36).substring(2)}`,
    name: this.generateItemName(selectedType, rarity),
    itemType: selectedType,
    rarity,
    attributes: this.generateAttributes(selectedType, rarity),
    market: {
      baseValue: this.calculateBaseValue(rarity),
      marketValue: this.calculateBaseValue(rarity)
    }
  };
  
  return item;
};

gameItemSchema.statics.generateItemName = function(itemType, rarity) {
  const rarityPrefixes = {
    common: ['Simple', 'Basic', 'Plain', 'Crude'],
    uncommon: ['Fine', 'Quality', 'Decent', 'Refined'],
    rare: ['Superior', 'Exquisite', 'Masterwork', 'Premium'],
    epic: ['Legendary', 'Heroic', 'Mythical', 'Divine'],
    legendary: ['Godlike', 'Transcendent', 'Eternal', 'Omnipotent'],
    mythic: ['Reality-Breaking', 'Universe-Shaping', 'Cosmic', 'Infinite']
  };
  
  const itemNames = {
    weapon: ['Sword', 'Axe', 'Mace', 'Dagger', 'Spear', 'Bow', 'Staff'],
    armor: ['Chestplate', 'Helmet', 'Leggings', 'Boots', 'Shield', 'Robes'],
    accessory: ['Ring', 'Amulet', 'Bracelet', 'Cloak', 'Belt', 'Gloves']
  };
  
  const prefix = rarityPrefixes[rarity][Math.floor(Math.random() * rarityPrefixes[rarity].length)];
  const name = itemNames[itemType][Math.floor(Math.random() * itemNames[itemType].length)];
  
  return `${prefix} ${name}`;
};

gameItemSchema.statics.generateAttributes = function(itemType, rarity) {
  const rarityMultiplier = {
    common: 1, uncommon: 2, rare: 4, epic: 7, legendary: 12, mythic: 20
  }[rarity] || 1;
  
  const typeWeights = {
    weapon: { attack: 3, defense: 1, speed: 2 },
    armor: { attack: 1, defense: 3, speed: 1 },
    accessory: { attack: 2, defense: 2, speed: 2 }
  };
  
  const weights = typeWeights[itemType] || { attack: 1, defense: 1, speed: 1 };
  
  return {
    attackBonus: Math.floor(Math.random() * 10 * weights.attack * rarityMultiplier),
    defenseBonus: Math.floor(Math.random() * 8 * weights.defense * rarityMultiplier),
    speedBonus: Math.floor(Math.random() * 6 * weights.speed * rarityMultiplier),
    healthBonus: Math.floor(Math.random() * 20 * rarityMultiplier),
    criticalChance: Math.min(25, Math.floor(Math.random() * 5 * rarityMultiplier))
  };
};

gameItemSchema.statics.calculateBaseValue = function(rarity) {
  const baseValues = {
    common: 10, uncommon: 25, rare: 60, epic: 150, legendary: 400, mythic: 1000
  };
  return baseValues[rarity] || 10;
};

// Pre-save middleware
gameItemSchema.pre('save', function(next) {
  this.updatedAt = new Date();
  
  // Auto-calculate market value if not set
  if (!this.market.marketValue) {
    this.market.marketValue = this.currentValue;
  }
  
  // Update popularity score based on analytics
  this.analytics.popularityScore = 
    (this.analytics.totalTraded * 2) + 
    (this.analytics.battleUsage.timesUsed * 1.5) + 
    (this.analytics.totalCrafted * 1);
  
  next();
});

export default mongoose.models.GameItem || mongoose.model('GameItem', gameItemSchema);