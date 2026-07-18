// pages/api/marketplace/profile.js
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

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { address, type = 'all' } = req.query;

    if (!address) {
      return res.status(400).json({ error: 'Address parameter is required' });
    }

    const listings = getListings();
    const purchases = getPurchases();

    let result = {
      address,
      created: [],
      owned: [],
      sold: [],
      purchased: [],
      stats: {
        totalCreated: 0,
        totalSold: 0,
        totalPurchased: 0,
        totalValue: 0
      }
    };

    // Get NFTs created by this address
    if (type === 'all' || type === 'created') {
      result.created = listings.filter(listing => listing.seller === address);
      result.stats.totalCreated = result.created.length;
    }

    // Get NFTs currently owned (created but not sold, or purchased)
    if (type === 'all' || type === 'owned') {
      const activeListing = listings.filter(
        listing => listing.seller === address && listing.status === 'active'
      );
      
      const purchasedNFTs = purchases.filter(
        purchase => purchase.buyer === address
      ).map(purchase => ({
        ...purchase,
        type: 'purchased'
      }));
      
      result.owned = [...activeListing, ...purchasedNFTs];
    }

    // Get NFTs sold by this address
    if (type === 'all' || type === 'sold') {
      result.sold = listings.filter(
        listing => listing.seller === address && listing.status === 'sold'
      );
      result.stats.totalSold = result.sold.length;
      result.stats.totalValue = result.sold.reduce(
        (sum, listing) => sum + parseFloat(listing.price || 0), 0
      );
    }

    // Get NFTs purchased by this address
    if (type === 'all' || type === 'purchased') {
      result.purchased = purchases.filter(purchase => purchase.buyer === address);
      result.stats.totalPurchased = result.purchased.length;
    }

    res.status(200).json({
      success: true,
      profile: result
    });

  } catch (error) {
    console.error('Profile API error:', error);
    res.status(500).json({
      error: 'Failed to fetch profile data',
      details: error.message
    });
  }
}