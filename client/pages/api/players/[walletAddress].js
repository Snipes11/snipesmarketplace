// pages/api/players/[walletAddress].js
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
  const { walletAddress } = req.query;

  if (req.method === 'GET') {
    try {
      const { db } = await connectToDatabase();
      
      const player = await db.collection('playerstats').findOne({ walletAddress });
      
      if (!player) {
        return res.status(404).json({
          success: false,
          message: 'Player not found'
        });
      }

      const winRate = player.wins + player.losses > 0 ? 
        ((player.wins / (player.wins + player.losses)) * 100).toFixed(1) : '0.0';

      res.json({
        success: true,
        player: {
          ...player,
          winRate
        }
      });

    } catch (error) {
      console.error('Error fetching player stats:', error);
      res.status(500).json({ 
        success: false, 
        message: 'Failed to fetch player stats',
        error: error.message 
      });
    }
  } else if (req.method === 'PUT') {
    try {
      const updates = req.body;

      const { db } = await connectToDatabase();
      
      const player = await db.collection('playerstats').findOneAndUpdate(
        { walletAddress },
        { $set: { ...updates, updatedAt: new Date() } },
        { returnDocument: 'after' }
      );

      if (!player.value) {
        return res.status(404).json({
          success: false,
          message: 'Player not found'
        });
      }

      res.json({
        success: true,
        player: player.value,
        message: 'Player stats updated successfully'
      });

    } catch (error) {
      console.error('Error updating player stats:', error);
      res.status(500).json({ 
        success: false, 
        message: 'Failed to update player stats',
        error: error.message 
      });
    }
  } else {
    res.status(405).json({ success: false, message: 'Method not allowed' });
  }
}