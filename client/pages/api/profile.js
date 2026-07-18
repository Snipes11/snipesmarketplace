// pages/api/profile.js
import path from 'path';
import fs from 'fs';

const uploadDir = './public/uploads';
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

export default async function handler(req, res) {
  if (req.method === 'GET') {
    try {
      const { walletAddress } = req.query;
      if (!walletAddress) return res.status(400).json({ error: 'walletAddress required' });
      
      // Return sample profile data (fallback when database is not connected)
      const sampleProfile = {
        walletAddress,
        username: 'NFT Collector',
        bio: 'Welcome to my Solana NFT collection! I love collecting unique digital art.',
        url: 'https://example.com',
        email: 'collector@example.com',
        avatarPath: '/default-avatar.svg',
        coverPath: '/cover-placeholder.svg',
        socials: {
          twitter: '@snipesdcampbot',
          discord: 'https://discord.gg/StGesQpz',
          telegram: 'https://t.me/+Swljbj9haOthZjA0'
        }
      };
      
      return res.status(200).json({ profile: sampleProfile });
    } catch (err) {
      console.error(err);
      return res.status(500).json({ error: err.message });
    }
  }

  if (req.method === 'PUT') {
    try {
      const { walletAddress, username, bio, url, email, socials } = req.body;
      if (!walletAddress) return res.status(400).json({ error: 'walletAddress required' });

      // Return success with the updated data (mock update since no DB)
      const updatedProfile = {
        walletAddress,
        username: username || 'NFT Collector',
        bio: bio || 'Welcome to my Solana NFT collection!',
        url: url || '',
        email: email || '',
        avatarPath: '/default-avatar.svg',
        coverPath: '/cover-placeholder.svg',
        socials: socials || {}
      };

      return res.status(200).json({ profile: updatedProfile });
    } catch (err) {
      console.error(err);
      return res.status(500).json({ error: err.message });
    }
  }

  return res.status(405).json({ error: 'Method not allowed' });
}
