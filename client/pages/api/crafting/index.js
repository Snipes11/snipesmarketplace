// pages/api/crafting/index.js
import dbConnect from '../../../lib/db';
import GameCharacter from '../../../models/GameCharacter';
import GameItem from '../../../models/GameItem';

export default async function handler(req, res) {
  await dbConnect();

  if (req.method === 'GET') {
    return handleGetCraftingData(req, res);
  }
  
  if (req.method === 'POST') {
    return handleCraftingActions(req, res);
  }

  res.setHeader('Allow', ['GET', 'POST']);
  res.status(405).end(`Method ${req.method} Not Allowed`);
}

async function handleGetCraftingData(req, res) {
  try {
    const { walletAddress, category, characterId } = req.query;

    if (!walletAddress) {
      return res.status(400).json({ success: false, error: 'Wallet address required' });
    }

    // Get character data if characterId provided
    let character = null;
    if (characterId) {
      character = await GameCharacter.findOne({ 
        characterId, 
        walletAddress 
      });

      if (!character) {
        return res.status(404).json({ success: false, error: 'Character not found' });
      }
    }

    // Get crafting recipes
    const recipes = await getCraftingRecipes(category);
    
    // Get available materials from character inventory
    let availableMaterials = [];
    if (character) {
      availableMaterials = character.inventory.filter(item => 
        item.category === 'material' || item.category === 'resource'
      );
    }

    // Get player's crafted items
    const craftedItems = await GameItem.find({
      createdBy: walletAddress,
      category: category || { $in: ['weapon', 'armor', 'accessory', 'consumable'] }
    }).sort({ createdAt: -1 });

    // Get marketplace items for trading
    const marketplaceItems = await GameItem.find({
      'trading.isForSale': true,
      'trading.price': { $gt: 0 }
    }).limit(20);

    res.json({
      success: true,
      data: {
        character,
        recipes,
        availableMaterials,
        craftedItems,
        marketplaceItems,
        craftingLevel: character?.craftingStats?.level || 1,
        craftingXP: character?.craftingStats?.experience || 0
      }
    });

  } catch (error) {
    console.error('Error fetching crafting data:', error);
    res.status(500).json({ success: false, error: 'Failed to fetch crafting data' });
  }
}

async function handleCraftingActions(req, res) {
  try {
    const { action, walletAddress, characterId } = req.body;

    if (!walletAddress || !characterId) {
      return res.status(400).json({ success: false, error: 'Wallet address and character ID required' });
    }

    const character = await GameCharacter.findOne({ characterId, walletAddress });
    if (!character) {
      return res.status(404).json({ success: false, error: 'Character not found' });
    }

    switch (action) {
      case 'craft':
        return await handleCraftItem(req, res, character);
      case 'upgrade':
        return await handleUpgradeItem(req, res, character);
      case 'trade':
        return await handleTradeItem(req, res, character);
      case 'buy':
        return await handleBuyItem(req, res, character);
      case 'sell':
        return await handleSellItem(req, res, character);
      default:
        return res.status(400).json({ success: false, error: 'Invalid action' });
    }

  } catch (error) {
    console.error('Error handling crafting action:', error);
    res.status(500).json({ success: false, error: 'Failed to process crafting action' });
  }
}

async function handleCraftItem(req, res, character) {
  const { recipeId, materials } = req.body;

  // Get recipe
  const recipe = await getCraftingRecipe(recipeId);
  if (!recipe) {
    return res.status(404).json({ success: false, error: 'Recipe not found' });
  }

  // Check crafting level requirement
  const craftingLevel = character.craftingStats?.level || 1;
  if (craftingLevel < recipe.levelRequired) {
    return res.status(400).json({ 
      success: false, 
      error: `Crafting level ${recipe.levelRequired} required` 
    });
  }

  // Check energy requirement
  if (character.stats.energy < recipe.energyCost) {
    return res.status(400).json({ 
      success: false, 
      error: 'Insufficient energy' 
    });
  }

  // Validate materials
  const materialCheck = validateMaterials(character.inventory, recipe.materials);
  if (!materialCheck.valid) {
    return res.status(400).json({ 
      success: false, 
      error: materialCheck.error 
    });
  }

  // Calculate success chance
  const successChance = calculateCraftingSuccess(character, recipe);
  const isSuccess = Math.random() < successChance;

  // Consume materials
  consumeMaterials(character.inventory, recipe.materials);

  // Consume energy
  character.stats.energy -= recipe.energyCost;

  let craftingResult = {
    success: isSuccess,
    xpGained: recipe.xpReward,
    energyUsed: recipe.energyCost
  };

  if (isSuccess) {
    // Create the item
    const newItem = await createCraftedItem(character.walletAddress, recipe);
    
    // Add to character inventory
    character.inventory.push({
      itemId: newItem.itemId,
      quantity: 1,
      category: newItem.category,
      rarity: newItem.rarity,
      acquiredAt: new Date()
    });

    craftingResult.itemCreated = newItem;
  } else {
    // Crafting failed, but give partial XP
    craftingResult.xpGained = Math.floor(recipe.xpReward * 0.3);
  }

  // Add crafting XP
  if (!character.craftingStats) {
    character.craftingStats = { experience: 0, level: 1, itemsCrafted: 0 };
  }
  
  character.craftingStats.experience += craftingResult.xpGained;
  character.craftingStats.itemsCrafted += isSuccess ? 1 : 0;

  // Check for level up
  const newLevel = calculateCraftingLevel(character.craftingStats.experience);
  if (newLevel > character.craftingStats.level) {
    character.craftingStats.level = newLevel;
    craftingResult.levelUp = {
      oldLevel: character.craftingStats.level - 1,
      newLevel: newLevel
    };
  }

  await character.save();

  res.json({
    success: true,
    result: craftingResult
  });
}

