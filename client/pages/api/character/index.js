import connectDB from '../../../lib/db';
import GameCharacter from '../../../models/GameCharacter';
import { Connection, PublicKey } from '@solana/web3.js';

const HELIUS_API_KEY = process.env.HELIUS_API_KEY;
const connection = new Connection(`https://mainnet.helius-rpc.com/?api-key=${HELIUS_API_KEY}`);

export default async function handler(req, res) {
  await connectDB();

  switch (req.method) {
    case 'GET':
      return handleGetCharacters(req, res);
    case 'POST':
      return handleCreateCharacter(req, res);
    case 'PUT':
      return handleUpdateCharacter(req, res);
    default:
      return res.status(405).json({ error: 'Method not allowed' });
  }
}

// Get characters for a wallet
async function handleGetCharacters(req, res) {
  try {
    const { walletAddress, characterId } = req.query;

    if (!walletAddress && !characterId) {
      return res.status(400).json({ error: 'Wallet address or character ID required' });
    }

    let query = {};
    if (characterId) {
      query.characterId = characterId;
    } else {
      query.ownerAddress = walletAddress;
    }

    const characters = await GameCharacter.find(query).sort({ level: -1, createdAt: -1 });

    // Update energy for all characters
    for (const character of characters) {
      character.updateEnergy();
      await character.save();
    }

    res.status(200).json({
      success: true,
      characters: characters.map(char => ({
        characterId: char.characterId,
        nftAddress: char.nftAddress,
        name: char.name,
        level: char.level,
        experience: char.experience,
        experienceToNext: char.experienceToNext,
        stats: char.stats,
        battleStats: char.battleStats,
        equipment: char.equipment,
        inventory: char.inventory,
        combatPower: char.combatPower,
        isInBattle: char.isInBattle,
        canBattle: char.canBattle(),
        treasureHuntStats: char.treasureHuntStats,
        buildingStats: char.buildingStats,
        createdAt: char.createdAt
      }))
    });

  } catch (error) {
    console.error('Error fetching characters:', error);
    res.status(500).json({ 
      error: 'Failed to fetch characters',
      details: error.message 
    });
  }
}

// Create/Register character from NFT
async function handleCreateCharacter(req, res) {
  try {
    const { nftAddress, walletAddress, name } = req.body;

    if (!nftAddress || !walletAddress || !name) {
      return res.status(400).json({ 
        error: 'NFT address, wallet address, and name required' 
      });
    }

    // Verify NFT ownership
    try {
      const nftData = await connection.getParsedAccountInfo(new PublicKey(nftAddress));
      if (!nftData.value) {
        return res.status(400).json({ error: 'NFT not found' });
      }

      // Additional verification through Helius DAS API
      const response = await fetch(`https://mainnet.helius-rpc.com/?api-key=${HELIUS_API_KEY}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 'nft-ownership',
          method: 'getAsset',
          params: { id: nftAddress }
        })
      });

      const assetData = await response.json();
      if (!assetData.result || assetData.result.ownership.owner !== walletAddress) {
        return res.status(400).json({ error: 'NFT not owned by this wallet' });
      }

    } catch (error) {
      return res.status(400).json({ error: 'Invalid NFT address or ownership verification failed' });
    }

    // Check if character already exists for this NFT
    const existingChar = await GameCharacter.findOne({ nftAddress });
    if (existingChar) {
      return res.status(400).json({ error: 'Character already exists for this NFT' });
    }

    // Generate character ID
    const characterId = `char_${Date.now()}_${Math.random().toString(36).substring(2)}`;

    // Generate random starting stats (45-55 range for balanced gameplay)
    const generateStat = () => Math.floor(Math.random() * 11) + 45; // 45-55

    const character = new GameCharacter({
      characterId,
      nftAddress,
      ownerAddress: walletAddress,
      name: name.substring(0, 50), // Limit name length
      
      stats: {
        attack: generateStat(),
        defense: generateStat(),
        speed: generateStat(),
        health: 100,
        maxHealth: 100,
        energy: 100,
        maxEnergy: 100
      },
      
      level: 1,
      experience: 0,
      experienceToNext: 100,
      
      equipment: {
        weapon: null,
        armor: null,
        accessory: null
      },
      
      inventory: [],
      statusEffects: [],
      
      isInBattle: false,
      lastActionAt: new Date(),
      lastEnergyUpdate: new Date()
    });

    await character.save();

    res.status(200).json({
      success: true,
      character: {
        characterId: character.characterId,
        nftAddress: character.nftAddress,
        name: character.name,
        level: character.level,
        stats: character.stats,
        equipment: character.equipment,
        combatPower: character.combatPower
      },
      message: 'Character created successfully'
    });

  } catch (error) {
    console.error('Error creating character:', error);
    res.status(500).json({ 
      error: 'Failed to create character',
      details: error.message 
    });
  }
}

// Update character (equip items, etc.)
async function handleUpdateCharacter(req, res) {
  try {
    const { characterId, walletAddress, action, data } = req.body;

    if (!characterId || !walletAddress || !action) {
      return res.status(400).json({ 
        error: 'Character ID, wallet address, and action required' 
      });
    }

    // Get character and verify ownership
    const character = await GameCharacter.findOne({ 
      characterId, 
      ownerAddress: walletAddress 
    });

    if (!character) {
      return res.status(404).json({ error: 'Character not found or not owned by wallet' });
    }

    let result = {};

    switch (action) {
      case 'equip_item':
        const { itemId, slot } = data;
        if (!itemId || !slot) {
          return res.status(400).json({ error: 'Item ID and slot required for equip action' });
        }
        
        const equipped = character.equipItem(itemId, slot);
        if (!equipped) {
          return res.status(400).json({ error: 'Could not equip item' });
        }
        
        result = { equipped: true, slot, itemId };
        break;

      case 'use_item':
        const { useItemId } = data;
        const item = character.inventory.find(invItem => invItem.itemId === useItemId);
        if (!item) {
          return res.status(400).json({ error: 'Item not found in inventory' });
        }
        
        // For now, just remove consumable items
        if (item.itemType === 'consumable') {
          character.inventory = character.inventory.filter(invItem => invItem.itemId !== useItemId);
          
          // Apply item effects (simplified)
          if (item.name.includes('Health')) {
            character.stats.health = Math.min(character.stats.maxHealth, character.stats.health + 25);
          } else if (item.name.includes('Energy')) {
            character.stats.energy = Math.min(character.stats.maxEnergy, character.stats.energy + 20);
          }
          
          result = { used: true, item: item.name, effect: 'Item consumed' };
        } else {
          return res.status(400).json({ error: 'Item is not consumable' });
        }
        break;

      case 'rest':
        // Rest to recover health and energy
        if (character.isInBattle) {
          return res.status(400).json({ error: 'Cannot rest while in battle' });
        }
        
        character.stats.health = character.stats.maxHealth;
        character.stats.energy = character.stats.maxEnergy;
        character.lastActionAt = new Date();
        
        result = { rested: true, health: character.stats.health, energy: character.stats.energy };
        break;

      default:
        return res.status(400).json({ error: 'Unknown action' });
    }

    await character.save();

    res.status(200).json({
      success: true,
      character: {
        characterId: character.characterId,
        name: character.name,
        level: character.level,
        stats: character.stats,
        equipment: character.equipment,
        inventory: character.inventory,
        combatPower: character.combatPower,
        canBattle: character.canBattle()
      },
      action: result,
      message: 'Character updated successfully'
    });

  } catch (error) {
    console.error('Error updating character:', error);
    res.status(500).json({ 
      error: 'Failed to update character',
      details: error.message 
    });
  }
}