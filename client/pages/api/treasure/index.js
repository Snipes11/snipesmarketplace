import connectDB from '../../../lib/db';
import Treasure from '../../../models/Treasure';
import GameCharacter from '../../../models/GameCharacter';
import Inscription from '../../../models/Inscription';
import crypto from 'crypto';

export default async function handler(req, res) {
  await connectDB();

  switch (req.method) {
    case 'GET':
      return handleGetTreasures(req, res);
    case 'POST':
      return handleTreasureAction(req, res);
    default:
      return res.status(405).json({ error: 'Method not allowed' });
  }
}

// Get treasures and clues
async function handleGetTreasures(req, res) {
  try {
    const { 
      zone = 'all',
      difficulty = 'all',
      status = 'all',
      walletAddress,
      characterId,
      showClues = 'false',
      page = 1,
      limit = 20
    } = req.query;

    let query = {};
    
    // Filter by zone
    if (zone !== 'all') {
      query['location.coordinates.zone'] = zone;
    }
    
    // Filter by difficulty
    if (difficulty !== 'all') {
      query.difficulty = difficulty;
    }
    
    // Filter by status
    if (status !== 'all') {
      query['discoveryState.status'] = status;
    } else {
      // By default, only show active and partially found treasures
      query['discoveryState.status'] = { $in: ['active', 'partially_found'] };
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);
    
    const treasures = await Treasure.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    // Filter clues based on character progress
    const enrichedTreasures = await Promise.all(treasures.map(async (treasure) => {
      const treasureObj = treasure.toObject();
      
      // Check if character has discovered this treasure
      let hasDiscovered = false;
      let attemptHistory = [];
      
      if (walletAddress) {
        hasDiscovered = treasure.discoveryState.discoveredBy.includes(walletAddress);
        attemptHistory = treasure.discoveryState.attempts
          .filter(attempt => attempt.walletAddress === walletAddress)
          .slice(-3); // Last 3 attempts
      }
      
      // Only show revealed clues unless they've discovered it
      if (showClues === 'true' || hasDiscovered) {
        treasureObj.clues = treasure.clues.filter(clue => clue.isRevealed || hasDiscovered);
      } else {
        treasureObj.clues = treasure.clues.filter(clue => clue.isRevealed);
      }
      
      // Add discovery info
      treasureObj.hasDiscovered = hasDiscovered;
      treasureObj.attemptHistory = attemptHistory;
      treasureObj.isDiscoverable = treasure.isDiscoverable;
      treasureObj.completionPercentage = treasure.completionPercentage;
      
      return treasureObj;
    }));

    // Get zone statistics
    const zoneStats = await Treasure.aggregate([
      { $match: { 'discoveryState.status': { $in: ['active', 'partially_found'] } } },
      {
        $group: {
          _id: '$location.coordinates.zone',
          totalTreasures: { $sum: 1 },
          activeTreasures: { 
            $sum: { $cond: [{ $eq: ['$discoveryState.status', 'active'] }, 1, 0] } 
          },
          averageDifficulty: { $avg: { $switch: {
            branches: [
              { case: { $eq: ['$difficulty', 'easy'] }, then: 1 },
              { case: { $eq: ['$difficulty', 'medium'] }, then: 2 },
              { case: { $eq: ['$difficulty', 'hard'] }, then: 3 },
              { case: { $eq: ['$difficulty', 'expert'] }, then: 4 }
            ],
            default: 2
          }}}
        }
      }
    ]);

    res.status(200).json({
      success: true,
      treasures: enrichedTreasures,
      zoneStats,
      pagination: {
        currentPage: parseInt(page),
        totalPages: Math.ceil(enrichedTreasures.length / parseInt(limit)),
        limit: parseInt(limit)
      }
    });

  } catch (error) {
    console.error('Error fetching treasures:', error);
    res.status(500).json({ 
      error: 'Failed to fetch treasures',
      details: error.message 
    });
  }
}

