import { Connection, PublicKey, SystemProgram } from '@solana/web3.js';
import { TOKEN_PROGRAM_ID, getAssociatedTokenAddress, createTransferInstruction } from '@solana/spl-token';
import { Program, AnchorProvider, BN } from '@coral-xyz/anchor';

// SNP Token configuration
export const SNP_TOKEN_MINT = new PublicKey('CPCH5EPw4XTRfrn4G7dUVDGoU5NzxgBsu92JzNAymzcF');
export const SNP_DECIMALS = 6;

// Battle entry fee tiers (in SNP tokens)
export const BATTLE_FEES = {
  CASUAL: 10 * Math.pow(10, SNP_DECIMALS),      // 10 SNP
  RANKED: 25 * Math.pow(10, SNP_DECIMALS),      // 25 SNP  
  TOURNAMENT: 50 * Math.pow(10, SNP_DECIMALS),  // 50 SNP
  CHAMPIONSHIP: 100 * Math.pow(10, SNP_DECIMALS) // 100 SNP
};

// Prize multipliers for winner-take-all system
export const PRIZE_MULTIPLIERS = {
  CASUAL: 1.8,        // Winner gets 1.8x their entry fee
  RANKED: 1.9,        // Winner gets 1.9x their entry fee
  TOURNAMENT: 2.0,    // Winner gets 2.0x their entry fee
  CHAMPIONSHIP: 2.5   // Winner gets 2.5x their entry fee
};

export class SNPTokenManager {
  constructor(connection, wallet, program) {
    this.connection = connection;
    this.wallet = wallet;
    this.program = program;
  }

  /**
   * Get user's SNP token balance
   */
  async getTokenBalance(userPublicKey) {
    try {
      const associatedTokenAccount = await getAssociatedTokenAddress(
        SNP_TOKEN_MINT,
        userPublicKey
      );

      const tokenAccount = await this.connection.getTokenAccountBalance(associatedTokenAccount);
      return {
        balance: tokenAccount.value.amount,
        decimals: tokenAccount.value.decimals,
        uiAmount: tokenAccount.value.uiAmount
      };
    } catch (error) {
      console.error('Error getting token balance:', error);
      return { balance: '0', decimals: SNP_DECIMALS, uiAmount: 0 };
    }
  }

  /**
   * Check if user has sufficient SNP tokens for battle entry
   */
  async canAffordBattle(userPublicKey, battleType) {
    const balance = await this.getTokenBalance(userPublicKey);
    const requiredFee = BATTLE_FEES[battleType];
    return parseFloat(balance.balance) >= requiredFee;
  }

  /**
   * Calculate battle rewards based on entry fees and battle type
   */
  calculateBattleRewards(entryFee, battleType, isWinner) {
    const multiplier = PRIZE_MULTIPLIERS[battleType] || 1.8;
    
    if (isWinner) {
      return {
        tokens: Math.floor(entryFee * 2 * multiplier), // Winner takes both entry fees * multiplier
        exp: this.calculateExpReward(battleType, true),
        ranking: this.calculateRankingPoints(battleType, true)
      };
    } else {
      return {
        tokens: 0, // Winner takes all
        exp: this.calculateExpReward(battleType, false),
        ranking: this.calculateRankingPoints(battleType, false)
      };
    }
  }

  /**
   * Calculate experience rewards
   */
  calculateExpReward(battleType, isWinner) {
    const baseExp = {
      CASUAL: 25,
      RANKED: 50,
      TOURNAMENT: 100,
      CHAMPIONSHIP: 200
    };

    const exp = baseExp[battleType] || 25;
    return isWinner ? exp * 2 : Math.floor(exp * 0.3);
  }

  /**
   * Calculate ranking points
   */
  calculateRankingPoints(battleType, isWinner) {
    const basePoints = {
      CASUAL: 10,
      RANKED: 25,
      TOURNAMENT: 50,
      CHAMPIONSHIP: 100
    };

    const points = basePoints[battleType] || 10;
    return isWinner ? points : -Math.floor(points * 0.5);
  }

