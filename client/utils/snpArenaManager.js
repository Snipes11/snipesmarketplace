import { Connection, PublicKey, SystemProgram, Transaction, Ed25519Program } from '@solana/web3.js';
import { TOKEN_PROGRAM_ID, getAssociatedTokenAddress, createAssociatedTokenAccountInstruction } from '@solana/spl-token';
import { PROGRAM_IDS } from './programIds.js';

// SNP Arena Program Configuration
export const SNP_ARENA_PROGRAM_ID = new PublicKey(PROGRAM_IDS.SNP_ARENA);
export const SNP_TOKEN_MINT = new PublicKey('CPCH5EPw4XTRfrn4G7dUVDGoU5NzxgBsu92JzNAymzcF');
export const SNP_DECIMALS = 6;
export const MIN_STAKE_AMOUNT = 75 * Math.pow(10, SNP_DECIMALS); // 75 SNP minimum
export const ENTRY_FEE = 5 * Math.pow(10, SNP_DECIMALS); // 5 SNP entry fee

// Oracle public key for game result verification
export const ORACLE_PUBLIC_KEY = new PublicKey('11111111111111111111111111111112');

// Account size calculations
export const PLAYER_STATS_SIZE = 8 + 32 + 4 + 4 + 4 + 4 + 4 + 8; // Discriminator + pubkey + wins + losses + level + exp + streak + last_battle
export const BATTLE_STATE_SIZE = 8 + 32 + 32 + 8 + 8 + 1 + 8; // Discriminator + player1 + player2 + stake1 + stake2 + status + created_at
export const LEADERBOARD_SIZE = 8 + 4 + (50 * (32 + 4 + 4)); // Discriminator + count + (50 entries * (pubkey + exp + level))

export class SNPArenaManager {
  constructor(connection, wallet, program) {
    this.connection = connection;
    this.wallet = wallet;
    this.program = program;
  }

  /**
   * Create deterministic PDA for player stats
   */
  async findPlayerStatsPDA(playerPubkey) {
    try {
      const [playerStatsPDA] = await PublicKey.findProgramAddress(
        [Buffer.from('player_stats'), playerPubkey.toBuffer()],
        SNP_ARENA_PROGRAM_ID
      );
      return playerStatsPDA;
    } catch (error) {
      console.error('Error finding player stats PDA:', error);
      // Return a mock PDA for development
      return new PublicKey('11111111111111111111111111111112');
    }
  }

  /**
   * Create deterministic PDA for leaderboard
   */
  async findLeaderboardPDA() {
    const [leaderboardPDA] = await PublicKey.findProgramAddress(
      [Buffer.from('leaderboard')],
      SNP_ARENA_PROGRAM_ID
    );
    return leaderboardPDA;
  }

  /**
   * Create deterministic PDA for vault authority
   */
  async findVaultAuthorityPDA() {
    const [vaultAuthorityPDA] = await PublicKey.findProgramAddress(
      [Buffer.from('vault_authority')],
      SNP_ARENA_PROGRAM_ID
    );
    return vaultAuthorityPDA;
  }

  /**
   * Register a new player (creates PlayerStats account)
   */
  async registerPlayer() {
    try {
      if (!this.program) {
        // For development: simulate registration without smart contract
        console.warn('Smart contract not available. Using off-chain simulation for development.');
        
        // Simulate player registration via backend API
        const response = await fetch('/api/players/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            walletAddress: this.wallet.publicKey.toString(),
            playerData: {
              wins: 0,
              losses: 0,
              level: 1,
              exp: 0,
              winStreak: 0
            }
          })
        });
        
        if (!response.ok) {
          throw new Error('Failed to register player via backend');
        }
        
        const data = await response.json();
        
