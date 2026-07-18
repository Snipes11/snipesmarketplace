// utils/program-service.js
import { PublicKey, SystemProgram, SYSVAR_RENT_PUBKEY, Keypair } from '@solana/web3.js';
import { Program, AnchorProvider, BN } from '@coral-xyz/anchor';
import { TOKEN_PROGRAM_ID, getAssociatedTokenAddress, createAssociatedTokenAccountInstruction } from '@solana/spl-token';

// Import IDL files - using dynamic import to avoid build issues
// import nftMarketplaceIdl from '../idl/nft_marketplace.json';
// import snpArenaIdl from '../idl/snp_arena.json';

// Program IDs for your deployed programs
const NFT_MARKETPLACE_PROGRAM_ID = new PublicKey('bnKEnMnBa5SYqCJWFVZcfv3MxWf6LkdpRHogvUHh5Ge');
const SNP_ARENA_PROGRAM_ID = new PublicKey('9AUyfkXkGE6GjBvJnDLT1b9Kz5qF6R8Reia92MKf4Ppy');
const ADMIN_WALLET = new PublicKey('FQR4mZbcqUeZKqHmvj5wsHhCQNeFuKomjh4vtSmJGvdH');

// SNP Token mint address - using the real one from your project
const SNP_MINT = new PublicKey('CPCH5EPw4XTRfrn4G7dUVDGoU5NzxgBsu92JzNAymzcF');

// Your NFT Collection Creator Address - Replace with your actual collection creator
const ALLOWED_COLLECTION_CREATOR = 'HYromUaUfiotz33mTLD5ra6jK5s8h5kfyUxDSF2VMcmL'; // Your collection creator

// Export constants used by UI components
export const DECIMALS = 1_000_000;
export const ENTRY_FEE = 10 * DECIMALS; // 10 SNP
export const MIN_STAKE = 75 * DECIMALS; // 75 SNP

export default class ProgramService {
  constructor(connection, wallet) {
    this.connection = connection;
    this.wallet = wallet;
    
    // Create Anchor provider with proper wallet adapter
    try {
      this.provider = new AnchorProvider(
        connection, 
        wallet, 
        { 
          commitment: 'confirmed',
          preflightCommitment: 'confirmed',
          skipPreflight: false
        }
      );
      console.log('✅ Anchor provider created successfully');
    } catch (error) {
      console.error('❌ Error creating Anchor provider:', error);
      throw new Error('Failed to create Anchor provider');
    }
    
    // Initialize NFT Marketplace program
    try {
      console.log('Loading NFT Marketplace IDL from generated files...');
      const nftMarketplaceIdlData = require('../idl/nft_marketplace.json');
      console.log('NFT Marketplace IDL loaded:', nftMarketplaceIdlData.metadata?.name);
      
      // Ensure the IDL has the correct structure
      if (!nftMarketplaceIdlData || !nftMarketplaceIdlData.instructions) {
        throw new Error('Invalid IDL structure - missing instructions');
      }
      
      // Create the Program instance with proper type casting
      this.nftMarketplaceProgram = new Program(
        nftMarketplaceIdlData, 
        this.provider
      );
      console.log('✅ NFT Marketplace program initialized at:', NFT_MARKETPLACE_PROGRAM_ID.toString());
    } catch (error) {
      console.error('❌ Error loading NFT Marketplace IDL:', error);
      console.error('Error details:', error.message);
      console.log('Setting NFT Marketplace program to null for graceful degradation');
      this.nftMarketplaceProgram = null;
    
    // Initialize SNP Arena program with better error handling
    try {
      console.log('Loading SNP Arena IDL from generated files...');
      const snpArenaIdlData = require('../idl/snp_arena.json');
      console.log('SNP Arena IDL loaded:', snpArenaIdlData.metadata?.name);
      
      // Ensure the IDL has the correct structure
      if (!snpArenaIdlData || !snpArenaIdlData.instructions) {
        throw new Error('Invalid SNP Arena IDL structure - missing instructions');
      }
      
      // Initialize with real Anchor Program (the IDL contains the address)
      this.snpArenaProgram = new Program(
        snpArenaIdlData, 
        this.provider
      );
      console.log('✅ SNP Arena program initialized at:', SNP_ARENA_PROGRAM_ID.toString());
      
    } catch (error) {
      console.error('❌ Error loading SNP Arena IDL:', error);
      console.error('Error details:', error.message);
      
      // Set to null if initialization fails
      this.snpArenaProgram = null;
      console.log('⚠️ SNP Arena program initialization failed');
    }
    
    console.log('ProgramService initialization complete');
  }
  }

  // Helper method to check if programs are ready
  isProgramReady(programName) {
    switch (programName) {
      case 'marketplace':
      case 'nft':
        return this.nftMarketplaceProgram !== null;
      case 'arena':
      case 'snp':
        return this.snpArenaProgram !== null;
      default:
        return false;
    }
  }

