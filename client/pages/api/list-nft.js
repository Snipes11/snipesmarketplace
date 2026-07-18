import connectDB from '../../lib/db';
import NFTListing from '../../models/NFTListing';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();

  await connectDB();

  const { mintAddress, image, name, description, price, owner } = req.body;

  try {
    const existing = await NFTListing.findOne({ mintAddress });
    if (existing) return res.status(400).json({ success: false, message: 'Already listed' });

    const listing = await NFTListing.create({
      mintAddress, image, name, description, price, owner
    });

    return res.status(200).json({ success: true, listing });
  } catch (error) {
    console.error('Listing error:', error);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
}