async function handleUpgradeItem(req, res, character) {
  const { itemId, upgradeType, materials } = req.body;

  // Find item in inventory
  const inventoryItem = character.inventory.find(item => item.itemId === itemId);
  if (!inventoryItem) {
    return res.status(404).json({ success: false, error: 'Item not found in inventory' });
  }

  // Get full item data
  const gameItem = await GameItem.findOne({ itemId });
  if (!gameItem) {
    return res.status(404).json({ success: false, error: 'Item data not found' });
  }

  // Check if item can be upgraded
  if (gameItem.upgrade.level >= gameItem.upgrade.maxLevel) {
    return res.status(400).json({ success: false, error: 'Item is already at maximum level' });
  }

  // Calculate upgrade requirements
  const upgradeRequirements = calculateUpgradeRequirements(gameItem, upgradeType);
  
  // Check energy requirement
  if (character.stats.energy < upgradeRequirements.energyCost) {
    return res.status(400).json({ success: false, error: 'Insufficient energy' });
  }

  // Check materials
  const materialCheck = validateMaterials(character.inventory, upgradeRequirements.materials);
  if (!materialCheck.valid) {
    return res.status(400).json({ success: false, error: materialCheck.error });
  }

  // Calculate success chance
  const successChance = calculateUpgradeSuccess(gameItem, upgradeType, character.craftingStats?.level || 1);
  const isSuccess = Math.random() < successChance;

  // Consume materials and energy
  consumeMaterials(character.inventory, upgradeRequirements.materials);
  character.stats.energy -= upgradeRequirements.energyCost;

  let upgradeResult = {
    success: isSuccess,
    xpGained: upgradeRequirements.xpReward,
    energyUsed: upgradeRequirements.energyCost
  };

  if (isSuccess) {
    // Apply upgrade
    gameItem.upgrade.level += 1;
    gameItem.upgrade.lastUpgraded = new Date();

    // Improve stats based on upgrade type
    applyUpgradeEffects(gameItem, upgradeType);

    await gameItem.save();
    upgradeResult.upgradedItem = gameItem;
  } else {
    // Upgrade failed, give partial XP
    upgradeResult.xpGained = Math.floor(upgradeRequirements.xpReward * 0.2);
  }

  // Add crafting XP
  if (!character.craftingStats) {
    character.craftingStats = { experience: 0, level: 1, itemsCrafted: 0 };
  }
  character.craftingStats.experience += upgradeResult.xpGained;

  await character.save();

  res.json({
    success: true,
    result: upgradeResult
  });
}