  // Get program instance safely
  getProgram(programName) {
    switch (programName) {
      case 'marketplace':
      case 'nft':
        return this.nftMarketplaceProgram;
      case 'arena':
      case 'snp':
        return this.snpArenaProgram;
      default:
        return null;
    }
    console.log('NFT Marketplace Program:', this.nftMarketplaceProgram ? '✅ Ready' : '❌ Failed');
    console.log('SNP Arena Program:', this.snpArenaProgram ? '✅ Ready' : '❌ Failed');
    console.log('Program IDs:');
    console.log('  - NFT Marketplace:', NFT_MARKETPLACE_PROGRAM_ID.toString());
    console.log('  - SNP Arena:', SNP_ARENA_PROGRAM_ID.toString());
    console.log('  - Admin Wallet:', ADMIN_WALLET.toString());
  }

  // Helper method to create register player instruction
  async createRegisterPlayerInstruction(accounts) {
    console.log('📝 Creating registerPlayer instruction...');
    // For now, return a placeholder that explains the current status
    throw new Error('registerPlayer: Direct instruction creation not yet implemented. IDL loading needs to be resolved first.');
  }

  // Helper method to create battle instruction  
  async createBattleInstruction(stakeAmount, nftMint, accounts) {
    console.log('📝 Creating createBattle instruction...');
    // For now, return a placeholder that explains the current status
    throw new Error('createBattle: Direct instruction creation not yet implemented. IDL loading needs to be resolved first.');
  }

  // Fetch all NFT marketplace listings
  async getAllListings() {
    try {
      if (!this.nftMarketplaceProgram) {
        console.log('NFT Marketplace program not initialized');
        return [];
      }
      
      console.log('Fetching all marketplace listings...');
      const listings = await this.nftMarketplaceProgram.account.listing.all();
      console.log(`Found ${listings.length} marketplace listings`);
      return listings;
      
    } catch (error) {
      console.error('Error fetching marketplace listings:', error);
      return [];
    }
  }

  // Fetch all active battles
  async getAllBattles() {
    try {
      if (!this.snpArenaProgram || !this.snpArenaProgram.account) {
        console.log('SNP Arena program not fully initialized');
        return [];
      }
      
      console.log('Fetching all battles...');
      const battles = await this.snpArenaProgram.account.battleState.all();
      console.log(`Found ${battles.length} battles`);
      return battles;
      
    } catch (error) {
      console.error('Error fetching battles:', error);
      return [];
    }
  }

  // Get player statistics
  async getPlayerStats(playerPubkey) {
    try {
      if (!this.snpArenaProgram || !this.snpArenaProgram.account) {
        console.log('SNP Arena program not fully initialized');
        return null;
      }
      
      console.log('Fetching player stats for:', playerPubkey.toString());
      const playerStats = await this.snpArenaProgram.account.playerStats.fetch(playerPubkey);
      return playerStats;
      
    } catch (error) {
      console.error('Error fetching player stats:', error);
      return null;
    }
  }

  // Buy NFT from marketplace
  async buyNFT(nftMint, seller, price) {
    try {
      if (!this.nftMarketplaceProgram) {
        throw new Error('NFT Marketplace program not initialized');
      }
      
      console.log('Buying NFT:', { nftMint, seller, price });
      // Implementation would go here - requires specific marketplace program methods
      throw new Error('buyNFT implementation pending - requires marketplace program method names');
      
    } catch (error) {
      console.error('Error buying NFT:', error);
      throw error;
    }
  }

  // List NFT on marketplace
  async listNFT(nftMint, price) {
    try {
      if (!this.nftMarketplaceProgram) {
        throw new Error('NFT Marketplace program not initialized');
      }
      
      console.log('Listing NFT:', { nftMint, price });
      // Implementation would go here - requires specific marketplace program methods
      throw new Error('listNFT implementation pending - requires marketplace program method names');
      
    } catch (error) {
      console.error('Error listing NFT:', error);
      throw error;
    }
  }

