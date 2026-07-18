// utils/snpArenaManager-integrated.js
import { Connection, PublicKey, SystemProgram, Transaction } from '@solana/web3.js';
import { Program, AnchorProvider, BN } from '@coral-xyz/anchor';
import { TOKEN_PROGRAM_ID, getAssociatedTokenAddress } from '@solana/spl-token';
import { PROGRAM_CONFIG } from './program-config';
import snpArenaIdl from '../idl/snp_arena.json';

// Use deployed program configuration
export const SNP_ARENA_PROGRAM_ID = PROGRAM_CONFIG.SNP_ARENA_PROGRAM_ID;
export const SNP_TOKEN_MINT = PROGRAM_CONFIG.SNIPES_TOKEN_MINT;
export const SNP_DECIMALS = PROGRAM_CONFIG.DECIMALS;
export const MIN_STAKE_AMOUNT = PROGRAM_CONFIG.MIN_STAKE;
export const ENTRY_FEE = PROGRAM_CONFIG.ENTRY_FEE;

export class SNPArenaManager {
  constructor(connection, wallet, program = null) {
    this.connection = connection;
    this.wallet = wallet;
    
    if (wallet && !program) {
      // Initialize program if not provided
      const provider = new AnchorProvider(connection, wallet, {
        commitment: 'confirmed',
        preflightCommitment: 'confirmed'
      });
      this.program = new Program(snpArenaIdl, SNP_ARENA_PROGRAM_ID, provider);
    } else {
      this.program = program;
    }
  }

  /**
   * Get player stats PDA
   */
  async findPlayerStatsPDA(playerPubkey) {
    try {
      const [playerStatsPDA] = PublicKey.findProgramAddressSync(
        [Buffer.from('player_stats'), playerPubkey.toBuffer()],
        SNP_ARENA_PROGRAM_ID
      );
      return playerStatsPDA;
    } catch (error) {
      console.error('Error finding player stats PDA:', error);
      throw error;
    }
  }

  /**
   * Get vault authority PDA for a battle
   */
  async findVaultAuthorityPDA(battleStatePubkey) {
    try {
      const [vaultAuthority, bump] = PublicKey.findProgramAddressSync(
        [Buffer.from('vault'), battleStatePubkey.toBuffer()],
        SNP_ARENA_PROGRAM_ID
      );
      return { vaultAuthority, bump };
    } catch (error) {
      console.error('Error finding vault authority PDA:', error);
      throw error;
    }
  }

  /**
   * Register a new player
   */
  async registerPlayer() {
    if (!this.program || !this.wallet?.publicKey) {
      throw new Error('Program or wallet not initialized');
    }

    try {
      const playerStatsPDA = await this.findPlayerStatsPDA(this.wallet.publicKey);

      const tx = await this.program.methods
        .registerPlayer()
        .accounts({
          playerStats: playerStatsPDA,
          owner: this.wallet.publicKey,
          systemProgram: SystemProgram.programId,
          rent: web3.SYSVAR_RENT_PUBKEY,
        })
        .rpc();

      return { success: true, signature: tx };
    } catch (error) {
      console.error('Error registering player:', error);
      throw error;
    }
  }

  /**
   * Get player statistics
   */
  async getPlayerStats(playerPubkey) {
    if (!this.program) {
      throw new Error('Program not initialized');
    }

    try {
      const playerStatsPDA = await this.findPlayerStatsPDA(playerPubkey);
      const stats = await this.program.account.playerStats.fetch(playerStatsPDA);
      return stats;
    } catch (error) {
      console.error('Error fetching player stats:', error);
      return null; // Player not registered
    }
  }

  /**
   * Create a new battle
   */
  async createBattle(stakeAmount) {
    if (!this.program || !this.wallet?.publicKey) {
      throw new Error('Program or wallet not initialized');
    }

    try {
      const battleState = web3.Keypair.generate();
      const { vaultAuthority } = await this.findVaultAuthorityPDA(battleState.publicKey);
      
      // Get token accounts
      const vaultToken = await getAssociatedTokenAddress(SNP_TOKEN_MINT, vaultAuthority, true);
      const player1Token = await getAssociatedTokenAddress(SNP_TOKEN_MINT, this.wallet.publicKey);
      const adminToken = await getAssociatedTokenAddress(SNP_TOKEN_MINT, PROGRAM_CONFIG.ADMIN_WALLET);

      const tx = await this.program.methods
        .createBattle(new BN(stakeAmount))
        .accounts({
          battleState: battleState.publicKey,
          vaultAuthority,
          vaultToken,
          adminToken,
          player1Token,
          player1: this.wallet.publicKey,
          tokenProgram: TOKEN_PROGRAM_ID,
          systemProgram: SystemProgram.programId,
          rent: web3.SYSVAR_RENT_PUBKEY,
        })
        .signers([battleState])
        .rpc();

      return { 
        success: true, 
        signature: tx, 
        battleId: battleState.publicKey.toString() 
      };
    } catch (error) {
      console.error('Error creating battle:', error);
      throw error;
    }
  }

