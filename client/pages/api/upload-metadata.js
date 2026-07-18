// pages/api/upload-metadata.js
import fs from 'fs';
import path from 'path';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const metadata = req.body;

    if (!metadata || !metadata.name) {
      return res.status(400).json({ error: 'Invalid metadata' });
    }

    // Ensure metadata directory exists
    const metadataDir = path.join(process.cwd(), 'public', 'metadata');
    if (!fs.existsSync(metadataDir)) {
      fs.mkdirSync(metadataDir, { recursive: true });
    }

    // Generate unique filename for metadata
    const timestamp = Date.now();
    const filename = `metadata_${timestamp}.json`;
    const filePath = path.join(metadataDir, filename);

    // Write metadata to file
    fs.writeFileSync(filePath, JSON.stringify(metadata, null, 2));

    // Return public URL
    const uri = `${req.headers.origin || 'http://localhost:3001'}/metadata/${filename}`;
    
    res.status(200).json({ 
      success: true, 
      uri,
      filename 
    });

  } catch (error) {
    console.error('Metadata upload error:', error);
    res.status(500).json({ error: 'Metadata upload failed', details: error.message });
  }
}