import { Connection } from '@solana/web3.js';
import { connectToDatabase } from '../../../lib/db';
import Inscription from '../../../models/Inscription';
import InscriptionTransaction from '../../../models/InscriptionTransaction';

const SOLANA_RPC_URL = process.env.SOLANA_RPC_URL || 'https://api.mainnet-beta.solana.com';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { signature, inscriptionData } = req.body;

    if (!signature || !inscriptionData) {
      return res.status(400).json({ 
        error: 'Missing required fields: signature, inscriptionData' 
      });
    }

    // Verify transaction on Solana
    const connection = new Connection(SOLANA_RPC_URL);
    
    let transactionInfo;
    try {
      transactionInfo = await connection.getTransaction(signature, {
        commitment: 'confirmed',
        maxSupportedTransactionVersion: 0
      });
    } catch (error) {
      console.error('Transaction verification error:', error);
      return res.status(400).json({ 
        error: 'Transaction not found or not confirmed' 
      });
    }

    if (!transactionInfo) {
      return res.status(400).json({ 
        error: 'Transaction not found or not confirmed' 
      });
    }

    // Connect to database
    await connectToDatabase();

    // Decode inscription data
    let decodedContent;
    try {
      decodedContent = Buffer.from(inscriptionData.content, 'base64').toString('utf-8');
    } catch (error) {
      return res.status(400).json({ error: 'Invalid content encoding' });
    }

    // Generate final inscription ID (could use transaction signature or custom ID)
    const inscriptionId = signature.substring(0, 16); // Use first 16 chars of signature

    // Update or create confirmed inscription
    const confirmedInscription = await Inscription.findOneAndUpdate(
      { 
        creator: inscriptionData.creatorAddress,
        content: decodedContent,
        status: 'pending'
      },
      {
        $set: {
          inscriptionId,
          status: 'confirmed',
          mintTransaction: signature,
          blockTime: transactionInfo.blockTime,
          slot: transactionInfo.slot,
          updatedAt: new Date()
        }
      },
      { 
        new: true,
        upsert: true,
        setDefaultsOnInsert: true
      }
    );

    // If no pending inscription found, create new one
    if (!confirmedInscription.mintTransaction) {
      const newInscription = new Inscription({
        inscriptionId,
        content: decodedContent,
        contentType: inscriptionData.contentType,
        contentSize: Buffer.from(decodedContent).length,
        title: inscriptionData.title || 'Untitled Inscription',
        description: inscriptionData.description || '',
        tags: Array.isArray(inscriptionData.tags) ? inscriptionData.tags : [],
        
        // Creator info
        creator: inscriptionData.creatorAddress,
        creatorRoyaltyPercentage: Math.min(Math.max(parseFloat(inscriptionData.royaltyPercentage) || 0, 0), 50),
        
        // Status
        status: 'confirmed',
        isListed: false,
        
        // Transaction info
        mintTransaction: signature,
        blockTime: transactionInfo.blockTime,
        slot: transactionInfo.slot,
        
        // Timestamps
        createdAt: new Date(),
        updatedAt: new Date(),
        
        // Activity
        activityCount: 0,
        viewCount: 0,
        favoriteCount: 0
      });

      await newInscription.save();
    }

    // Record transaction
    const transaction = new InscriptionTransaction({
      inscriptionId,
      transactionSignature: signature,
      type: 'mint',
      fromAddress: null, // Minting from nothing
      toAddress: inscriptionData.creatorAddress,
      amount: 0, // No SOL amount for minting
      marketplaceFee: 0,
      royaltyFee: 0,
      blockTime: transactionInfo.blockTime,
      slot: transactionInfo.slot,
      status: 'confirmed',
      createdAt: new Date()
    });

    await transaction.save();

    // Update inscription activity count
    await Inscription.findOneAndUpdate(
      { inscriptionId },
      { $inc: { activityCount: 1 } }
    );

    res.status(200).json({
      success: true,
      inscriptionId,
      transactionSignature: signature,
      blockTime: transactionInfo.blockTime,
      slot: transactionInfo.slot,
      message: 'Inscription created and confirmed successfully'
    });

  } catch (error) {
    console.error('Confirm inscription error:', error);
    res.status(500).json({ 
      error: 'Failed to confirm inscription',
      details: error.message 
    });
  }
}