// Handle treasure actions (search, claim, create)
async function handleTreasureAction(req, res) {
  try {
    const { action, walletAddress, characterId, treasureId, coordinates, cluesUsed } = req.body;

    if (!action || !walletAddress) {
      return res.status(400).json({ error: 'Action and wallet address required' });
    }

    // Get character if provided
    let character = null;
    if (characterId) {
      character = await GameCharacter.findOne({ 
        characterId, 
        ownerAddress: walletAddress 
      });
      
      if (!character) {
        return res.status(404).json({ error: 'Character not found or not owned by wallet' });
      }
    }

    switch (action) {
      case 'search':
        return handleTreasureSearch(req, res, character);
      
      case 'claim':
        return handleTreasureClaim(req, res, character);
      
      case 'create':
        return handleTreasureCreation(req, res, character);
      
      case 'get_clue':
        return handleGetClue(req, res, character);
        
      default:
        return res.status(400).json({ error: 'Invalid action' });
    }

  } catch (error) {
    console.error('Error handling treasure action:', error);
    res.status(500).json({ 
      error: 'Failed to handle treasure action',
      details: error.message 
    });
  }
}

// Search for treasure
async function handleTreasureSearch(req, res, character) {
  const { treasureId, coordinates, cluesUsed = [] } = req.body;

  if (!treasureId || !coordinates) {
    return res.status(400).json({ error: 'Treasure ID and coordinates required for search' });
  }

  // Get treasure
  const treasure = await Treasure.findOne({ treasureId });
  if (!treasure) {
    return res.status(404).json({ error: 'Treasure not found' });
  }

  // Check energy requirement
  if (character && character.stats.energy < treasure.requirements.energyCost) {
    return res.status(400).json({ 
      error: 'Insufficient energy',
      required: treasure.requirements.energyCost,
      current: character.stats.energy
    });
  }

  // Check level requirement
  if (character && character.level < treasure.requirements.minimumLevel) {
    return res.status(400).json({ 
      error: 'Level too low',
      required: treasure.requirements.minimumLevel,
      current: character.level
    });
  }

  // Attempt discovery
  const result = treasure.attemptDiscovery(
    req.body.walletAddress,
    character?.characterId || 'no_character',
    coordinates,
    cluesUsed
  );

  // Deduct energy if character is involved
  if (character) {
    character.stats.energy -= treasure.requirements.energyCost;
    
    // Update treasure hunt stats
    if (result.success) {
      character.treasureHuntStats.treasuresFound++;
      character.treasureHuntStats.lastTreasureFoundAt = new Date();
    }
    character.treasureHuntStats.totalCluesUsed += cluesUsed.length;
    character.treasureHuntStats.successRate = 
      (character.treasureHuntStats.treasuresFound / (character.treasureHuntStats.treasuresFound + 1)) * 100;
    
    await character.save();
  }

  await treasure.save();

  res.status(200).json({
    success: true,
    searchResult: {
      found: result.success,
      distance: result.distance,
      treasure: result.treasure ? {
        name: treasure.treasureType,
        rarity: treasure.rarity,
        contents: treasure.contents
      } : null
    },
    energyUsed: treasure.requirements.energyCost,
    coordinates: coordinates,
    message: result.success ? 
      'Treasure discovered! You can now claim it.' : 
      `No treasure found. Distance: ${result.distance} units away.`
  });
}

// Claim discovered treasure
async function handleTreasureClaim(req, res, character) {
  const { treasureId } = req.body;

  if (!treasureId) {
    return res.status(400).json({ error: 'Treasure ID required for claim' });
  }

  const treasure = await Treasure.findOne({ treasureId });
  if (!treasure) {
    return res.status(404).json({ error: 'Treasure not found' });
  }

  const result = treasure.claimTreasure(
    req.body.walletAddress,
    character?.characterId || 'no_character'
  );

  if (!result.success) {
    return res.status(400).json({ error: result.reason });
  }

  // Award treasure contents to character
  if (character) {
    // Add items to inventory
    result.contents.items.forEach(item => {
      character.addItem(item);
    });
    
    // Add experience if any
    if (result.contents.tokens > 0) {
      character.gainExperience(Math.floor(result.contents.tokens / 10));
    }
    
    await character.save();
  }

  await treasure.save();

  res.status(200).json({
    success: true,
    claimed: true,
    contents: result.contents,
    message: 'Treasure claimed successfully!'
  });
}

