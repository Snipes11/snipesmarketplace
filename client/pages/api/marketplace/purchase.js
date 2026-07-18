// pages/api/marketplace/purchase.js
import fs from 'fs';
import path from 'path';

const LISTINGS_FILE = path.join(process.cwd(), 'data', 'listings.json');
const PURCHASES_FILE = path.join(process.cwd(), 'data', 'purchases.json');

const getListings = () => {
  try {
    if (!fs.existsSync(LISTINGS_FILE)) {
      return [];
    }
    const data = fs.readFileSync(LISTINGS_FILE, 'utf8');
    return JSON.parse(data);
  } catch (error) {
    console.error('Error reading listings:', error);
    return [];
  }
};

const saveListings = (listings) => {
  try {
    const dataDir = path.join(process.cwd(), 'data');
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
    fs.writeFileSync(LISTINGS_FILE, JSON.stringify(listings, null, 2));
    return true;
  } catch (error) {
    console.error('Error saving listings:', error);
    return false;
  }
};

const getPurchases = () => {
  try {
    if (!fs.existsSync(PURCHASES_FILE)) {
      return [];
    }
    const data = fs.readFileSync(PURCHASES_FILE, 'utf8');
    return JSON.parse(data);
  } catch (error) {
    console.error('Error reading purchases:', error);
    return [];
  }
};

const savePurchases = (purchases) => {
  try {
    const dataDir = path.join(process.cwd(), 'data');
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
    fs.writeFileSync(PURCHASES_FILE, JSON.stringify(purchases, null, 2));
    return true;
  } catch (error) {
    console.error('Error saving purchases:', error);
    return false;
  }
};

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { listingId, buyerAddress, transactionSignature } = req.body;

    // Validate required fields
    if (!listingId || !buyerAddress) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    // Get current listings
    const listings = getListings();
    const listingIndex = listings.findIndex(l => l.id === listingId);
    
    if (listingIndex === -1) {
      return res.status(404).json({ error: 'Listing not found' });
    }

    const listing = listings[listingIndex];

    if (listing.status !== 'active') {
      return res.status(400).json({ error: 'NFT is no longer available for purchase' });
    }

    if (listing.seller === buyerAddress) {
      return res.status(400).json({ error: 'Cannot purchase your own NFT' });
    }

    // Create purchase record
    const purchase = {
      id: Date.now().toString(),
      listingId: listing.id,
      mintAddress: listing.mintAddress,
      name: listing.name,
      price: listing.price,
      seller: listing.seller,
      buyer: buyerAddress,
      transactionSignature: transactionSignature || 'simulated-tx-' + Date.now(),
      purchaseDate: new Date().toISOString(),
      status: 'completed'
    };

    // Update listing status
    listings[listingIndex].status = 'sold';
    listings[listingIndex].soldAt = new Date().toISOString();
    listings[listingIndex].buyer = buyerAddress;

    // Save purchases
    const purchases = getPurchases();
    purchases.push(purchase);

    // Save to database
    const listingsSaved = saveListings(listings);
    const purchasesSaved = savePurchases(purchases);

    if (!listingsSaved || !purchasesSaved) {
      throw new Error('Failed to save purchase to database');
    }

    console.log('💰 NFT purchased successfully:', {
      mint: listing.mintAddress,
      name: listing.name,
      price: listing.price,
      seller: listing.seller,
      buyer: buyerAddress
    });

    res.status(200).json({
      success: true,
      message: 'NFT purchased successfully',
      purchase: {
        id: purchase.id,
        mintAddress: purchase.mintAddress,
        name: purchase.name,
        price: purchase.price,
        transactionSignature: purchase.transactionSignature
      }
    });

  } catch (error) {
    console.error('Purchase API error:', error);
    res.status(500).json({
      error: 'Failed to complete purchase',
      details: error.message
    });
  }
}