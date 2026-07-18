import { Connection, PublicKey, Transaction, SystemProgram } from '@solana/web3.js';
import connectDB from '../../../lib/db';
import GameCharacter from '../../../models/GameCharacter';
import Battle from '../../../models/Battle';
import GameItem from '../../../models/GameItem';
import crypto from 'crypto';

const HELIUS_API_KEY = process.env.HELIUS_API_KEY;
const connection = new Connection(`https://mainnet.helius-rpc.com/?api-key=${HELIUS_API_KEY}`);
const MARKETPLACE_WALLET = process.env.MARKETPLACE_WALLET_ADDRESS;

export default async function handler(req, res) {
  await connectDB();

  switch (req.method) {
    case 'GET':
      return handleGetBattles(req, res);
    case 'POST':
      return handleCreateBattle(req, res);
    default:
      return res.status(405).json({ error: 'Method not allowed' });
  }
}

// Get battles (active, completed, etc.)
async function handleGetBattles(req, res) {
  try {
    const { 
      status = 'all', 
      characterId, 
      battleType = 'all',
      page = 1, 
      limit = 20,
      arenaLevel
    } = req.query;

    const query = {};
    
    // Filter by status
    if (status !== 'all') {
      query.status = status;
    }
    
    // Filter by character participation
    if (characterId) {
      query['participants.characterId'] = characterId;
    }
    
    // Filter by battle type
    if (battleType !== 'all') {
      query.battleType = battleType;
    }
    
    // Filter by arena level
    if (arenaLevel) {
      query.arenaLevel = parseInt(arenaLevel);
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);
    
    const battles = await Battle.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit))
      .populate('participants.characterId', 'name level stats battleStats');

    const totalBattles = await Battle.countDocuments(query);
    
    // Get active arena statistics
    const arenaStats = await Battle.aggregate([
      { $match: { battleType: 'arena', status: 'completed' } },
      {
        $group: {
          _id: '$arenaLevel',
          totalBattles: { $sum: 1 },
          averageDuration: { $avg: '$duration' },
          totalRewards: { $sum: '$participants.rewards.tokens' }
        }
      },
      { $sort: { _id: 1 } }
    ]);

    res.status(200).json({
      success: true,
      battles,
      pagination: {
        currentPage: parseInt(page),
        totalPages: Math.ceil(totalBattles / parseInt(limit)),
        totalBattles,
        limit: parseInt(limit)
      },
      arenaStats
    });

  } catch (error) {
    console.error('Error fetching battles:', error);
    res.status(500).json({ 
      error: 'Failed to fetch battles',
      details: error.message 
    });
  }
}

