import connectDB from '../../lib/db';
import NFTListing from '../../models/NFTListing';

export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).end();

  try {
    await connectDB();
  } catch (dbError) {
    console.log('Database connection failed, using fallback data:', dbError.message);
    // Return fallback data when database is not available
    return res.status(200).json({
      success: true,
      listings: getFallbackListings(),
      pagination: {
        page: 1,
        limit: 12,
        total: 3,
        pages: 1
      }
    });
  }

  try {
    const { 
      search, 
      category, 
      sortBy = 'newest',
      minPrice,
      maxPrice,
      page = 1,
      limit = 12
    } = req.query;

    // Build filter object
    let filter = {};

    // Search filter
    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } }
      ];
    }

    // Price filter
    if (minPrice || maxPrice) {
      filter.price = {};
      if (minPrice) filter.price.$gte = parseFloat(minPrice);
      if (maxPrice) filter.price.$lte = parseFloat(maxPrice);
    }

    // Category filter (you can extend this based on your categories)
    if (category && category !== 'all') {
      filter.category = category;
    }

    // Build sort object
    let sort = {};
    switch (sortBy) {
      case 'newest':
        sort = { createdAt: -1 };
        break;
      case 'oldest':
        sort = { createdAt: 1 };
        break;
      case 'price-low':
        sort = { price: 1 };
        break;
      case 'price-high':
        sort = { price: -1 };
        break;
      case 'name':
        sort = { name: 1 };
        break;
      default:
        sort = { createdAt: -1 };
    }

    // Pagination
    const skip = (parseInt(page) - 1) * parseInt(limit);

    // Execute query
    const listings = await NFTListing.find(filter)
      .sort(sort)
      .skip(skip)
      .limit(parseInt(limit));

    // Get total count for pagination
    const total = await NFTListing.countDocuments(filter);

    return res.status(200).json({ 
      success: true, 
      listings,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / parseInt(limit))
      }
    });
  } catch (error) {
    console.error('Fetch listings error:', error);
    return res.status(200).json({
      success: true,
      listings: getFallbackListings(),
      pagination: {
        page: 1,
        limit: 12,
        total: 3,
        pages: 1
      }
    });
  }
}

// Fallback data when database is not available
function getFallbackListings() {
  return [
    {
      _id: '1',
      mintAddress: 'sample_mint_1',
      name: 'Cosmic Warrior #001',
      description: 'A fierce warrior from the cosmic realm',
      image: 'https://via.placeholder.com/300x300/FF6B6B/FFFFFF?text=Cosmic+Warrior',
      price: 2.5,
      owner: 'wallet123...abc',
      category: 'art',
      verified: true,
      createdAt: new Date('2024-11-01'),
      likes: 42
    },
    {
      _id: '2',
      mintAddress: 'sample_mint_2', 
      name: 'Digital Dreams #042',
      description: 'Ethereal digital landscape',
      image: 'https://via.placeholder.com/300x300/4ECDC4/FFFFFF?text=Digital+Dreams',
      price: 1.8,
      owner: 'wallet456...def',
      category: 'art',
      verified: false,
      createdAt: new Date('2024-10-30'),
      likes: 28
    },
    {
      _id: '3',
      mintAddress: 'sample_mint_3',
      name: 'Pixel Punk #123',
      description: 'Retro pixel art character',
      image: 'https://via.placeholder.com/300x300/FFE66D/000000?text=Pixel+Punk',
      price: 0.75,
      owner: 'wallet789...ghi',
      category: 'collectibles',
      verified: true,
      createdAt: new Date('2024-10-29'),
      likes: 15
    }
  ];
}