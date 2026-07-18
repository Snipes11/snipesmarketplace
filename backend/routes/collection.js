// backend/routes/collections.js
const express = require('express');
const router = express.Router();
const { Connection, PublicKey } = require('@solana/web3.js');
const { Metaplex } = require('@metaplex-foundation/js');

const MARKETPLACE_PROGRAM_ID = new PublicKey('bnKEnMnBa5SYqCJWFVZcfv3MxWf6LkdpRHogvUHh5Ge');
const connection = new Connection(process.env.SOLANA_RPC || 'https://api.devnet.solana.com', 'confirmed');

// GET /api/collections - return inscription creators as collections
router.get('/', async (req, res) => {
  try {
    console.log('Collections API called with tab:', req.query.tab);
    const { tab = 'Top' } = req.query;
    
    // Fetch all inscriptions from blockchain
    console.log('📡 Fetching inscriptions from blockchain...');
    const inscriptions = await fetchInscriptionsFromBlockchain();
    console.log(`✅ Found ${inscriptions.length} inscriptions on-chain`);
    
    if (inscriptions.length === 0) {
      console.log('⚠️ No inscriptions found, returning empty array');
      return res.json({ 
        success: true, 
        collections: [],
        message: 'No inscriptions found on-chain yet',
        tab 
      });
    }
    
    // Group inscriptions by creator
    const creatorStats = groupInscriptionsByCreator(inscriptions);
    console.log(`👥 Grouped into ${creatorStats.length} creators`);
    
    // Convert to collection format
    const collections = creatorStats.map((stat, index) => ({
      id: stat.creator,
      rank: index + 1,
      name: `Creator ${stat.creator.substring(0, 8)}...`,
      image: '/assets/snipes.png',
      verified: true,
      floorPrice: stat.floorPrice.toFixed(4),
      currency: 'SOL',
      change: stat.change,
      volume: stat.totalVolume,
      chart: stat.change > 0 ? 'up' : 'down',
      items: stat.itemCount,
      creator: stat.creator
    }));

    // Filter by tab
    let filteredCollections = collections;
    if (tab === 'Trending') {
      filteredCollections = collections
        .filter(c => Math.abs(c.change) > 5)
        .sort((a, b) => Math.abs(b.change) - Math.abs(a.change));
    } else if (tab === 'Watchlist') {
      filteredCollections = collections.slice(0, 10);
    } else {
      // Top - sort by volume
      filteredCollections = collections.sort((a, b) => b.volume - a.volume);
    }

    console.log('Returning', filteredCollections.length, 'collections for tab:', tab);
    res.json({ 
      success: true, 
      collections: filteredCollections,
      tab 
    });
  } catch (err) {
    console.error('Collections API error:', err);
    res.status(500).json({ 
      success: false,
      error: err.message,
      collections: [] 
    });
  }
});

// Fetch inscriptions from blockchain
async function fetchInscriptionsFromBlockchain() {
  try {
    const accounts = await connection.getProgramAccounts(MARKETPLACE_PROGRAM_ID, {
      filters: [
        { dataSize: 127 } // Inscription account size
      ]
    });

    const inscriptions = accounts.map(account => {
      const data = account.account.data;
      
      // Skip discriminator (first 8 bytes)
      let offset = 8;
      
      // Parse inscription data
      const creator = new PublicKey(data.slice(offset, offset + 32));
      offset += 32;
      
      const contentHash = data.slice(offset, offset + 32);
      offset += 32;
      
      const contentType = data.slice(offset, offset + 32);
      offset += 32;
      
      const size = data.readUInt32LE(offset);
      offset += 4;
      
      const timestamp = Number(data.readBigInt64LE(offset));
      offset += 8;
      
      const royaltyPercentage = data.readUInt16LE(offset);
      offset += 2;
      
      const isListed = data.readUInt8(offset) === 1;
      offset += 1;
      
      const price = isListed ? Number(data.readBigUInt64LE(offset)) / 1e9 : 0; // Convert lamports to SOL
      
      return {
        publicKey: account.pubkey.toString(),
        creator: creator.toString(),
        contentHash: Buffer.from(contentHash).toString('hex'),
        size,
        timestamp,
        royaltyPercentage,
        isListed,
        price
      };
    });

    // Filter to only include inscriptions that are listed on the marketplace
    const listedInscriptions = inscriptions.filter(inscription => inscription.isListed && inscription.price > 0);
    
    console.log(`📊 Total inscriptions: ${inscriptions.length}, Listed: ${listedInscriptions.length}`);
    
    return listedInscriptions;
  } catch (error) {
    console.error('Error fetching inscriptions:', error);
    return [];
  }
}

// Group inscriptions by creator and calculate stats
function groupInscriptionsByCreator(inscriptions) {
  const creatorMap = new Map();

  inscriptions.forEach(inscription => {
    const creator = inscription.creator;
    
    if (!creatorMap.has(creator)) {
      creatorMap.set(creator, {
        creator,
        items: [],
        itemCount: 0,
        listedCount: 0,
        totalVolume: 0,
        floorPrice: Infinity,
        avgPrice: 0,
        change: 0
      });
    }

    const stats = creatorMap.get(creator);
    stats.items.push(inscription);
    stats.itemCount++;

    if (inscription.isListed && inscription.price > 0) {
      stats.listedCount++;
      stats.totalVolume += inscription.price;
      stats.floorPrice = Math.min(stats.floorPrice, inscription.price);
    }
  });

  // Calculate averages and changes
  const result = Array.from(creatorMap.values()).map(stats => {
    if (stats.floorPrice === Infinity) {
      stats.floorPrice = 0;
    }
    
    if (stats.listedCount > 0) {
      stats.avgPrice = stats.totalVolume / stats.listedCount;
    }

    // Mock 24h change (would use historical data in production)
    stats.change = parseFloat(((Math.random() - 0.5) * 20).toFixed(1));
    
    return stats;
  });

  // Sort by total volume
  return result.sort((a, b) => b.totalVolume - a.totalVolume);
}

module.exports = router;