async function handleTradeItem(req, res, character) {
  const { itemId, targetCharacterId, offeredItems, requestedItems } = req.body;

  // Find target character
  const targetCharacter = await GameCharacter.findOne({ characterId: targetCharacterId });
  if (!targetCharacter) {
    return res.status(404).json({ success: false, error: 'Target character not found' });
  }

  // Validate offered items belong to character
  const offeredValid = offeredItems.every(item => 
    character.inventory.some(inv => inv.itemId === item.itemId && inv.quantity >= item.quantity)
  );

  if (!offeredValid) {
    return res.status(400).json({ success: false, error: 'Insufficient items to trade' });
  }

  // Create trade offer (simplified - in real app, would need acceptance system)
  const tradeOffer = {
    tradeId: generateTradeId(),
    fromCharacter: character.characterId,
    toCharacter: targetCharacterId,
    offeredItems,
    requestedItems,
    status: 'pending',
    createdAt: new Date(),
    expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000) // 24 hours
  };

  // For demo purposes, auto-accept if target has requested items
  const requestedValid = requestedItems.every(item => 
    targetCharacter.inventory.some(inv => inv.itemId === item.itemId && inv.quantity >= item.quantity)
  );

  if (requestedValid) {
    // Execute trade
    // Remove items from both inventories
    offeredItems.forEach(item => {
      const invItem = character.inventory.find(inv => inv.itemId === item.itemId);
      invItem.quantity -= item.quantity;
      if (invItem.quantity <= 0) {
        character.inventory = character.inventory.filter(inv => inv.itemId !== item.itemId);
      }
    });

    requestedItems.forEach(item => {
      const invItem = targetCharacter.inventory.find(inv => inv.itemId === item.itemId);
      invItem.quantity -= item.quantity;
      if (invItem.quantity <= 0) {
        targetCharacter.inventory = targetCharacter.inventory.filter(inv => inv.itemId !== item.itemId);
      }
    });

    // Add new items
    requestedItems.forEach(item => {
      const existingItem = character.inventory.find(inv => inv.itemId === item.itemId);
      if (existingItem) {
        existingItem.quantity += item.quantity;
      } else {
        character.inventory.push({
          itemId: item.itemId,
          quantity: item.quantity,
          category: item.category,
          rarity: item.rarity,
          acquiredAt: new Date()
        });
      }
    });

    offeredItems.forEach(item => {
      const existingItem = targetCharacter.inventory.find(inv => inv.itemId === item.itemId);
      if (existingItem) {
        existingItem.quantity += item.quantity;
      } else {
        targetCharacter.inventory.push({
          itemId: item.itemId,
          quantity: item.quantity,
          category: item.category,
          rarity: item.rarity,
          acquiredAt: new Date()
        });
      }
    });

    await character.save();
    await targetCharacter.save();

    tradeOffer.status = 'completed';
    tradeOffer.completedAt = new Date();

    res.json({
      success: true,
      trade: tradeOffer
    });
  } else {
    res.json({
      success: false,
      error: 'Target character does not have requested items'
    });
  }
}

async function handleBuyItem(req, res, character) {
  const { itemId, sellerId } = req.body;

  // Find the item for sale
  const item = await GameItem.findOne({ 
    itemId, 
    'trading.isForSale': true 
  });

  if (!item) {
    return res.status(404).json({ success: false, error: 'Item not available for sale' });
  }

  const price = item.trading.price;

  // Check if character has enough tokens
  if (character.tokens < price) {
    return res.status(400).json({ success: false, error: 'Insufficient tokens' });
  }

  // Find seller character
  const seller = await GameCharacter.findOne({ walletAddress: item.createdBy });
  if (!seller) {
    return res.status(404).json({ success: false, error: 'Seller not found' });
  }

  // Execute purchase
  character.tokens -= price;
  seller.tokens += Math.floor(price * 0.95); // 5% marketplace fee

  // Transfer item
  character.inventory.push({
    itemId: item.itemId,
    quantity: 1,
    category: item.category,
    rarity: item.rarity,
    acquiredAt: new Date()
  });

  // Remove from seller's inventory
  seller.inventory = seller.inventory.filter(inv => inv.itemId !== itemId);

  // Update item trading status
  item.trading.isForSale = false;
  item.trading.soldAt = new Date();
  item.trading.soldTo = character.walletAddress;

  await character.save();
  await seller.save();
  await item.save();

  res.json({
    success: true,
    purchase: {
      itemId,
      price,
      marketplaceFee: Math.floor(price * 0.05)
    }
  });
}

async function handleSellItem(req, res, character) {
  const { itemId, price } = req.body;

  // Find item in inventory
  const inventoryItem = character.inventory.find(item => item.itemId === itemId);
  if (!inventoryItem) {
    return res.status(404).json({ success: false, error: 'Item not found in inventory' });
  }

  // Get full item data
  const gameItem = await GameItem.findOne({ itemId });
  if (!gameItem) {
    return res.status(404).json({ success: false, error: 'Item data not found' });
  }

  // Update trading status
  gameItem.trading = {
    isForSale: true,
    price: price,
    listedAt: new Date(),
    listedBy: character.walletAddress
  };

  await gameItem.save();

  res.json({
    success: true,
    listing: {
      itemId,
      price,
      listedAt: gameItem.trading.listedAt
    }
  });
}

