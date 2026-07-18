import { Connection, PublicKey, Transaction, SystemProgram } from '@solana/web3.js';
import { connectToDatabase } from '../../../lib/db';
import Inscription from '../../../models/Inscription';
import crypto from 'crypto';

const MARKETPLACE_WALLET = process.env.MARKETPLACE_WALLET || 'YourMarketplaceWalletAddress';
const SOLANA_RPC_URL = process.env.SOLANA_RPC_URL || 'https://api.mainnet-beta.solana.com';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { 
      content, 
      contentType, 
      title, 
      description, 
      tags = [], 
      royaltyPercentage = 0,
      creatorAddress 
    } = req.body;

    // Validation
    if (!content || !contentType || !creatorAddress) {
      return res.status(400).json({ 
        error: 'Missing required fields: content, contentType, creatorAddress' 
      });
    }

    // Decode and validate content
    let decodedContent;
    try {
      decodedContent = Buffer.from(content, 'base64').toString('utf-8');
    } catch (error) {
      return res.status(400).json({ error: 'Invalid content encoding' });
    }

    const contentSize = Buffer.from(decodedContent).length;
    if (contentSize > 1000) { // 1KB limit for this example
      return res.status(400).json({ 
        error: `Content too large: ${contentSize} bytes (max 1000 bytes)` 
      });
    }

    // Validate creator address
    let creatorPubkey;
    try {
      creatorPubkey = new PublicKey(creatorAddress);
    } catch (error) {
      return res.status(400).json({ error: 'Invalid creator address' });
    }

    // Generate inscription ID
    const inscriptionId = crypto.randomBytes(16).toString('hex');
    
    // Create inscription data hash (simulating on-chain inscription)
    const inscriptionData = {
      id: inscriptionId,
      content: decodedContent,
      contentType,
      creator: creatorAddress,
      timestamp: Date.now()
    };
    
    const dataHash = crypto
      .createHash('sha256')
      .update(JSON.stringify(inscriptionData))
      .digest('hex');

    // Create Solana transaction
    const connection = new Connection(SOLANA_RPC_URL);
    const transaction = new Transaction();

    // Base cost for inscription (simplified)
    const baseCost = 0.000005 * 1000000000; // 0.000005 SOL in lamports
    const storageCost = Math.ceil(contentSize / 100) * 1000; // Simple storage cost
    const totalCost = baseCost + storageCost;

    // Add instruction to transfer SOL for inscription cost
    if (MARKETPLACE_WALLET && MARKETPLACE_WALLET !== 'YourMarketplaceWalletAddress') {
      const marketplacePubkey = new PublicKey(MARKETPLACE_WALLET);
      
      transaction.add(
        SystemProgram.transfer({
          fromPubkey: creatorPubkey,
          toPubkey: marketplacePubkey,
          lamports: totalCost,
        })
      );
    }

    // Add a memo instruction with inscription data (this simulates on-chain inscription)
    // In a real implementation, you'd use a custom program for this
    const memoData = Buffer.from(JSON.stringify({
      type: 'inscription',
      id: inscriptionId,
      contentHash: dataHash,
      contentType,
      size: contentSize
    }));

    // For now, we'll just create a simple transfer transaction
    // In production, you'd implement a proper inscription program
    
    // Get recent blockhash
    const { blockhash } = await connection.getLatestBlockhash();
    transaction.recentBlockhash = blockhash;
    transaction.feePayer = creatorPubkey;

    // Serialize transaction for frontend signing
    const serializedTransaction = transaction.serialize({ 
      requireAllSignatures: false 
    }).toString('base64');

    // Store pending inscription in database (will be confirmed after transaction)
    await connectToDatabase();
    
    const pendingInscription = new Inscription({
      inscriptionId,
      contentHash: dataHash,
      content: decodedContent,
      contentType,
      contentSize,
      title: title || 'Untitled Inscription',
      description: description || '',
      tags: Array.isArray(tags) ? tags : [],
      
      // Creator info
      creator: creatorAddress,
      creatorRoyaltyPercentage: Math.min(Math.max(parseFloat(royaltyPercentage) || 0, 0), 50),
      
      // Status
      status: 'pending', // Will be updated to 'confirmed' after transaction
      isListed: false,
      
      // Timestamps
      createdAt: new Date(),
      updatedAt: new Date(),
      
      // Transaction info (will be filled after confirmation)
      mintTransaction: null,
      
      // Activity
      activityCount: 0,
      viewCount: 0,
      favoriteCount: 0
    });

    await pendingInscription.save();

    res.status(200).json({
      success: true,
      inscriptionId,
      transaction: {
        serializedTransaction,
        instructions: transaction.instructions.length,
        cost: {
          baseCost: baseCost / 1000000000,
          storageCost: storageCost / 1000000000,
          total: totalCost / 1000000000
        }
      },
      contentHash: dataHash,
      contentSize
    });

  } catch (error) {
    console.error('Create inscription error:', error);
    res.status(500).json({ 
      error: 'Failed to create inscription',
      details: error.message 
    });
  }
}