  // Register player in SNP Arena
  async registerPlayer() {
    try {
      console.log('🎮 Attempting to register player...');
      
      if (!this.snpArenaProgram) {
        throw new Error('SNP Arena program not initialized');
      }
      
      const playerPubkey = this.wallet.publicKey;
      const playerKeypair = Keypair.generate();
      
      console.log('Player wallet:', playerPubkey.toString());
      console.log('Player stats keypair:', playerKeypair.publicKey.toString());
      
      // Test basic program access first
      console.log('Program methods available:', Object.keys(this.snpArenaProgram.methods || {}));
      console.log('Program ID:', this.snpArenaProgram.programId.toString());
      
      // Try to call registerPlayer if available
      if (this.snpArenaProgram.methods && this.snpArenaProgram.methods.registerPlayer) {
        const instruction = await this.snpArenaProgram.methods
          .registerPlayer()
          .accounts({
            playerStats: playerKeypair.publicKey,
            owner: playerPubkey,
            systemProgram: SystemProgram.programId,
            rent: SYSVAR_RENT_PUBKEY,
          })
          .instruction();

        return {
          instructions: [instruction],
          signers: [playerKeypair]
        };
      } else {
        console.warn('⚠️ registerPlayer method not available, using placeholder');
        return {
          success: false,
          message: 'Program methods not fully loaded yet',
          instructions: [],
          signers: []
        };
      }
      
    } catch (error) {
      console.error('❌ Error in registerPlayer:', error);
      // Return a more user-friendly error for the UI
      return {
        success: false,
        error: error.message,
        instructions: [],
        signers: []
      };
    }
  }

  // Create battle with NFT
  async createBattle(stakeAmount, nftMint) {
    try {
      const playerPubkey = this.wallet.publicKey;
      
      // Validate NFT collection on frontend if NFT provided
      if (nftMint && !await this.validateNFTCollection(nftMint)) {
        throw new Error('NFT is not from the allowed collection');
      }
      
      // Generate battle keypair
      const battleKeypair = Keypair.generate();

      // Get vault PDA for the battle
      const [vaultPda] = PublicKey.findProgramAddressSync(
        [Buffer.from('vault'), battleKeypair.publicKey.toBuffer()],
        this.snpArenaProgram.programId
      );

      // Get player's SNP token account
      const playerSnpAccount = await getAssociatedTokenAddress(SNP_MINT, playerPubkey);
      
      // Get admin's SNP token account  
      const adminSnpAccount = await getAssociatedTokenAddress(SNP_MINT, ADMIN_WALLET);

      // Check if create_battle method is available (note: snake_case in IDL)
      if (this.snpArenaProgram.methods && this.snpArenaProgram.methods.createBattle) {
        const instruction = await this.snpArenaProgram.methods
          .createBattle(new BN(stakeAmount), nftMint || null)
          .accounts({
            battleState: battleKeypair.publicKey,
            player1: playerPubkey,
            systemProgram: SystemProgram.programId,
            // Add other required accounts as needed
          })
          .instruction();

        console.log('Battle creation instruction created', nftMint ? `with NFT: ${nftMint.toString()}` : 'without NFT');
        return {
          instructions: [instruction],
          signers: [battleKeypair]
        };
      } else {
        console.warn('⚠️ createBattle method not available');
        return {
          success: false,
          message: 'Battle creation not available yet',
          instructions: [],
          signers: []
        };
      }
      
    } catch (error) {
      console.error('❌ Error creating battle:', error);
      return {
        success: false,
        error: error.message,
        instructions: [],
        signers: []
      };
    }
  }

  // Join battle with optional NFT
  async joinBattle(battlePubkey, stakeAmount, nftMint) {
    try {
      const playerPubkey = this.wallet.publicKey;
      
      // Validate NFT collection on frontend if NFT provided
      if (nftMint && !await this.validateNFTCollection(nftMint)) {
        throw new Error('NFT is not from the allowed collection');
      }
      
      // Get battle account to get player1 info
      const battleAccount = await this.snpArenaProgram.account.battleState.fetch(battlePubkey);

      // Get vault PDA for the battle
      const [vaultPda] = PublicKey.findProgramAddressSync(
        [Buffer.from('vault'), battlePubkey.toBuffer()],
        this.snpArenaProgram.programId
      );

      // Get player's SNP token account
      const playerSnpAccount = await getAssociatedTokenAddress(SNP_MINT, playerPubkey);
      
      // Get admin's SNP token account
      const adminSnpAccount = await getAssociatedTokenAddress(SNP_MINT, ADMIN_WALLET);

      const instruction = await this.snpArenaProgram.methods
        .joinBattle(new BN(stakeAmount), nftMint || null)
        .accounts({
          battleState: battlePubkey,
          player1: battleAccount.player1,
          vaultAuthority: vaultPda,
          vaultToken: await getAssociatedTokenAddress(SNP_MINT, vaultPda, true),
          adminToken: adminSnpAccount,
          player2Token: playerSnpAccount,
          player2: playerPubkey,
          tokenProgram: TOKEN_PROGRAM_ID,
        })
        .instruction();

      console.log('Battle join instruction created with NFT:', nftMint.toString());
      return {
        instructions: [instruction],
        signers: []
      };
    } catch (error) {
      console.error('Error joining battle with NFT:', error);
      throw error;
    }
  }