        return {
          simulation: true,
          playerStats: this.wallet.publicKey, // Mock PDA
          alreadyRegistered: data.alreadyRegistered || false,
          message: 'Player registered via off-chain simulation'
        };
      }

      const playerStatsPDA = await this.findPlayerStatsPDA(this.wallet.publicKey);
      
      // Check if already registered
      try {
        const existingAccount = await this.program.account.playerStats.fetch(playerStatsPDA);
        if (existingAccount) {
          return { playerStats: playerStatsPDA, alreadyRegistered: true };
        }
      } catch (e) {
        // Account doesn't exist, proceed with registration
      }

      const tx = await this.program.methods
        .registerPlayer()
        .accounts({
          player: this.wallet.publicKey,
          playerStats: playerStatsPDA,
          systemProgram: SystemProgram.programId,
        })
        .rpc();

      return {
        transactionId: tx,
        playerStats: playerStatsPDA,
        alreadyRegistered: false
      };
    } catch (error) {
      console.error('Error registering player:', error);
      throw error;
    }
  }

  /**
   * Get player statistics
   */
  async getPlayerStats(playerPubkey) {
    try {
      if (!this.program || !this.program.account || !this.program.account.playerStats) {
        console.warn('Program or playerStats account not initialized yet.');
        return null;
      }
      const playerStatsPDA = await this.findPlayerStatsPDA(playerPubkey);
      const stats = await this.program.account.playerStats.fetch(playerStatsPDA);
      
      return {
        pubkey: stats.player,
        wins: stats.wins,
        losses: stats.losses,
        level: stats.level,
        experience: stats.experience,
        winStreak: stats.winStreak,
        lastBattle: stats.lastBattle,
        winRate: stats.wins + stats.losses > 0 ? (stats.wins / (stats.wins + stats.losses) * 100).toFixed(1) : '0.0'
      };
    } catch (error) {
      console.error('Error fetching player stats:', error);
      return null;
    }
  }

  /**
   * Create a new battle
   */
  async createBattle(stakeAmount) {
    try {
      // Validate minimum stake
      if (stakeAmount < MIN_STAKE_AMOUNT) {
        throw new Error(`Minimum stake is ${MIN_STAKE_AMOUNT / Math.pow(10, SNP_DECIMALS)} SNP`);
      }

      const battleId = `battle_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      const battleKeypair = new PublicKey(battleId); // You'll need to generate this properly
      
      const vaultAuthority = await this.findVaultAuthorityPDA();
      const vaultToken = await getAssociatedTokenAddress(SNP_TOKEN_MINT, vaultAuthority, true);
      const playerToken = await getAssociatedTokenAddress(SNP_TOKEN_MINT, this.wallet.publicKey);
      const playerStats = await this.findPlayerStatsPDA(this.wallet.publicKey);

      // Check if vault token account exists, create if not
      const vaultTokenInfo = await this.connection.getAccountInfo(vaultToken);
      const instructions = [];
      
      if (!vaultTokenInfo) {
        instructions.push(
          createAssociatedTokenAccountInstruction(
            this.wallet.publicKey,
            vaultToken,
            vaultAuthority,
            SNP_TOKEN_MINT
          )
        );
      }

      const tx = await this.program.methods
        .createBattle(stakeAmount)
        .accounts({
          player1: this.wallet.publicKey,
          battleState: battleKeypair,
          vaultAuthority,
          vaultToken,
          player1Token: playerToken,
          player1Stats: playerStats,
          tokenProgram: TOKEN_PROGRAM_ID,
          systemProgram: SystemProgram.programId,
        })
        .preInstructions(instructions)
        .rpc();

      return {
        transactionId: tx,
        battleId,
        battleState: battleKeypair,
        stakeAmount,
        totalCost: stakeAmount + ENTRY_FEE
      };
    } catch (error) {
      console.error('Error creating battle:', error);
      throw error;
    }
  }

  /**
   * Join an existing battle
   */
  async joinBattle(battleStatePublicKey, stakeAmount) {
    try {
      // Fetch battle state to get minimum stake requirement
      const battleState = await this.program.account.battleState.fetch(battleStatePublicKey);
      
      if (stakeAmount < battleState.player1Stake) {
        throw new Error(`Minimum stake for this battle is ${battleState.player1Stake / Math.pow(10, SNP_DECIMALS)} SNP`);
      }

      const vaultAuthority = await this.findVaultAuthorityPDA();
      const vaultToken = await getAssociatedTokenAddress(SNP_TOKEN_MINT, vaultAuthority, true);
      const playerToken = await getAssociatedTokenAddress(SNP_TOKEN_MINT, this.wallet.publicKey);
      const playerStats = await this.findPlayerStatsPDA(this.wallet.publicKey);

      const tx = await this.program.methods
        .joinBattle(stakeAmount)
        .accounts({
          player2: this.wallet.publicKey,
          battleState: battleStatePublicKey,
          vaultAuthority,
          vaultToken,
          player2Token: playerToken,
          player2Stats: playerStats,
          tokenProgram: TOKEN_PROGRAM_ID,
        })
        .rpc();

      return {
        transactionId: tx,
        battleState: battleStatePublicKey,
        stakeAmount,
        totalCost: stakeAmount + ENTRY_FEE
      };
    } catch (error) {
      console.error('Error joining battle:', error);
      throw error;
    }
  }

  /**
   * End battle with oracle verification (called by game server)
   */
  async endBattle(battleStatePublicKey, winnerPubkey, gameResult, oraclePrivateKey) {
    try {
      const battleState = await this.program.account.battleState.fetch(battleStatePublicKey);
      
      // Create deterministic message for oracle signature
      const message = JSON.stringify({
        program: "snp_arena",
        battle: battleStatePublicKey.toBase58(),
        winner: winnerPubkey.toBase58(),
        player1: battleState.player1.toBase58(),
        player2: battleState.player2.toBase58(),
        timestamp: Math.floor(Date.now() / 1000),
        result: gameResult
      });
      
      const messageBuffer = Buffer.from(message);
      
      // Sign message with oracle private key
      const signature = nacl.sign.detached(messageBuffer, oraclePrivateKey);
      
      // Create Ed25519 verification instruction
      const ed25519Instruction = Ed25519Program.createInstructionWithPublicKey({
        publicKey: ORACLE_PUBLIC_KEY.toBuffer(),
        message: messageBuffer,
        signature,
      });

      const vaultAuthority = await this.findVaultAuthorityPDA();
      const vaultToken = await getAssociatedTokenAddress(SNP_TOKEN_MINT, vaultAuthority, true);
      const winnerToken = await getAssociatedTokenAddress(SNP_TOKEN_MINT, winnerPubkey);
      const player1Stats = await this.findPlayerStatsPDA(battleState.player1);
      const player2Stats = await this.findPlayerStatsPDA(battleState.player2);
      const leaderboard = await this.findLeaderboardPDA();

      const transaction = new Transaction()
        .add(ed25519Instruction) // Add oracle verification first
        .add(
          await this.program.methods
            .endBattle(winnerPubkey, messageBuffer)
            .accounts({
              battleState: battleStatePublicKey,
              vaultAuthority,
              vaultToken,
              winnerToken,
              player1Stats,
              player2Stats,
              leaderboard,
              oracleAuthority: ORACLE_PUBLIC_KEY,
              instructionSysvar: new PublicKey('Sysvar1nstructions1111111111111111111111111'),
              tokenProgram: TOKEN_PROGRAM_ID,
            })
            .instruction()
        );

      const tx = await this.connection.sendTransaction(transaction, [this.wallet]);
      
      return {
        transactionId: tx,
        winner: winnerPubkey,
        battleState: battleStatePublicKey,
        message: messageBuffer.toString(),
        oracleVerified: true
      };
    } catch (error) {
      console.error('Error ending battle:', error);
      throw error;
    }
  }

  /**
   * Get all active battles
   */
  async getActiveBattles() {
    try {
      if (!this.program || !this.program.account || !this.program.account.battleState) {
        console.warn('Program or battleState account not initialized yet. Returning empty active battles.');
        return [];
      }
      const battles = await this.program.account.battleState.all([
        {
          memcmp: {
            offset: 8 + 32 + 32 + 8 + 8, // Skip discriminator, player1, player2, stake1, stake2
            bytes: Buffer.from([1]).toString('base64'), // Status = 1 (waiting for player 2)
          }
        }
      ]);

      return battles.map(battle => ({
        publicKey: battle.publicKey,
        player1: battle.account.player1,
        player2: battle.account.player2,
        player1Stake: battle.account.player1Stake,
        player2Stake: battle.account.player2Stake,
        status: battle.account.status,
        createdAt: battle.account.createdAt,
        minStake: battle.account.player1Stake,
        totalPrize: battle.account.player1Stake + battle.account.player2Stake + (ENTRY_FEE * 2)
      }));
    } catch (error) {
      console.error('Error fetching active battles:', error);
      return [];
    }
  }

  /**
   * Get leaderboard
   */
  async getLeaderboard() {
    try {
      if (!this.program || !this.program.account || !this.program.account.leaderboard) {
        console.warn('Program or leaderboard account not initialized yet.');
        return { count: 0, entries: [] };
      }
      const leaderboardPDA = await this.findLeaderboardPDA();
      const leaderboard = await this.program.account.leaderboard.fetch(leaderboardPDA);
      
      return {
        count: leaderboard.count,
        entries: leaderboard.entries.slice(0, leaderboard.count).map((entry, index) => ({
          rank: index + 1,
          player: entry.player,
          experience: entry.experience,
          level: entry.level,
        }))
      };
    } catch (error) {
      console.error('Error fetching leaderboard:', error);
      return { count: 0, entries: [] };
    }
  }

  /**
   * Refund battle if no opponent joins (timeout)
   */
  async refundBattle(battleStatePublicKey) {
    try {
      if (!this.program || !this.program.account || !this.program.account.battleState) {
        throw new Error('Program or battleState account not initialized.');
      }
      const battleState = await this.program.account.battleState.fetch(battleStatePublicKey);
      
      // Check if battle is eligible for refund (24 hours timeout)
      const currentTime = Date.now() / 1000;
      const timeoutDuration = 24 * 60 * 60; // 24 hours
      
      if (currentTime - battleState.createdAt < timeoutDuration) {
        throw new Error('Battle timeout not reached. Wait 24 hours before requesting refund.');
      }

      const vaultAuthority = await this.findVaultAuthorityPDA();
      const vaultToken = await getAssociatedTokenAddress(SNP_TOKEN_MINT, vaultAuthority, true);
      const playerToken = await getAssociatedTokenAddress(SNP_TOKEN_MINT, this.wallet.publicKey);

      const tx = await this.program.methods
        .refundBattle()
        .accounts({
          player1: this.wallet.publicKey,
          battleState: battleStatePublicKey,
          vaultAuthority,
          vaultToken,
          player1Token: playerToken,
          tokenProgram: TOKEN_PROGRAM_ID,
        })
        .rpc();

      return {
        transactionId: tx,
        refundAmount: battleState.player1Stake + ENTRY_FEE,
        battleState: battleStatePublicKey
      };
    } catch (error) {
      console.error('Error refunding battle:', error);
      throw error;
    }
  }

  /**
   * Calculate level from experience
   */
  calculateLevel(experience) {
    // Simple level calculation: level = floor(sqrt(exp / 100))
    return Math.floor(Math.sqrt(experience / 100));
  }

  /**
   * Calculate experience needed for next level
   */
  experienceToNextLevel(currentExp) {
    const currentLevel = this.calculateLevel(currentExp);
    const nextLevelExp = Math.pow(currentLevel + 1, 2) * 100;
    return nextLevelExp - currentExp;
  }

  /**
   * Format SNP token amount for display
   */
  formatTokenAmount(amount) {
    return (amount / Math.pow(10, SNP_DECIMALS)).toLocaleString();
  }

  /**
   * Parse SNP token amount from user input
   */
  parseTokenAmount(amount) {
    return Math.floor(amount * Math.pow(10, SNP_DECIMALS));
  }
}

// Utility functions
export const formatBattleStatus = (status) => {
  const statusMap = {
    0: 'Created',
    1: 'Waiting for Player 2',
    2: 'In Progress',
    3: 'Completed',
    4: 'Cancelled'
  };
  return statusMap[status] || 'Unknown';
};

export const calculatePrizePool = (stake1, stake2) => {
  return stake1 + stake2 + (ENTRY_FEE * 2);
};

export const validateStakeAmount = (amount) => {
  if (amount < MIN_STAKE_AMOUNT) {
    return {
      isValid: false,
      error: `Minimum stake is ${MIN_STAKE_AMOUNT / Math.pow(10, SNP_DECIMALS)} SNP`
    };
  }
  return { isValid: true };
};

export default SNPArenaManager;