  /**
   * Stake tokens for battle entry
   */
  async stakeBattleEntry(battleType, opponentPublicKey = null) {
    try {
      const entryFee = BATTLE_FEES[battleType];
      
      // Check balance first
      const canAfford = await this.canAffordBattle(this.wallet.publicKey, battleType);
      if (!canAfford) {
        throw new Error(`Insufficient SNP tokens. Need ${entryFee / Math.pow(10, SNP_DECIMALS)} SNP`);
      }

      // Create battle staking transaction
      const battleId = `battle_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      
      const tx = await this.program.methods
        .stakeBattleEntry(battleId, battleType, new BN(entryFee))
        .accounts({
          staker: this.wallet.publicKey,
          opponent: opponentPublicKey,
          tokenMint: SNP_TOKEN_MINT,
          // ... other required accounts
        })
        .rpc();

      return {
        battleId,
        transactionId: tx,
        entryFee,
        battleType
      };
    } catch (error) {
      console.error('Error staking battle entry:', error);
      throw error;
    }
  }

  /**
   * Distribute battle rewards to winner
   */
  async distributeBattleRewards(battleId, winnerId, battleType, totalStaked) {
    try {
      const rewards = this.calculateBattleRewards(totalStaked / 2, battleType, true);
      
      const tx = await this.program.methods
        .distributeBattleRewards(battleId, new BN(rewards.tokens))
        .accounts({
          winner: winnerId,
          tokenMint: SNP_TOKEN_MINT,
          // ... other required accounts
        })
        .rpc();

      return {
        transactionId: tx,
        tokensAwarded: rewards.tokens,
        expAwarded: rewards.exp,
        rankingPoints: rewards.ranking
      };
    } catch (error) {
      console.error('Error distributing battle rewards:', error);
      throw error;
    }
  }

  /**
   * Get battle fee for display purposes
   */
  getBattleFeeDisplay(battleType) {
    const fee = BATTLE_FEES[battleType];
    return {
      tokens: fee / Math.pow(10, SNP_DECIMALS),
      formatted: `${fee / Math.pow(10, SNP_DECIMALS)} SNP`,
      wei: fee
    };
  }

  /**
   * Calculate potential winnings
   */
  calculatePotentialWinnings(battleType) {
    const fee = BATTLE_FEES[battleType];
    const multiplier = PRIZE_MULTIPLIERS[battleType];
    const potentialWinnings = (fee * 2 * multiplier) / Math.pow(10, SNP_DECIMALS);
    
    return {
      tokens: potentialWinnings,
      formatted: `${potentialWinnings} SNP`,
      roi: ((multiplier * 2 - 1) * 100).toFixed(1) + '%'
    };
  }

  /**
   * Get marketplace item pricing in SNP tokens
   */
  getMarketplaceItemPricing(itemRarity, itemType) {
    const basePrices = {
      WEAPON: {
        COMMON: 50,
        UNCOMMON: 150,
        RARE: 400,
        EPIC: 1000,
        LEGENDARY: 2500
      },
      ARMOR: {
        COMMON: 40,
        UNCOMMON: 120,
        RARE: 320,
        EPIC: 800,
        LEGENDARY: 2000
      },
      POWERUP: {
        COMMON: 10,
        UNCOMMON: 30,
        RARE: 75,
        EPIC: 200,
        LEGENDARY: 500
      },
      CONSUMABLE: {
        COMMON: 5,
        UNCOMMON: 15,
        RARE: 35,
        EPIC: 100,
        LEGENDARY: 250
      }
    };

    const price = basePrices[itemType]?.[itemRarity] || 50;
    return {
      tokens: price,
      formatted: `${price} SNP`,
      wei: price * Math.pow(10, SNP_DECIMALS)
    };
  }

  /**
   * Purchase marketplace item with SNP tokens
   */
  async purchaseMarketplaceItem(itemId, itemPrice) {
    try {
      const balance = await this.getTokenBalance(this.wallet.publicKey);
      if (parseFloat(balance.balance) < itemPrice) {
        throw new Error('Insufficient SNP tokens for purchase');
      }

      const tx = await this.program.methods
        .purchaseMarketplaceItem(itemId, new BN(itemPrice))
        .accounts({
          buyer: this.wallet.publicKey,
          tokenMint: SNP_TOKEN_MINT,
          // ... other required accounts
        })
        .rpc();

      return {
        transactionId: tx,
        itemId,
        pricePaid: itemPrice
      };
    } catch (error) {
      console.error('Error purchasing marketplace item:', error);
      throw error;
    }
  }

  /**
   * Claim daily SNP token rewards
   */
  async claimDailyRewards() {
    try {
      const dailyReward = 100 * Math.pow(10, SNP_DECIMALS); // 100 SNP daily
      
      const tx = await this.program.methods
        .claimDailyRewards()
        .accounts({
          user: this.wallet.publicKey,
          tokenMint: SNP_TOKEN_MINT,
          // ... other required accounts
        })
        .rpc();

      return {
        transactionId: tx,
        rewardAmount: dailyReward,
        nextClaimTime: Date.now() + (24 * 60 * 60 * 1000) // 24 hours from now
      };
    } catch (error) {
      console.error('Error claiming daily rewards:', error);
      throw error;
    }
  }
}

// Utility functions for token formatting
export const formatTokenAmount = (amount, decimals = SNP_DECIMALS) => {
  return (amount / Math.pow(10, decimals)).toLocaleString();
};

export const parseTokenAmount = (amount, decimals = SNP_DECIMALS) => {
  return amount * Math.pow(10, decimals);
};

// Battle fee validation
export const validateBattleFee = (userBalance, battleType) => {
  const requiredFee = BATTLE_FEES[battleType];
  return {
    isValid: userBalance >= requiredFee,
    required: requiredFee,
    current: userBalance,
    deficit: Math.max(0, requiredFee - userBalance)
  };
};

export default SNPTokenManager;