// pages/api/players/register.js
import { MongoClient } from 'mongodb';

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/nft_marketplace';

let cachedClient = null;
let cachedDb = null;

async function connectToDatabase() {
  if (cachedClient && cachedDb) {
    return { client: cachedClient, db: cachedDb };
  }

  try {
    const client = new MongoClient(MONGODB_URI);
    await client.connect();
    
    const db = client.db('nft_marketplace');
    
    cachedClient = client;
    cachedDb = db;
    
    return { client, db };
  } catch (error) {
    console.error('Database connection error:', error);
    throw error;
  }
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, message: 'Method not allowed' });
  }

  try {
    const { walletAddress, playerData } = req.body;

    if (!walletAddress) {
      return res.status(400).json({ 
        success: false, 
        message: 'Wallet address is required' 
      });
    }

    const { db } = await connectToDatabase();
    
    // Check if player already exists
    let existingPlayer = await db.collection('playerstats').findOne({ walletAddress });
    
    if (existingPlayer) {
      return res.json({
        success: true,
        alreadyRegistered: true,
        player: existingPlayer,
        message: 'Player already registered'
      });
    }

    // Create new player
    const newPlayer = {
      walletAddress,
      wins: playerData?.wins || 0,
      losses: playerData?.losses || 0,
      level: playerData?.level || 1,
      exp: playerData?.exp || 0,
      winStreak: playerData?.winStreak || 0,
      lastBattle: null,
      createdAt: new Date(),
      updatedAt: new Date()
    };

    const result = await db.collection('playerstats').insertOne(newPlayer);

    if (result.insertedId) {
      res.json({
        success: true,
        alreadyRegistered: false,
        player: { ...newPlayer, _id: result.insertedId },
        message: 'Player registered successfully'
      });
    } else {
      throw new Error('Failed to insert player');
    }

  } catch (error) {
    console.error('Error registering player:', error);
    
    // Return success with simulation mode if database fails
    res.json({
      success: true,
      alreadyRegistered: false,
      player: {
        walletAddress: req.body.walletAddress,
        wins: 0,
        losses: 0,
        level: 1,
        exp: 0,
        winStreak: 0,
        simulation: true
      },
      message: 'Player registered (simulation mode - database unavailable)'
    });
  }
}