  /**
   * Join an existing battle
   */
  async joinBattle(battleStatePubkey, stakeAmount) {
    if (!this.program || !this.wallet?.publicKey) {
      throw new Error('Program or wallet not initialized');
    }

    try {
      // Get battle state to find player1
      const battleState = await this.program.account.battleState.fetch(battleStatePubkey);
      const { vaultAuthority } = await this.findVaultAuthorityPDA(battleStatePubkey);
      
      // Get token accounts
      const vaultToken = await getAssociatedTokenAddress(SNP_TOKEN_MINT, vaultAuthority, true);
      const player2Token = await getAssociatedTokenAddress(SNP_TOKEN_MINT, this.wallet.publicKey);
      const adminToken = await getAssociatedTokenAddress(SNP_TOKEN_MINT, PROGRAM_CONFIG.ADMIN_WALLET);

      const tx = await this.program.methods
        .joinBattle(new BN(stakeAmount))
        .accounts({
          battleState: battleStatePubkey,
          player1: battleState.player1,
          vaultAuthority,
          vaultToken,
          adminToken,
          player2Token,
          player2: this.wallet.publicKey,
          tokenProgram: TOKEN_PROGRAM_ID,
        })
        .rpc();

      return { success: true, signature: tx };
    } catch (error) {
      console.error('Error joining battle:', error);
      throw error;
    }
  }

  /**
   * End a battle with winner determination
   */
  async endBattle(battleStatePubkey, winner) {
    if (!this.program || !this.wallet?.publicKey) {
      throw new Error('Program or wallet not initialized');
    }

    try {
      const battleState = await this.program.account.battleState.fetch(battleStatePubkey);
      const { vaultAuthority } = await this.findVaultAuthorityPDA(battleStatePubkey);
      
      // Get player stats PDAs
      const player1Stats = await this.findPlayerStatsPDA(battleState.player1);
      const player2Stats = await this.findPlayerStatsPDA(battleState.player2);
      
      // Get token accounts
      const vaultToken = await getAssociatedTokenAddress(SNP_TOKEN_MINT, vaultAuthority, true);
      const winnerToken = await getAssociatedTokenAddress(SNP_TOKEN_MINT, winner);

      const tx = await this.program.methods
        .endBattle(winner)
        .accounts({
          battleState: battleStatePubkey,
          player1: battleState.player1,
          vaultAuthority,
          vaultToken,
          winnerToken,
          player1Stats,
          player2Stats,
          player1Owner: battleState.player1,
          player2Owner: battleState.player2,
          tokenProgram: TOKEN_PROGRAM_ID,
        })
        .rpc();

      return { success: true, signature: tx };
    } catch (error) {
      console.error('Error ending battle:', error);
      throw error;
    }
  }

  /**
   * Get all active battles
   */
  async getAllBattles() {
    if (!this.program) {
      return [];
    }

    try {
      const battles = await this.program.account.battleState.all();
      return battles;
    } catch (error) {
      console.error('Error fetching battles:', error);
      return [];
    }
  }

  /**
   * Get battle state by public key
   */
  async getBattleState(battleStatePubkey) {
    if (!this.program) {
      throw new Error('Program not initialized');
    }

    try {
      const battle = await this.program.account.battleState.fetch(battleStatePubkey);
      return battle;
    } catch (error) {
      console.error('Error fetching battle state:', error);
      throw error;
    }
  }
}

// Export utility functions
export const formatBattleStatus = (status) => {
  if (status.waiting) return 'Waiting';
  if (status.ongoing) return 'Ongoing';
  if (status.ended) return 'Ended';
  return 'Unknown';
};

export const calculatePrizePool = (player1Stake, player2Stake) => {
  return player1Stake + player2Stake;
};

export const formatTokenAmount = (amount, decimals = SNP_DECIMALS) => {
  return (amount / Math.pow(10, decimals)).toFixed(6);
};

export default SNPArenaManager;