// Create new battle
async function handleCreateBattle(req, res) {
  try {
    const {
      attackerCharacterId,
      defenderCharacterId,
      battleType = 'pvp',
      arenaLevel = 1,
      stakingAmount = 0,
      isRanked = false,
      walletAddress
    } = req.body;

    // Validation
    if (!attackerCharacterId) {
      return res.status(400).json({ error: 'Attacker character ID required' });
    }

    // Verify wallet ownership
    if (!walletAddress) {
      return res.status(400).json({ error: 'Wallet address required' });
    }

    // Get attacker character
    const attackerChar = await GameCharacter.findOne({ 
      characterId: attackerCharacterId,
      ownerAddress: walletAddress 
    });
    
    if (!attackerChar) {
      return res.status(404).json({ error: 'Attacker character not found or not owned by wallet' });
    }

    // Check if attacker can battle
    if (!attackerChar.canBattle()) {
      return res.status(400).json({ 
        error: 'Character cannot battle',
        details: {
          energy: attackerChar.stats.energy,
          health: attackerChar.stats.health,
          inBattle: attackerChar.isInBattle
        }
      });
    }

    let defenderChar = null;
    
    // Handle different battle types
    if (battleType === 'pvp' && defenderCharacterId) {
      // PvP battle - get defender character
      defenderChar = await GameCharacter.findOne({ characterId: defenderCharacterId });
      
      if (!defenderChar) {
        return res.status(404).json({ error: 'Defender character not found' });
      }
      
      if (!defenderChar.canBattle()) {
        return res.status(400).json({ error: 'Defender character cannot battle' });
      }
      
      // Can't battle yourself
      if (attackerChar.ownerAddress === defenderChar.ownerAddress) {
        return res.status(400).json({ error: 'Cannot battle your own character' });
      }
      
    } else if (battleType === 'arena') {
      // Arena battle - find suitable opponent or create AI opponent
      defenderChar = await findArenaOpponent(attackerChar, arenaLevel);
      
      if (!defenderChar) {
        // Create AI opponent for arena
        defenderChar = await createArenaAI(arenaLevel);
      }
      
    } else if (battleType === 'pve') {
      // PvE battle - create monster opponent
      defenderChar = await createMonsterOpponent(arenaLevel);
    }

    if (!defenderChar) {
      return res.status(400).json({ error: 'Could not find or create opponent' });
    }

    // Generate battle ID
    const battleId = `battle_${Date.now()}_${crypto.randomBytes(8).toString('hex')}`;

    // Create battle record
    const battle = new Battle({
      battleId,
      battleType,
      participants: [
        {
          characterId: attackerChar.characterId,
          ownerAddress: attackerChar.ownerAddress,
          position: 1,
          initialStats: { ...attackerChar.stats },
          finalHealth: attackerChar.stats.health
        },
        {
          characterId: defenderChar.characterId,
          ownerAddress: defenderChar.ownerAddress || 'AI',
          position: 2,
          initialStats: { ...defenderChar.stats },
          finalHealth: defenderChar.stats.health
        }
      ],
      config: {
        maxRounds: 10,
        energyCost: 10,
        stakingAmount: parseFloat(stakingAmount) || 0,
        isRanked
      },
      arenaLevel: parseInt(arenaLevel),
      status: 'pending'
    });

    // Create transaction for battle initiation
    let transaction = null;
    let serializedTransaction = null;
    
    if (stakingAmount > 0) {
      transaction = new Transaction();
      
      // Add staking transfer
      transaction.add(
        SystemProgram.transfer({
          fromPubkey: new PublicKey(walletAddress),
          toPubkey: new PublicKey(MARKETPLACE_WALLET),
          lamports: Math.floor(parseFloat(stakingAmount) * 1000000000), // Convert SOL to lamports
        })
      );
      
      // Get recent blockhash
      const { blockhash } = await connection.getLatestBlockhash();
      transaction.recentBlockhash = blockhash;
      transaction.feePayer = new PublicKey(walletAddress);
      
      serializedTransaction = transaction.serialize({
        requireAllSignatures: false,
        verifySignatures: false
      }).toString('base64');
    }

    // Mark characters as in battle
    attackerChar.isInBattle = true;
    attackerChar.currentBattleId = battleId;
    attackerChar.stats.energy -= 10;
    await attackerChar.save();

    if (defenderChar.ownerAddress !== 'AI') {
      defenderChar.isInBattle = true;
      defenderChar.currentBattleId = battleId;
      defenderChar.stats.energy -= 10;
      await defenderChar.save();
    }

    await battle.save();

    res.status(200).json({
      success: true,
      battleId,
      battle: {
        id: battleId,
        participants: battle.participants,
        config: battle.config,
        arenaLevel: battle.arenaLevel,
        status: battle.status
      },
      transaction: serializedTransaction ? {
        serializedTransaction,
        stakingAmount: parseFloat(stakingAmount)
      } : null,
      message: 'Battle created successfully'
    });

  } catch (error) {
    console.error('Error creating battle:', error);
    res.status(500).json({ 
      error: 'Failed to create battle',
      details: error.message 
    });
  }
}

