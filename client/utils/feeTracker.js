// utils/feeTracker.js
import { Connection, PublicKey } from '@solana/web3.js';

export class FeeTracker {
  constructor(connection, marketplaceAdminKey) {
    this.connection = connection;
    this.marketplaceAdminKey = new PublicKey(marketplaceAdminKey);
  }

  // Track platform fee collection
  async getPlatformFeeBalance() {
    const balance = await this.connection.getBalance(this.marketplaceAdminKey);
    return balance / 1e9; // Convert lamports to SOL
  }

  // Track individual transaction fees
  async getTransactionFees(signature) {
    const transaction = await this.connection.getTransaction(signature, {
      maxSupportedTransactionVersion: 0
    });
    
    if (!transaction) return null;

    const preBalances = transaction.meta.preBalances;
    const postBalances = transaction.meta.postBalances;
    const accountKeys = transaction.transaction.message.accountKeys;

    return {
      platformFee: this.calculateFeeTransfer(preBalances, postBalances, accountKeys, this.marketplaceAdminKey),
      transactionFee: transaction.meta.fee / 1e9,
      signature
    };
  }

  calculateFeeTransfer(preBalances, postBalances, accountKeys, targetKey) {
    const targetIndex = accountKeys.findIndex(key => key.equals(targetKey));
    if (targetIndex === -1) return 0;

    const balanceChange = postBalances[targetIndex] - preBalances[targetIndex];
    return balanceChange / 1e9; // Convert to SOL
  }

  // Get total platform revenue
  async getTotalRevenue(startDate = null) {
    // This would require indexing all marketplace transactions
    // For now, return the current balance as proxy
    return await this.getPlatformFeeBalance();
  }
}

// Usage example:
// const tracker = new FeeTracker(connection, "YourMarketplaceAdminPublicKey");
// const revenue = await tracker.getPlatformFeeBalance();
// console.log(`Platform has collected ${revenue} SOL in fees`);