// utils/transaction-service.js
import { Transaction, sendAndConfirmTransaction } from '@solana/web3.js';

export default class TransactionService {
  constructor(connection, wallet) {
    this.connection = connection;
    this.wallet = wallet;
  }

  async executeTransaction(instructions, signers = [], options = {}) {
    if (!this.wallet?.publicKey) {
      throw new Error('Wallet not connected');
    }
    
    if (!this.wallet.sendTransaction) {
      throw new Error('Wallet sendTransaction method not available');
    }

    try {
      // Create transaction
      const transaction = new Transaction();
      
      // Add instructions
      instructions.forEach(ix => transaction.add(ix));
      
      // Get recent blockhash
      const { blockhash, lastValidBlockHeight } = await this.connection.getLatestBlockhash();
      transaction.recentBlockhash = blockhash;
      transaction.feePayer = this.wallet.publicKey;
      
      // Sign with additional signers if provided
      if (signers.length > 0) {
        transaction.partialSign(...signers);
      }
      
      // Sign and send transaction
      const signature = await this.wallet.sendTransaction(transaction, this.connection, {
        skipPreflight: options.skipPreflight || false,
        preflightCommitment: options.preflightCommitment || 'confirmed',
        maxRetries: options.maxRetries || 3
      });
      
      // Confirm transaction
      const confirmation = await this.connection.confirmTransaction({
        signature,
        blockhash,
        lastValidBlockHeight
      }, 'confirmed');
      
      if (confirmation.value.err) {
        throw new Error(`Transaction failed: ${confirmation.value.err}`);
      }
      
      return {
        signature,
        confirmation,
        success: true
      };
      
    } catch (error) {
      console.error('Transaction error:', error);
      throw new Error(`Transaction failed: ${error.message}`);
    }
  }

  async estimateTransactionFee(instructions, signers = []) {
    try {
      const transaction = new Transaction();
      instructions.forEach(ix => transaction.add(ix));
      
      const { blockhash } = await this.connection.getLatestBlockhash();
      transaction.recentBlockhash = blockhash;
      transaction.feePayer = this.wallet.publicKey;
      
      if (signers.length > 0) {
        transaction.partialSign(...signers);
      }
      
      const fee = await this.connection.getFeeForMessage(
        transaction.compileMessage(),
        'confirmed'
      );
      
      return fee.value || 0;
    } catch (error) {
      console.error('Fee estimation error:', error);
      return 5000; // Fallback fee estimate
    }
  }

  async simulateTransaction(instructions, signers = []) {
    try {
      const transaction = new Transaction();
      instructions.forEach(ix => transaction.add(ix));
      
      const { blockhash } = await this.connection.getLatestBlockhash();
      transaction.recentBlockhash = blockhash;
      transaction.feePayer = this.wallet.publicKey;
      
      if (signers.length > 0) {
        transaction.partialSign(...signers);
      }
      
      const simulation = await this.connection.simulateTransaction(transaction);
      
      return {
        success: !simulation.value.err,
        error: simulation.value.err,
        logs: simulation.value.logs,
        unitsConsumed: simulation.value.unitsConsumed
      };
    } catch (error) {
      console.error('Transaction simulation error:', error);
      return {
        success: false,
        error: error.message,
        logs: [],
        unitsConsumed: 0
      };
    }
  }
  
  // Placeholder methods for marketplace integration
  async buyNFT(nftMint, seller, price) {
    console.log('Program integration in progress. NFT purchase will be available soon.');
    throw new Error('Program integration in progress. This feature will be available soon.');
  }

  async listNFT(nftMint, price) {
    console.log('Program integration in progress. NFT listing will be available soon.');
    throw new Error('Program integration in progress. This feature will be available soon.');
  }

  async createBattle(stakeAmount) {
    console.log('Program integration in progress. Battle creation will be available soon.');
    throw new Error('Program integration in progress. This feature will be available soon.');
  }

  async joinBattle(battleAddress, stakeAmount) {
    console.log('Program integration in progress. Battle join will be available soon.');
    throw new Error('Program integration in progress. This feature will be available soon.');
  }

  async checkBalance(amount) {
    if (!this.wallet.publicKey) return false;
    
    try {
      const balance = await this.connection.getBalance(this.wallet.publicKey);
      return balance >= amount * 1e9; // Convert SOL to lamports
    } catch (error) {
      console.error('Error checking balance:', error);
      return false;
    }
  }
}