// Create new treasure (for inscription-based treasures)
async function handleTreasureCreation(req, res, character) {
  const { 
    zone, 
    difficulty = 'medium',
    treasureType = 'inscription',
    inscriptionContent,
    coordinates,
    clues
  } = req.body;

  if (!zone) {
    return res.status(400).json({ error: 'Zone required for treasure creation' });
  }

  // Generate treasure using static method
  let treasureData;
  
  if (treasureType === 'inscription' && inscriptionContent) {
    // Create inscription-based treasure
    const inscriptionId = crypto.randomBytes(16).toString('hex');
    
    // Create the inscription first
    const inscription = new Inscription({
      inscriptionId,
      content: inscriptionContent.content,
      contentType: inscriptionContent.contentType || 'text/plain',
      title: inscriptionContent.title || 'Treasure Map',
      description: inscriptionContent.description || 'A mysterious treasure map',
      creator: req.body.walletAddress,
      isListed: false,
      status: 'confirmed'
    });
    
    await inscription.save();
    
    // Create treasure referencing the inscription
    treasureData = {
      ...Treasure.generateRandomTreasure(zone, difficulty),
      treasureType: 'inscription',
      location: {
        ...Treasure.generateRandomTreasure(zone, difficulty).location,
        inscriptionRef: inscriptionId,
        coordinates: coordinates || {
          x: Math.floor(Math.random() * 1000),
          y: Math.floor(Math.random() * 1000),
          zone
        }
      },
      contents: {
        ...Treasure.generateRandomTreasure(zone, difficulty).contents,
        inscriptionData: {
          content: inscriptionContent.content,
          contentType: inscriptionContent.contentType,
          title: inscriptionContent.title,
          description: inscriptionContent.description
        }
      },
      clues: clues || Treasure.generateClues(difficulty),
      creator: {
        walletAddress: req.body.walletAddress,
        characterId: character?.characterId,
        creationReward: difficulty === 'easy' ? 10 : 
                       difficulty === 'medium' ? 25 : 
                       difficulty === 'hard' ? 50 : 100
      }
    };
  } else {
    // Generate random treasure
    treasureData = Treasure.generateRandomTreasure(zone, difficulty);
    treasureData.creator = {
      walletAddress: req.body.walletAddress,
      characterId: character?.characterId,
      creationReward: 5
    };
  }

  const treasure = new Treasure(treasureData);
  
  // Auto-reveal first clue
  if (treasure.clues.length > 0) {
    treasure.revealNextClue();
  }

  await treasure.save();

  // Award creation reward to character
  if (character && treasure.creator.creationReward > 0) {
    character.gainExperience(treasure.creator.creationReward);
    await character.save();
  }

  res.status(200).json({
    success: true,
    treasure: {
      treasureId: treasure.treasureId,
      zone: treasure.location.coordinates.zone,
      difficulty: treasure.difficulty,
      rarity: treasure.rarity,
      cluesRevealed: treasure.discoveryState.revealedClues,
      totalClues: treasure.discoveryState.totalClues
    },
    creationReward: treasure.creator.creationReward,
    message: 'Treasure created successfully!'
  });
}

// Get next clue for a treasure
async function handleGetClue(req, res, character) {
  const { treasureId } = req.body;

  if (!treasureId) {
    return res.status(400).json({ error: 'Treasure ID required' });
  }

  const treasure = await Treasure.findOne({ treasureId });
  if (!treasure) {
    return res.status(404).json({ error: 'Treasure not found' });
  }

  // Check if character has energy for clue
  const clueCost = 2;
  if (character && character.stats.energy < clueCost) {
    return res.status(400).json({ 
      error: 'Insufficient energy for clue',
      required: clueCost,
      current: character.stats.energy
    });
  }

  const nextClue = treasure.revealNextClue();
  
  if (!nextClue) {
    return res.status(400).json({ error: 'No more clues available' });
  }

  // Deduct energy
  if (character) {
    character.stats.energy -= clueCost;
    await character.save();
  }

  await treasure.save();

  res.status(200).json({
    success: true,
    clue: {
      content: nextClue.content,
      order: nextClue.order,
      difficulty: nextClue.difficulty,
      type: nextClue.clueType
    },
    progress: {
      revealed: treasure.discoveryState.revealedClues,
      total: treasure.discoveryState.totalClues,
      percentage: treasure.completionPercentage
    },
    energyUsed: clueCost,
    message: 'New clue revealed!'
  });
}