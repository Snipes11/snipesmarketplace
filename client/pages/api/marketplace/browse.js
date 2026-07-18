// pages/api/marketplace/browse.js
import fs from 'fs';
import path from 'path';

const LISTINGS_FILE = path.join(process.cwd(), 'data', 'listings.json');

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

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { 
      category, 
      minPrice, 
      maxPrice, 
      search, 
      sortBy = 'newest', 
      limit = 20, 
      page = 1 
    } = req.query;

    let listings = getListings();
    
    // Filter only active listings
    listings = listings.filter(listing => listing.status === 'active');

    // Apply filters
    if (category && category !== 'all') {
      listings = listings.filter(listing => 
        listing.category?.toLowerCase() === category.toLowerCase()
      );
    }

    if (minPrice) {
      listings = listings.filter(listing => 
        parseFloat(listing.price) >= parseFloat(minPrice)
      );
    }

    if (maxPrice) {
      listings = listings.filter(listing => 
        parseFloat(listing.price) <= parseFloat(maxPrice)
      );
    }

    if (search) {
      const searchLower = search.toLowerCase();
      listings = listings.filter(listing => 
        listing.name?.toLowerCase().includes(searchLower) ||
        listing.description?.toLowerCase().includes(searchLower) ||
        listing.collection?.toLowerCase().includes(searchLower) ||
        listing.attributes?.some(attr => 
          attr.key?.toLowerCase().includes(searchLower) || 
          attr.value?.toLowerCase().includes(searchLower)
        )
      );
    }

    // Sort listings
    switch (sortBy) {
      case 'newest':
        listings.sort((a, b) => new Date(b.listedAt) - new Date(a.listedAt));
        break;
      case 'oldest':
        listings.sort((a, b) => new Date(a.listedAt) - new Date(b.listedAt));
        break;
      case 'price-low':
        listings.sort((a, b) => parseFloat(a.price) - parseFloat(b.price));
        break;
      case 'price-high':
        listings.sort((a, b) => parseFloat(b.price) - parseFloat(a.price));
        break;
      case 'popular':
        listings.sort((a, b) => (b.views || 0) - (a.views || 0));
        break;
      default:
        break;
    }

    // Pagination
    const total = listings.length;
    const pageSize = parseInt(limit);
    const currentPage = parseInt(page);
    const startIndex = (currentPage - 1) * pageSize;
    const paginatedListings = listings.slice(startIndex, startIndex + pageSize);

    res.status(200).json({
      success: true,
      listings: paginatedListings,
      pagination: {
        total,
        page: currentPage,
        limit: pageSize,
        pages: Math.ceil(total / pageSize)
      },
      filters: {
        category,
        minPrice,
        maxPrice,
        search,
        sortBy
      }
    });

  } catch (error) {
    console.error('Browse API error:', error);
    res.status(500).json({ 
      error: 'Failed to fetch listings', 
      details: error.message 
    });
  }
}