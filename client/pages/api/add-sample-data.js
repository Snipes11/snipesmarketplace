import connectDB from '../../lib/db';
import NFTListing from '../../models/NFTListing';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();

  await connectDB();

  try {
    // Sample NFT data to add for testing
    const sampleNFTs = [
      {
        mintAddress: 'sample_mint_1',
        name: 'Cosmic Warrior #001',
        description: 'A fierce warrior from the cosmic realm',
        image: 'https://via.placeholder.com/300x300/FF6B6B/FFFFFF?text=Cosmic+Warrior',
        price: 2.5,
        owner: 'wallet123...abc',
        category: 'art',
        verified: true
      },
      {
        mintAddress: 'sample_mint_2', 
        name: 'Digital Dreams #042',
        description: 'Ethereal digital landscape',
        image: 'https://via.placeholder.com/300x300/4ECDC4/FFFFFF?text=Digital+Dreams',
        price: 1.8,
        owner: 'wallet456...def',
        category: 'art',
        verified: false
      },
      {
        mintAddress: 'sample_mint_3',
        name: 'Pixel Punk #123',
        description: 'Retro pixel art character',
        image: 'https://via.placeholder.com/300x300/FFE66D/000000?text=Pixel+Punk',
        price: 0.75,
        owner: 'wallet789...ghi',
        category: 'collectibles',
        verified: true
      }
    ];

    // Add each NFT if it doesn't exist
    for (const nft of sampleNFTs) {
      const existing = await NFTListing.findOne({ mintAddress: nft.mintAddress });
      if (!existing) {
        await NFTListing.create(nft);
      }
    }

    const count = await NFTListing.countDocuments();
    return res.status(200).json({ 
      success: true, 
      message: `Sample data added. Total NFTs: ${count}` 
    });
  } catch (error) {
    console.error('Add sample data error:', error);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
}