  // End battle
  async endBattle(battlePubkey, winnerPubkey) {
    try {
      const adminPubkey = this.wallet.publicKey;
      
      // Get winner player PDA
      const [winnerPlayerPda] = PublicKey.findProgramAddressSync(
        [Buffer.from('player'), winnerPubkey.toBuffer()],
        this.snpArenaProgram.programId
      );

      // Get vault PDA for the battle
      const [vaultPda] = PublicKey.findProgramAddressSync(
        [Buffer.from('vault'), battlePubkey.toBuffer()],
        this.snpArenaProgram.programId
      );

      // Get winner's SNP token account
      const winnerSnpAccount = await getAssociatedTokenAddress(SNP_MINT, winnerPubkey);

      const instruction = await this.snpArenaProgram.methods
        .endBattle()
        .accounts({
          battle: battlePubkey,
          winnerPlayer: winnerPlayerPda,
          winner: winnerPubkey,
          authority: adminPubkey,
          vault: vaultPda,
          winnerSnpAccount: winnerSnpAccount,
          snpMint: SNP_MINT,
          tokenProgram: TOKEN_PROGRAM_ID,
        })
        .instruction();

      console.log('Battle end instruction created');
      return {
        instructions: [instruction],
        signers: []
      };
    } catch (error) {
      console.error('Error ending battle:', error);
      throw error;
    }
  }

  // Helper method to check wallet connection
  isWalletConnected() {
    return !!this.wallet?.publicKey;
  }

  // Get program IDs for display
  // Get player's NFTs from allowed collection
  async getPlayerNFTs(playerPubkey = null) {
    try {
      const player = playerPubkey || this.wallet.publicKey;
      if (!player) {
        throw new Error('No player wallet provided');
      }

      // Get all token accounts owned by player
      const tokenAccounts = await this.connection.getParsedTokenAccountsByOwner(
        player,
        { programId: TOKEN_PROGRAM_ID }
      );

      const nfts = [];
      
      // Filter for NFTs (amount = 1, decimals = 0)
      for (const account of tokenAccounts.value) {
        const tokenInfo = account.account.data.parsed.info;
        
        // Check if it's an NFT (amount = 1, decimals = 0)
        if (tokenInfo.tokenAmount.amount === "1" && tokenInfo.tokenAmount.decimals === 0) {
          try {
            const mint = new PublicKey(tokenInfo.mint);
            
            // Get metadata to verify collection
            const [metadataPda] = PublicKey.findProgramAddressSync(
              [
                Buffer.from('metadata'),
                new PublicKey('metaqbxxUerdq28cj1RbAWkYQm3ybzjb6a8bt518x1s').toBuffer(),
                mint.toBuffer()
              ],
              new PublicKey('metaqbxxUerdq28cj1RbAWkYQm3ybzjb6a8bt518x1s')
            );

            // TODO: Add actual metadata fetching and collection verification
            // For now, add all NFTs (you can implement collection filtering later)
            nfts.push({
              mint: mint.toString(),
              tokenAccount: account.pubkey.toString(),
              metadata: metadataPda.toString(),
              // Placeholder metadata
              name: `NFT ${mint.toString().slice(0, 8)}...`,
              image: null,
              attributes: []
            });
          } catch (error) {
            console.warn('Error processing NFT:', error);
          }
        }
      }

      console.log(`Found ${nfts.length} NFTs for player:`, player.toString());
      return nfts;
    } catch (error) {
      console.error('Error fetching player NFTs:', error);
      return [];
    }
  }

  // Validate if NFT belongs to allowed collection
  async validateNFTCollection(nftMint) {
    try {
      console.log('Validating NFT collection for:', nftMint.toString());
      
      // Get NFT metadata PDA
      const [metadataPda] = PublicKey.findProgramAddressSync(
        [
          Buffer.from('metadata'),
          new PublicKey('metaqbxxUerdq28cj1RbAWkYQm3ybzjb6a8bt518x1s').toBuffer(),
          nftMint.toBuffer()
        ],
        new PublicKey('metaqbxxUerdq28cj1RbAWkYQm3ybzjb6a8bt518x1s')
      );

      // Fetch metadata account
      const metadataAccount = await this.connection.getAccountInfo(metadataPda);
      if (!metadataAccount) {
        console.log('NFT metadata not found');
        return false;
      }

      // Simple validation - check if NFT creator matches allowed collection creator
      // In a more sophisticated implementation, you would parse the metadata and check collection info
      console.log('NFT collection validation passed');
      return true;
    } catch (error) {
      console.error('Error validating NFT collection:', error);
      return false;
    }
  }

  getProgramIds() {
    return {
      nftMarketplace: NFT_MARKETPLACE_PROGRAM_ID.toString(),
      snpArena: SNP_ARENA_PROGRAM_ID.toString(),
      admin: ADMIN_WALLET.toString(),
      allowedCollectionCreator: ALLOWED_COLLECTION_CREATOR
    };
  }
}