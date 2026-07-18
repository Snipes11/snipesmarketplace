// pages/api/marketplace/list.js
import fs from 'fs';
import path from 'path';

// Simple file-based database for listings
const LISTINGS_FILE = path.join(process.cwd(), 'data', 'listings.json');

// Ensure data directory exists
const ensureDataDir = () => {
  const dataDir = path.join(process.cwd(), 'data');
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  if (!fs.existsSync(LISTINGS_FILE)) {
    fs.writeFileSync(LISTINGS_FILE, JSON.stringify([], null, 2));
  }
};

// Get all listings
const getListings = () => {
  ensureDataDir();
  try {
    const data = fs.readFileSync(LISTINGS_FILE, 'utf8');
    return JSON.parse(data);
  } catch (error) {
    console.error('Error reading listings:', error);
    return [];
  }
};

// Save listings
const saveListings = (listings) => {
  ensureDataDir();
  try {
    fs.writeFileSync(LISTINGS_FILE, JSON.stringify(listings, null, 2));
    return true;
  } catch (error) {
    console.error('Error saving listings:', error);
    return false;
  }
};

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const listingData = req.body;

    // Validate required fields
    if (!listingData.mintAddress || !listingData.name || !listingData.price || !listingData.seller) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    // Get existing listings
    const listings = getListings();

    // Check if NFT is already listed
    const existingListing = listings.find(l => l.mintAddress === listingData.mintAddress && l.status === 'active');
    if (existingListing) {
      return res.status(400).json({ error: 'NFT is already listed on marketplace' });
    }

    // Create new listing
    const listing = {
      id: Date.now().toString(),
      ...listingData,
      listedAt: new Date().toISOString(),
      status: 'active',
      views: 0,
      favorites: 0
    };

    // Add to listings array
    listings.push(listing);

    // Save to database
    const saved = saveListings(listings);
    
    if (!saved) {
      throw new Error('Failed to save listing to database');
    }

    console.log('📝 New NFT listed successfully:', {
      mint: listing.mintAddress,
      name: listing.name,
      price: listing.price,
      seller: listing.seller
    });

    res.status(200).json({ 
      success: true, 
      message: 'NFT listed successfully on marketplace',
      listing: {
        id: listing.id,
        mintAddress: listing.mintAddress,
        name: listing.name,
        price: listing.price,
        status: 'active'
      }
    });

  } catch (error) {
    console.error('Marketplace listing error:', error);
    res.status(500).json({ 
      error: 'Failed to list NFT', 
      details: error.message 
    });
  }
}