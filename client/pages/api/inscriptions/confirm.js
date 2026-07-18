import { Connection } from '@solana/web3.js';
import connectDB from '../../../lib/db';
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

  const { signature, inscriptionId } = req.body;

  if (!signature || !inscriptionId) {
    return res.status(400).json({ error: 'Missing signature or inscriptionId' });
  }

  try {
    // Wait for transaction confirmation
    const confirmation = await connection.confirmTransaction(signature, 'confirmed');
    
    if (confirmation.value.err) {
      // Transaction failed
      await InscriptionTransaction.findOneAndUpdate(
        { signature },
        { 
          status: 'failed',
          errorMessage: confirmation.value.err.toString()
        }
      );

      return res.status(400).json({ 
        error: 'Transaction failed',
        details: confirmation.value.err 
      });
    }

    // Transaction succeeded
    const txRecord = await InscriptionTransaction.findOneAndUpdate(
      { signature },
      { 
        status: 'confirmed',
        blockHeight: confirmation.context.slot
      },
      { new: true }
    );

    return res.status(200).json({
      success: true,
      message: 'Purchase confirmed successfully',
      transaction: txRecord
    });

  } catch (error) {
    console.error('Error confirming purchase:', error);
    return res.status(500).json({ 
      error: 'Failed to confirm purchase',
      details: error.message 
    });
  }
}