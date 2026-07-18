import { Connection, PublicKey } from '@solana/web3.js';
import connectDB from '../../../lib/db';
import Inscription from '../../../models/Inscription';
import InscriptionTransaction from '../../../models/InscriptionTransaction';

const HELIUS_API_KEY = process.env.HELIUS_API_KEY;
const connection = new Connection(`https://mainnet.helius-rpc.com/?api-key=${HELIUS_API_KEY}`);

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    await connectDB();
  } catch (dbError) {
    console.log('Database connection failed:', dbError.message);
    return res.status(500).json({ error: 'Database connection failed' });
  }

  const { 
    inscriptionId, 
    price, 
    currency = 'SOL',
    ownerAddress,
    signature // Transaction signature proving ownership
  } = req.body;

  // Validation
  if (!inscriptionId || !price || !ownerAddress) {
    return res.status(400).json({ 
      error: 'Missing required fields: inscriptionId, price, ownerAddress' 
    });
  }

  if (price <= 0) {
    return res.status(400).json({ error: 'Price must be greater than 0' });
  }

  try {
    // Validate owner address
    new PublicKey(ownerAddress);
  } catch (error) {
    return res.status(400).json({ error: 'Invalid owner address' });
  }

  try {
    // Find the inscription
    let inscription = await Inscription.findOne({ inscriptionId });
    
    if (!inscription) {
      return res.status(404).json({ error: 'Inscription not found' });
    }

    // Verify ownership
    if (inscription.ownerAddress !== ownerAddress) {
      // Double-check ownership on-chain
      const verified = await verifyOwnership(inscriptionId, ownerAddress);
      if (!verified) {
        return res.status(403).json({ error: 'You do not own this inscription' });
      }
      
      // Update owner if verification passed
      inscription.ownerAddress = ownerAddress;
    }

    // Check if already listed
    if (inscription.isListed) {
      return res.status(400).json({ error: 'Inscription is already listed' });
    }

    // List the inscription
    await inscription.listForSale(price, currency);

    // Record the listing transaction
    if (signature) {
      try {
        const transaction = new InscriptionTransaction({
          signature,
          inscriptionId,
          type: 'list',
          fromAddress: ownerAddress,
          toAddress: ownerAddress, // Same address for listing
          price,
          currency,
          blockHeight: 0, // Would need additional API call
          blockTime: new Date(),
          status: 'confirmed'
        });
        
        await transaction.save();
      } catch (txError) {
        console.error('Error saving listing transaction:', txError);
        // Don't fail the whole operation if transaction logging fails
      }
    }

    return res.status(200).json({
      success: true,
      message: 'Inscription listed successfully',
      inscription: {
        id: inscription.inscriptionId,
        price: inscription.price,
        currency: inscription.currency,
        listedAt: inscription.listedAt,
        isListed: inscription.isListed
      }
    });

  } catch (error) {
    console.error('Error listing inscription:', error);
    return res.status(500).json({ 
      error: 'Failed to list inscription',
      details: error.message 
    });
  }
}

async function verifyOwnership(inscriptionId, claimedOwner) {
  try {
    // Use Helius DAS API to verify current ownership
    const response = await fetch(`https://mainnet.helius-rpc.com/?api-key=${HELIUS_API_KEY}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 'verify-ownership',
        method: 'getAsset',
        params: {
          id: inscriptionId
        }
      })
    });

    const data = await response.json();
    
    if (data.error) {
      console.error('Helius API error:', data.error);
      return false;
    }

    const asset = data.result;
    return asset?.ownership?.owner === claimedOwner;
    
  } catch (error) {
    console.error('Error verifying ownership:', error);
    return false;
  }
}