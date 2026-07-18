import { Connection, PublicKey } from '@solana/web3.js';
import * as anchor from '@coral-xyz/anchor';
import idl from '../../idl/nft_marketplace.json';

// Devnet connection
const connection = new Connection('https://api.devnet.solana.com', 'confirmed');
const PROGRAM_ID = new PublicKey('bnKEnMnBa5SYqCJWFVZcfv3MxWf6LkdpRHogvUHh5Ge');

// Inscription account discriminator from actual on-chain account
const INSCRIPTION_DISCRIMINATOR = Buffer.from([100, 11, 151, 42, 228, 38, 69, 187]);

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { 
    page = 1, 
    limit = 12,
    contentType,
    minPrice,
    maxPrice,
    sortBy = 'newest',
    listedOnly = 'false'
  } = req.query;

  try {
    // Fetch all inscription accounts from blockchain
    const inscriptions = await fetchInscriptionsFromBlockchain({
      contentType,
      minPrice: minPrice ? parseFloat(minPrice) : null,
      maxPrice: maxPrice ? parseFloat(maxPrice) : null,
      listedOnly: listedOnly === 'true'
    });

    // Sort inscriptions
    const sortedInscriptions = sortInscriptions(inscriptions, sortBy);

    // Paginate
    const startIndex = (parseInt(page) - 1) * parseInt(limit);
    const endIndex = startIndex + parseInt(limit);
    const paginatedInscriptions = sortedInscriptions.slice(startIndex, endIndex);

    return res.status(200).json({
      success: true,
      inscriptions: paginatedInscriptions,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: sortedInscriptions.length,
        pages: Math.ceil(sortedInscriptions.length / parseInt(limit))
      }
    });
  } catch (error) {
    console.error('Error fetching inscriptions:', error);
    return res.status(500).json({ 
      error: 'Failed to fetch inscriptions',
      details: error.message 
    });
  }
}

async function fetchInscriptionsFromBlockchain(filters) {
  try {
    console.log('Fetching inscription accounts from program:', PROGRAM_ID.toString());
    
    // Get all program accounts (filter by 127 byte size for inscriptions)
    const accounts = await connection.getProgramAccounts(PROGRAM_ID, {
      filters: [
        {
          dataSize: 127, // Inscription accounts are exactly 127 bytes
        },
      ],
    });

    console.log(`Found ${accounts.length} inscription accounts (127 bytes each)`);

    // Decode and format inscriptions
    const inscriptions = accounts.map(({ pubkey, account }) => {
      try {
        const data = account.data;
        
        // Decode account data according to Inscription struct
        // Layout: 8 (discriminator) + 32 (creator) + 32 (content_hash) + 32 (content_type) + 4 (size) + 8 (timestamp) + 2 (royalty) + 1 (is_listed) + 8 (price)
        
        let offset = 8; // Skip discriminator
        
        // Read creator (32 bytes)
        const creator = new PublicKey(data.slice(offset, offset + 32));
        offset += 32;
        
        // Read content_hash (32 bytes)
        const contentHash = Array.from(data.slice(offset, offset + 32))
          .map(b => b.toString(16).padStart(2, '0'))
          .join('');
        offset += 32;
        
        // Read content_type (32 bytes, null-terminated string)
        const contentTypeBytes = data.slice(offset, offset + 32);
        const contentTypeEnd = contentTypeBytes.indexOf(0);
        const contentType = Buffer.from(
          contentTypeBytes.slice(0, contentTypeEnd === -1 ? 32 : contentTypeEnd)
        ).toString('utf8');
        offset += 32;
        
        // Read size (4 bytes, u32 little-endian)
        const size = data.readUInt32LE(offset);
        offset += 4;
        
        // Read timestamp (8 bytes, i64 little-endian)
        const timestamp = Number(data.readBigInt64LE(offset));
        offset += 8;
        
        // Read royalty_percentage (2 bytes, u16 little-endian)
        const royaltyPercentage = data.readUInt16LE(offset);
        offset += 2;
        
        // Read is_listed (1 byte, bool)
        const isListed = data.readUInt8(offset) !== 0;
        offset += 1;
        
        // Read price (8 bytes, u64 little-endian)
        const price = Number(data.readBigUInt64LE(offset));
        
        console.log(`Decoded inscription: ${pubkey.toString()}, creator: ${creator.toString()}, listed: ${isListed}`);
        
        return {
          address: pubkey.toString(),
          creator: creator.toString(),
          contentHash,
          contentType,
          size,
          timestamp,
          royaltyPercentage: royaltyPercentage / 100, // Convert basis points to percentage
          isListed,
          price: price / 1_000_000_000, // Convert lamports to SOL
          createdAt: new Date(timestamp * 1000).toISOString(),
        };
      } catch (err) {
        console.error('Error decoding inscription:', pubkey.toString(), err);
        return null;
      }
    }).filter(Boolean); // Remove null entries

    console.log(`Successfully decoded ${inscriptions.length} inscriptions`);

    // Apply filters
    let filtered = inscriptions;

    if (filters.contentType) {
      filtered = filtered.filter(i => 
        i.contentType.toLowerCase().includes(filters.contentType.toLowerCase())
      );
    }

    if (filters.listedOnly) {
      filtered = filtered.filter(i => i.isListed);
    }

    if (filters.minPrice !== null) {
      filtered = filtered.filter(i => i.price >= filters.minPrice);
    }

    if (filters.maxPrice !== null) {
      filtered = filtered.filter(i => i.price <= filters.maxPrice);
    }

    console.log(`After filters: ${filtered.length} inscriptions`);

    return filtered;
  } catch (error) {
    console.error('Error fetching inscriptions from blockchain:', error);
    throw error;
  }
}

function sortInscriptions(inscriptions, sortBy) {
  const sorted = [...inscriptions];
  
  switch (sortBy) {
    case 'newest':
      return sorted.sort((a, b) => b.timestamp - a.timestamp);
    case 'oldest':
      return sorted.sort((a, b) => a.timestamp - b.timestamp);
    case 'price_low':
      return sorted.sort((a, b) => a.price - b.price);
    case 'price_high':
      return sorted.sort((a, b) => b.price - a.price);
    default:
      return sorted.sort((a, b) => b.timestamp - a.timestamp);
  }
}