import { 
  Connection, 
  PublicKey, 
  Transaction, 
  SystemProgram,
  LAMPORTS_PER_SOL
} from '@solana/web3.js';
import connectDB from '../../../lib/db';
import Inscription from '../../../models/Inscription';
import InscriptionTransaction from '../../../models/InscriptionTransaction';

const HELIUS_API_KEY = process.env.HELIUS_API_KEY;
const connection = new Connection(`https://mainnet.helius-rpc.com/?api-key=${HELIUS_API_KEY}`);

// Marketplace configuration
const MARKETPLACE_FEE_PERCENTAGE = 2.5; // 2.5%
const MARKETPLACE_WALLET = process.env.MARKETPLACE_WALLET_ADDRESS;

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
    buyerAddress,
    buyerSignature // Optional: for verification
  } = req.body;

  // Validation
  if (!inscriptionId || !buyerAddress) {
    return res.status(400).json({ 
      error: 'Missing required fields: inscriptionId, buyerAddress' 
    });
  }

  try {
    // Validate buyer address
    new PublicKey(buyerAddress);
    new PublicKey(MARKETPLACE_WALLET);
  } catch (error) {
    return res.status(400).json({ error: 'Invalid address format' });
  }

  try {
    // Find the inscription
    const inscription = await Inscription.findOne({ inscriptionId });
    
    if (!inscription) {
      return res.status(404).json({ error: 'Inscription not found' });
    }

    // Check if listed for sale
    if (!inscription.isListed) {
      return res.status(400).json({ error: 'Inscription is not listed for sale' });
    }

    // Check if buyer is not the owner
    if (inscription.ownerAddress === buyerAddress) {
      return res.status(400).json({ error: 'Cannot buy your own inscription' });
    }

    // Calculate fees
    const priceInLamports = inscription.price * LAMPORTS_PER_SOL;
    const marketplaceFeeAmount = Math.floor(priceInLamports * (MARKETPLACE_FEE_PERCENTAGE / 100));
    const royaltyFeeAmount = inscription.royaltyPercentage > 0 ? 
      Math.floor(priceInLamports * (inscription.royaltyPercentage / 100)) : 0;
    const totalFees = marketplaceFeeAmount + royaltyFeeAmount;
    const netAmountToSeller = priceInLamports - totalFees;

    // Create the transfer transaction
    const transaction = await createTransferTransaction({
      inscriptionId,
      fromAddress: inscription.ownerAddress,
      toAddress: buyerAddress,
      price: priceInLamports,
      marketplaceFeeAmount,
      royaltyFeeAmount,
      royaltyRecipient: inscription.royaltyRecipient,
      netAmountToSeller
    });

    if (!transaction.success) {
      return res.status(400).json({ 
        error: 'Failed to create transfer transaction',
        details: transaction.error 
      });
    }

    // Record the pending transaction
    const txRecord = new InscriptionTransaction({
      signature: transaction.signature || 'pending',
      inscriptionId,
      type: 'sale',
      fromAddress: inscription.ownerAddress,
      toAddress: buyerAddress,
      price: inscription.price,
      currency: inscription.currency,
      marketplaceFee: {
        amount: marketplaceFeeAmount / LAMPORTS_PER_SOL,
        percentage: MARKETPLACE_FEE_PERCENTAGE,
        recipient: MARKETPLACE_WALLET
      },
      royaltyFee: {
        amount: royaltyFeeAmount / LAMPORTS_PER_SOL,
        percentage: inscription.royaltyPercentage,
        recipient: inscription.royaltyRecipient
      },
      totalFees: totalFees / LAMPORTS_PER_SOL,
      netAmount: netAmountToSeller / LAMPORTS_PER_SOL,
      blockHeight: 0, // Will be updated when confirmed
      blockTime: new Date(),
      status: 'pending'
    });

    await txRecord.save();

    // Update inscription ownership and unlist
    await inscription.transfer(buyerAddress);

    return res.status(200).json({
      success: true,
      message: 'Purchase initiated successfully',
      transaction: {
        signature: transaction.signature,
        serializedTransaction: transaction.serializedTransaction,
        fees: {
          marketplace: marketplaceFeeAmount / LAMPORTS_PER_SOL,
          royalty: royaltyFeeAmount / LAMPORTS_PER_SOL,
          total: totalFees / LAMPORTS_PER_SOL
        },
        netToSeller: netAmountToSeller / LAMPORTS_PER_SOL,
        requiresConfirmation: true
      }
    });

  } catch (error) {
    console.error('Error processing purchase:', error);
    return res.status(500).json({ 
      error: 'Failed to process purchase',
      details: error.message 
    });
  }
}

async function createTransferTransaction({
  inscriptionId,
  fromAddress,
  toAddress,
  price,
  marketplaceFeeAmount,
  royaltyFeeAmount,
  royaltyRecipient,
  netAmountToSeller
}) {
  try {
    const transaction = new Transaction();
    
    // Add marketplace fee transfer
    if (marketplaceFeeAmount > 0) {
      transaction.add(
        SystemProgram.transfer({
          fromPubkey: new PublicKey(toAddress), // Buyer pays fees
          toPubkey: new PublicKey(MARKETPLACE_WALLET),
          lamports: marketplaceFeeAmount,
        })
      );
    }

    // Add royalty fee transfer (if applicable)
    if (royaltyFeeAmount > 0 && royaltyRecipient) {
      try {
        transaction.add(
          SystemProgram.transfer({
            fromPubkey: new PublicKey(toAddress), // Buyer pays royalties
            toPubkey: new PublicKey(royaltyRecipient),
            lamports: royaltyFeeAmount,
          })
        );
      } catch (royaltyError) {
        console.warn('Invalid royalty recipient address, skipping royalty payment');
      }
    }

    // Add payment to seller
    transaction.add(
      SystemProgram.transfer({
        fromPubkey: new PublicKey(toAddress), // Buyer
        toPubkey: new PublicKey(fromAddress), // Seller
        lamports: netAmountToSeller,
      })
    );

    // Get recent blockhash
    const { blockhash } = await connection.getLatestBlockhash();
    transaction.recentBlockhash = blockhash;
    transaction.feePayer = new PublicKey(toAddress);

    // Serialize the transaction for the frontend to sign
    const serializedTransaction = transaction.serialize({
      requireAllSignatures: false,
      verifySignatures: false,
    }).toString('base64');

    return {
      success: true,
      serializedTransaction,
      signature: null // Will be set after signing
    };

  } catch (error) {
    console.error('Error creating transaction:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

// Endpoint to confirm transaction after it's been signed and sent
export async function confirmPurchase(req, res) {
  const { signature, inscriptionId } = req.body;

  if (!signature || !inscriptionId) {
    return res.status(400).json({ error: 'Missing signature or inscriptionId' });
  }

  try {
    await connectDB();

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