// Helper Functions
async function getCraftingRecipes(category) {
  const recipes = [
    {
      recipeId: 'iron_sword',
      name: 'Iron Sword',
      category: 'weapon',
      rarity: 'common',
      levelRequired: 1,
      energyCost: 20,
      xpReward: 50,
      materials: [
        { type: 'iron_ore', quantity: 3 },
        { type: 'wood', quantity: 1 }
      ],
      stats: { attack: 25, durability: 100 }
    },
    {
      recipeId: 'steel_armor',
      name: 'Steel Armor',
      category: 'armor',
      rarity: 'uncommon',
      levelRequired: 5,
      energyCost: 40,
      xpReward: 100,
      materials: [
        { type: 'steel_ingot', quantity: 5 },
        { type: 'leather', quantity: 2 }
      ],
      stats: { defense: 35, durability: 120 }
    },
    {
      recipeId: 'magic_potion',
      name: 'Magic Potion',
      category: 'consumable',
      rarity: 'rare',
      levelRequired: 3,
      energyCost: 15,
      xpReward: 75,
      materials: [
        { type: 'mana_crystal', quantity: 1 },
        { type: 'herbs', quantity: 3 }
      ],
      effects: { healingPower: 50, manRestore: 30 }
    }
  ];

  return category ? recipes.filter(r => r.category === category) : recipes;
}

async function getCraftingRecipe(recipeId) {
  const recipes = await getCraftingRecipes();
  return recipes.find(r => r.recipeId === recipeId);
}

function validateMaterials(inventory, requiredMaterials) {
  for (const material of requiredMaterials) {
    const inventoryItem = inventory.find(item => 
      item.itemId === material.type || 
      item.category === 'material'
    );
    
    if (!inventoryItem || inventoryItem.quantity < material.quantity) {
      return {
        valid: false,
        error: `Insufficient ${material.type} (need ${material.quantity})`
      };
    }
  }
  
  return { valid: true };
}

function consumeMaterials(inventory, materials) {
  materials.forEach(material => {
    const inventoryItem = inventory.find(item => 
      item.itemId === material.type
    );
    
    if (inventoryItem) {
      inventoryItem.quantity -= material.quantity;
      if (inventoryItem.quantity <= 0) {
        const index = inventory.indexOf(inventoryItem);
        inventory.splice(index, 1);
      }
    }
  });
}

function calculateCraftingSuccess(character, recipe) {
  const baseSuccess = 0.7;
  const levelBonus = (character.craftingStats?.level || 1) * 0.05;
  const rarityPenalty = {
    common: 0,
    uncommon: -0.1,
    rare: -0.2,
    epic: -0.3,
    legendary: -0.4
  };
  
  return Math.min(0.95, baseSuccess + levelBonus + (rarityPenalty[recipe.rarity] || 0));
}

async function createCraftedItem(walletAddress, recipe) {
  const itemId = `crafted_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  
  const newItem = new GameItem({
    itemId,
    name: recipe.name,
    category: recipe.category,
    rarity: recipe.rarity,
    stats: recipe.stats || recipe.effects || {},
    description: `Crafted ${recipe.name}`,
    createdBy: walletAddress,
    upgrade: {
      level: 0,
      maxLevel: 5,
      bonusStats: {}
    },
    trading: {
      isForSale: false,
      price: 0
    }
  });

  await newItem.save();
  return newItem;
}

function calculateUpgradeRequirements(item, upgradeType) {
  const baseEnergy = 30;
  const levelMultiplier = item.upgrade.level + 1;
  
  return {
    energyCost: baseEnergy * levelMultiplier,
    materials: [
      { type: 'upgrade_stone', quantity: levelMultiplier },
      { type: 'essence', quantity: Math.ceil(levelMultiplier / 2) }
    ],
    xpReward: 25 * levelMultiplier
  };
}

function calculateUpgradeSuccess(item, upgradeType, craftingLevel) {
  const baseSuccess = 0.8;
  const levelPenalty = item.upgrade.level * 0.1;
  const craftingBonus = craftingLevel * 0.03;
  
  return Math.max(0.1, Math.min(0.9, baseSuccess - levelPenalty + craftingBonus));
}

function applyUpgradeEffects(item, upgradeType) {
  const statBoost = 5 + (item.upgrade.level * 2);
  
  if (item.category === 'weapon') {
    item.stats.attack = (item.stats.attack || 0) + statBoost;
  } else if (item.category === 'armor') {
    item.stats.defense = (item.stats.defense || 0) + statBoost;
  }
  
  item.stats.durability = (item.stats.durability || 100) + (statBoost / 2);
}

function calculateCraftingLevel(experience) {
  return Math.floor(experience / 100) + 1;
}

function generateTradeId() {
  return `trade_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}