// Helper function to find arena opponent
async function findArenaOpponent(character, arenaLevel) {
  // Find characters in similar level range looking for battles
  const levelRange = 5;
  const minLevel = Math.max(1, character.level - levelRange);
  const maxLevel = character.level + levelRange;
  
  const opponents = await GameCharacter.find({
    level: { $gte: minLevel, $lte: maxLevel },
    isInBattle: false,
    'stats.energy': { $gte: 10 },
    'stats.health': { $gt: 0 },
    ownerAddress: { $ne: character.ownerAddress }
  }).limit(10);
  
  if (opponents.length > 0) {
    return opponents[Math.floor(Math.random() * opponents.length)];
  }
  
  return null;
}

// Helper function to create AI arena opponent
async function createArenaAI(arenaLevel) {
  const baseStats = {
    attack: 40 + (arenaLevel * 5),
    defense: 40 + (arenaLevel * 4),
    speed: 40 + (arenaLevel * 3),
    health: 80 + (arenaLevel * 10),
    maxHealth: 80 + (arenaLevel * 10),
    energy: 100,
    maxEnergy: 100
  };

  const aiCharacter = {
    characterId: `ai_arena_${Date.now()}_${Math.random().toString(36).substring(2)}`,
    nftAddress: 'AI_GENERATED',
    ownerAddress: 'AI',
    name: `Arena Champion L${arenaLevel}`,
    stats: baseStats,
    level: Math.max(1, arenaLevel * 5),
    battleStats: {
      wins: arenaLevel * 10,
      losses: arenaLevel * 3,
      draws: 1,
      totalBattles: arenaLevel * 14
    },
    equipment: generateAIEquipment(arenaLevel),
    inventory: []
  };

  return aiCharacter;
}

// Helper function to create monster opponent
async function createMonsterOpponent(difficulty) {
  const monsters = [
    'Goblin Warrior', 'Orc Berserker', 'Skeleton Knight', 'Fire Elemental',
    'Ice Golem', 'Shadow Beast', 'Lightning Drake', 'Ancient Wyrm'
  ];
  
  const monster = monsters[Math.min(difficulty - 1, monsters.length - 1)];
  
  const baseStats = {
    attack: 30 + (difficulty * 8),
    defense: 35 + (difficulty * 6),
    speed: 25 + (difficulty * 4),
    health: 100 + (difficulty * 15),
    maxHealth: 100 + (difficulty * 15),
    energy: 100,
    maxEnergy: 100
  };

  return {
    characterId: `monster_${Date.now()}_${Math.random().toString(36).substring(2)}`,
    nftAddress: 'MONSTER_GENERATED',
    ownerAddress: 'PVE_SYSTEM',
    name: monster,
    stats: baseStats,
    level: difficulty * 3,
    battleStats: { wins: 0, losses: 0, draws: 0, totalBattles: 0 },
    equipment: {},
    inventory: []
  };
}

// Helper function to generate AI equipment
function generateAIEquipment(arenaLevel) {
  const equipment = {};
  
  if (arenaLevel >= 2) {
    equipment.weapon = {
      itemId: `ai_weapon_${arenaLevel}`,
      name: `Arena Weapon L${arenaLevel}`,
      attackBonus: arenaLevel * 3,
      defenseBonus: 0,
      speedBonus: arenaLevel
    };
  }
  
  if (arenaLevel >= 3) {
    equipment.armor = {
      itemId: `ai_armor_${arenaLevel}`,
      name: `Arena Armor L${arenaLevel}`,
      attackBonus: 0,
      defenseBonus: arenaLevel * 4,
      speedBonus: 0
    };
  }
  
  if (arenaLevel >= 5) {
    equipment.accessory = {
      itemId: `ai_accessory_${arenaLevel}`,
      name: `Arena Charm L${arenaLevel}`,
      attackBonus: arenaLevel,
      defenseBonus: arenaLevel,
      speedBonus: arenaLevel * 2
    };
  }
  
  return equipment;
}