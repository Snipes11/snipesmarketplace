// client/utils/programManager.js
import { Connection, PublicKey } from '@solana/web3.js';
import { AnchorProvider, Program, setProvider } from '@coral-xyz/anchor';
import { PROGRAM_CONFIG } from './program-config';

// Import IDLs with deployed program addresses
const NFT_MARKETPLACE_IDL = require('../idl/nft_marketplace.json');
const SNP_ARENA_IDL = require('../idl/snp_arena.json');

class ProgramManager {
  constructor() {
    this.connection = null;
    this.provider = null;
    this.nftMarketplaceProgram = null;
    this.snpArenaProgram = null;
    this.initialized = false;
  }

  /**
   * Initialize the program manager with wallet and connection
   */
  async initialize(wallet) {
    try {
      if (!wallet?.publicKey || !wallet?.signTransaction) {
        throw new Error('Invalid wallet provided');
      }

      console.log('Initializing ProgramManager...');

      // Create connection
      this.connection = new Connection(PROGRAM_CONFIG.RPC_ENDPOINT, 'confirmed');

      // Create provider
      this.provider = new AnchorProvider(this.connection, wallet, {
        preflightCommitment: 'confirmed',
        commitment: 'confirmed',
      });

      // Set global provider
      setProvider(this.provider);

      // Initialize programs with error handling
      await this.initializePrograms();

      this.initialized = true;
      console.log('ProgramManager initialized successfully');

      return {
        success: true,
        message: 'Programs initialized successfully',
        programs: {
          nftMarketplace: !!this.nftMarketplaceProgram,
          snpArena: !!this.snpArenaProgram
        }
      };

    } catch (error) {
      console.error('Error initializing ProgramManager:', error);
      return {
        success: false,
        error: error.message,
        programs: {
          nftMarketplace: false,
          snpArena: false
        }
      };
    }
  }

  /**
   * Initialize individual programs with deployed addresses
   */
  async initializePrograms() {
    // Initialize NFT Marketplace Program
    try {
      this.nftMarketplaceProgram = new Program(
        NFT_MARKETPLACE_IDL,
        PROGRAM_CONFIG.NFT_MARKETPLACE_PROGRAM_ID,
        this.provider
      );
      console.log('✅ NFT Marketplace program initialized:', PROGRAM_CONFIG.NFT_MARKETPLACE_PROGRAM_ID.toString());
    } catch (error) {
      console.warn('⚠️ Failed to initialize NFT Marketplace program:', error.message);
      this.nftMarketplaceProgram = null;
    }

    // Initialize SNP Arena Program
    try {
      this.snpArenaProgram = new Program(
        SNP_ARENA_IDL,
        PROGRAM_CONFIG.SNP_ARENA_PROGRAM_ID,
        this.provider
      );
      console.log('✅ SNP Arena program initialized:', PROGRAM_CONFIG.SNP_ARENA_PROGRAM_ID.toString());
    } catch (error) {
      console.warn('⚠️ Failed to initialize SNP Arena program:', error.message);
      this.snpArenaProgram = null;
    }
  }

  /**
   * Get NFT Marketplace program
   */
  getNftMarketplaceProgram() {
    if (!this.initialized || !this.nftMarketplaceProgram) {
      throw new Error('NFT Marketplace program not initialized');
    }
    return this.nftMarketplaceProgram;
  }

  /**
   * Get SNP Arena program
   */
  getSnpArenaProgram() {
    if (!this.initialized || !this.snpArenaProgram) {
      throw new Error('SNP Arena program not initialized');
    }
    return this.snpArenaProgram;
  }

  /**
   * Get connection
   */
  getConnection() {
    if (!this.connection) {
      throw new Error('Connection not initialized');
    }
    return this.connection;
  }

  /**
   * Get provider
   */
  getProvider() {
    if (!this.provider) {
      throw new Error('Provider not initialized');
    }
    return this.provider;
  }

  /**
   * Check if programs are deployed and accessible
   */
  async validatePrograms() {
    const results = {
      nftMarketplace: { deployed: false, accessible: false },
      snpArena: { deployed: false, accessible: false }
    };

    try {
      // Check NFT Marketplace
      if (this.nftMarketplaceProgram) {
        try {
          const programAccount = await this.connection.getAccountInfo(
            new PublicKey(PROGRAM_IDS.NFT_MARKETPLACE)
          );
          results.nftMarketplace.deployed = !!programAccount;
          results.nftMarketplace.accessible = true;
        } catch (error) {
          console.warn('NFT Marketplace validation failed:', error.message);
        }
      }

      // Check SNP Arena
      if (this.snpArenaProgram) {
        try {
          const programAccount = await this.connection.getAccountInfo(
            new PublicKey(PROGRAM_IDS.SNP_ARENA)
          );
          results.snpArena.deployed = !!programAccount;
          results.snpArena.accessible = true;
        } catch (error) {
          console.warn('SNP Arena validation failed:', error.message);
        }
      }

    } catch (error) {
      console.error('Program validation error:', error);
    }

    return results;
  }

  /**
   * Reset the manager
   */
  reset() {
    this.connection = null;
    this.provider = null;
    this.nftMarketplaceProgram = null;
    this.snpArenaProgram = null;
    this.initialized = false;
  }

  /**
   * Get initialization status
   */
  getStatus() {
    return {
      initialized: this.initialized,
      connection: !!this.connection,
      provider: !!this.provider,
      programs: {
        nftMarketplace: !!this.nftMarketplaceProgram,
        snpArena: !!this.snpArenaProgram
      }
    };
  }
}

// Create singleton instance
const programManager = new ProgramManager();

export default programManager;

// Helper functions for easy access
export const initializePrograms = (wallet) => programManager.initialize(wallet);
export const getNftMarketplaceProgram = () => programManager.getNftMarketplaceProgram();
export const getSnpArenaProgram = () => programManager.getSnpArenaProgram();
export const getConnection = () => programManager.getConnection();
export const getProvider = () => programManager.getProvider();
export const validatePrograms = () => programManager.validatePrograms();
export const getProgramStatus = () => programManager.getStatus();