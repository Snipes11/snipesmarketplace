// utils/program-service.js
import { PublicKey, SystemProgram, SYSVAR_RENT_PUBKEY, Keypair } from '@solana/web3.js';
import { Program, AnchorProvider, BN } from '@coral-xyz/anchor';
import { TOKEN_PROGRAM_ID, getAssociatedTokenAddress, createAssociatedTokenAccountInstruction } from '@solana/spl-token';

// Program IDs for your deployed programs
const NFT_MARKETPLACE_PROGRAM_ID = new PublicKey('4XjHGsWrcAhj64scByLonsA1kc6SACDxGiYvgrVLk6TJ');
const SNP_ARENA_PROGRAM_ID = new PublicKey('DpJnGz6GJXKpX2kPAn92Vd8qAebWbJMseUqALN2GtaMT');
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
    
    // Initialize programs to null first
    this.nftMarketplaceProgram = null;
    this.snpArenaProgram = null;
    
    // Initialize programs asynchronously
    this.initializePrograms();
    
    console.log('ProgramService initialization complete');
    console.log('Program IDs:');
    console.log('  - NFT Marketplace:', NFT_MARKETPLACE_PROGRAM_ID.toString());
    console.log('  - SNP Arena:', SNP_ARENA_PROGRAM_ID.toString());
    console.log('  - Admin Wallet:', ADMIN_WALLET.toString());
  }

  async initializePrograms() {
    // Initialize NFT Marketplace program
    try {
      console.log('Loading NFT Marketplace IDL from generated files...');
      const nftMarketplaceIdl = require('../idl/nft_marketplace.json');
      console.log('NFT Marketplace IDL loaded:', !!nftMarketplaceIdl);
      
      this.nftMarketplaceProgram = new Program(
        nftMarketplaceIdl, 
        NFT_MARKETPLACE_PROGRAM_ID, 
        this.provider
      );
      console.log('✅ NFT Marketplace program initialized');
    } catch (error) {
      console.error('❌ Error loading NFT Marketplace IDL:', error);
      console.error('Error details:', error.message);
      this.nftMarketplaceProgram = null;
    }
    
    // Initialize SNP Arena program
    try {
      console.log('Loading SNP Arena IDL from generated files...');
      const snpArenaIdl = require('../idl/snp_arena.json');
      console.log('SNP Arena IDL loaded:', !!snpArenaIdl);
      
      this.snpArenaProgram = new Program(
        snpArenaIdl, 
        SNP_ARENA_PROGRAM_ID, 
        this.provider
      );
      console.log('✅ SNP Arena program initialized with generated IDL');
      
    } catch (error) {
      console.error('❌ Error loading SNP Arena IDL:', error);
      console.error('Error details:', error.message);
      this.snpArenaProgram = null;
    }
    
    console.log('Program initialization results:');
    console.log('NFT Marketplace Program:', this.nftMarketplaceProgram ? '✅ Ready' : '❌ Failed');
    console.log('SNP Arena Program:', this.snpArenaProgram ? '✅ Ready' : '❌ Failed');
  }

  // Helper method to ensure programs are ready
  async ensureInitialized() {
    if (!this.nftMarketplaceProgram && !this.snpArenaProgram) {
      console.log('Programs not initialized, waiting for initialization...');
      await new Promise(resolve => setTimeout(resolve, 1000));
      await this.initializePrograms();
    }
  }

  // Fetch all NFT marketplace listings
  async getAllListings() {
    try {
      await this.ensureInitialized();
      
      if (!this.nftMarketplaceProgram) {
        console.log('NFT Marketplace program not initialized, returning empty array');
        return [];
      }

      console.log('🔍 Fetching all NFT marketplace listings...');
      
      // Get all listing accounts
      const listingAccounts = await this.nftMarketplaceProgram.account.listing.all();
      console.log(`Found ${listingAccounts.length} listings`);

      return listingAccounts.map(account => ({
        publicKey: account.publicKey,
        account: account.account,
        // Add marketplace-specific metadata if needed
        id: account.publicKey.toString(),
        name: `NFT ${account.publicKey.toString().slice(0, 8)}...`,
        description: 'On-chain NFT listing',
        image: '/placeholder-nft.png',
        collection: 'Unknown'
      }));

    } catch (error) {
      console.error('Error fetching listings:', error);
      return [];
    }
  }

  // Fetch all battles from SNP Arena
  async getAllBattles() {
    try {
      await this.ensureInitialized();
      
      if (!this.snpArenaProgram) {
        console.log('SNP Arena program not initialized, returning empty array');
        return [];
      }

      console.log('🔍 Fetching all battles...');
      
      // Get all battle accounts
      const battleAccounts = await this.snpArenaProgram.account.battle.all();
      console.log(`Found ${battleAccounts.length} battles`);

      return battleAccounts.map(account => ({
        publicKey: account.publicKey,
        account: account.account
      }));

    } catch (error) {
      console.error('Error fetching battles:', error);
      return [];
    }
  }

  // Get player stats
  async getPlayerStats(playerPublicKey) {
    try {
      await this.ensureInitialized();
      
      if (!this.snpArenaProgram) {
        console.log('SNP Arena program not initialized');
        return null;
      }

      console.log('📊 Fetching player stats for:', playerPublicKey.toString());

      // Derive the player stats PDA
      const [playerStatsPda] = PublicKey.findProgramAddressSync(
        [Buffer.from('player_stats'), playerPublicKey.toBuffer()],
        SNP_ARENA_PROGRAM_ID
      );

      try {
        const playerStats = await this.snpArenaProgram.account.playerStats.fetch(playerStatsPda);
        console.log('✅ Player stats found:', playerStats);
        return {
          publicKey: playerStatsPda,
          account: playerStats
        };
      } catch (error) {
        console.log('ℹ️ Player not registered yet');
        return null;
      }

    } catch (error) {
      console.error('Error fetching player stats:', error);
      return null;
    }
  }

  // Register player in SNP Arena
  async registerPlayer() {
    try {
      await this.ensureInitialized();
      
      if (!this.snpArenaProgram) {
        throw new Error('SNP Arena program not initialized');
      }

      console.log('📝 Registering player...');

      const playerPublicKey = this.wallet.publicKey;

      // Derive PDAs
      const [playerStatsPda] = PublicKey.findProgramAddressSync(
        [Buffer.from('player_stats'), playerPublicKey.toBuffer()],
        SNP_ARENA_PROGRAM_ID
      );

      // Get player's SNP token account
      const playerSnpTokenAccount = await getAssociatedTokenAddress(
        SNP_MINT,
        playerPublicKey
      );

      const tx = await this.snpArenaProgram.methods
        .registerPlayer()
        .accounts({
          player: playerPublicKey,
          playerStats: playerStatsPda,
          playerSnpTokenAccount: playerSnpTokenAccount,
          snpMint: SNP_MINT,
          systemProgram: SystemProgram.programId,
          tokenProgram: TOKEN_PROGRAM_ID,
          rent: SYSVAR_RENT_PUBKEY,
        })
        .rpc();

      console.log('✅ Player registered! Transaction:', tx);
      return { signature: tx };

    } catch (error) {
      console.error('❌ Error registering player:', error);
      throw error;
    }
  }

  // Create a new battle
  async createBattle(stakeAmount, nftMint = null) {
    try {
      await this.ensureInitialized();
      
      if (!this.snpArenaProgram) {
        throw new Error('SNP Arena program not initialized');
      }

      console.log('⚔️ Creating battle with stake:', stakeAmount, 'NFT:', nftMint?.toString());

      const playerPublicKey = this.wallet.publicKey;
      const battleKeypair = Keypair.generate();

      // Derive PDAs
      const [playerStatsPda] = PublicKey.findProgramAddressSync(
        [Buffer.from('player_stats'), playerPublicKey.toBuffer()],
        SNP_ARENA_PROGRAM_ID
      );

      // Get token accounts
      const playerSnpTokenAccount = await getAssociatedTokenAddress(
        SNP_MINT,
        playerPublicKey
      );

      const [battleVaultPda] = PublicKey.findProgramAddressSync(
        [Buffer.from('battle_vault'), battleKeypair.publicKey.toBuffer()],
        SNP_ARENA_PROGRAM_ID
      );

      let accounts = {
        player: playerPublicKey,
        battle: battleKeypair.publicKey,
        playerStats: playerStatsPda,
        playerSnpTokenAccount: playerSnpTokenAccount,
        battleVault: battleVaultPda,
        snpMint: SNP_MINT,
        systemProgram: SystemProgram.programId,
        tokenProgram: TOKEN_PROGRAM_ID,
        rent: SYSVAR_RENT_PUBKEY,
      };

      // Add NFT-related accounts if NFT is provided
      if (nftMint) {
        const playerNftTokenAccount = await getAssociatedTokenAddress(nftMint, playerPublicKey);
        accounts.nftMint = nftMint;
        accounts.playerNftTokenAccount = playerNftTokenAccount;
      }

      const tx = await this.snpArenaProgram.methods
        .createBattle(new BN(stakeAmount), nftMint)
        .accounts(accounts)
        .signers([battleKeypair])
        .rpc();

      console.log('✅ Battle created! Transaction:', tx);
      console.log('Battle Account:', battleKeypair.publicKey.toString());

      return { 
        signature: tx, 
        battleAccount: battleKeypair.publicKey 
      };

    } catch (error) {
      console.error('❌ Error creating battle:', error);
      throw error;
    }
  }

  // Join an existing battle
  async joinBattle(battlePublicKey, stakeAmount, nftMint = null) {
    try {
      await this.ensureInitialized();
      
      if (!this.snpArenaProgram) {
        throw new Error('SNP Arena program not initialized');
      }

      console.log('🤝 Joining battle:', battlePublicKey.toString());

      const playerPublicKey = this.wallet.publicKey;

      // Derive PDAs
      const [playerStatsPda] = PublicKey.findProgramAddressSync(
        [Buffer.from('player_stats'), playerPublicKey.toBuffer()],
        SNP_ARENA_PROGRAM_ID
      );

      const [battleVaultPda] = PublicKey.findProgramAddressSync(
        [Buffer.from('battle_vault'), battlePublicKey.toBuffer()],
        SNP_ARENA_PROGRAM_ID
      );

      // Get token accounts
      const playerSnpTokenAccount = await getAssociatedTokenAddress(
        SNP_MINT,
        playerPublicKey
      );

      let accounts = {
        player: playerPublicKey,
        battle: battlePublicKey,
        playerStats: playerStatsPda,
        playerSnpTokenAccount: playerSnpTokenAccount,
        battleVault: battleVaultPda,
        snpMint: SNP_MINT,
        tokenProgram: TOKEN_PROGRAM_ID,
      };

      // Add NFT-related accounts if NFT is provided
      if (nftMint) {
        const playerNftTokenAccount = await getAssociatedTokenAddress(nftMint, playerPublicKey);
        accounts.nftMint = nftMint;
        accounts.playerNftTokenAccount = playerNftTokenAccount;
      }

      const tx = await this.snpArenaProgram.methods
        .joinBattle(new BN(stakeAmount), nftMint)
        .accounts(accounts)
        .rpc();

      console.log('✅ Joined battle! Transaction:', tx);
      return { signature: tx };

    } catch (error) {
      console.error('❌ Error joining battle:', error);
      throw error;
    }
  }

  // Buy NFT from marketplace
  async buyNFT(nftMint, seller, price) {
    try {
      await this.ensureInitialized();
      
      if (!this.nftMarketplaceProgram) {
        throw new Error('NFT Marketplace program not initialized');
      }

      console.log('💰 Buying NFT:', nftMint.toString(), 'from:', seller.toString());

      const buyer = this.wallet.publicKey;

      // Derive the listing PDA
      const [listingPda] = PublicKey.findProgramAddressSync(
        [Buffer.from('listing'), nftMint.toBuffer(), seller.toBuffer()],
        NFT_MARKETPLACE_PROGRAM_ID
      );

      // Get token accounts
      const buyerSnpTokenAccount = await getAssociatedTokenAddress(SNP_MINT, buyer);
      const sellerSnpTokenAccount = await getAssociatedTokenAddress(SNP_MINT, seller);
      const buyerNftTokenAccount = await getAssociatedTokenAddress(nftMint, buyer);
      const sellerNftTokenAccount = await getAssociatedTokenAddress(nftMint, seller);

      const tx = await this.nftMarketplaceProgram.methods
        .buyNft()
        .accounts({
          buyer: buyer,
          seller: seller,
          listing: listingPda,
          nftMint: nftMint,
          buyerSnpTokenAccount: buyerSnpTokenAccount,
          sellerSnpTokenAccount: sellerSnpTokenAccount,
          buyerNftTokenAccount: buyerNftTokenAccount,
          sellerNftTokenAccount: sellerNftTokenAccount,
          snpMint: SNP_MINT,
          tokenProgram: TOKEN_PROGRAM_ID,
        })
        .rpc();

      console.log('✅ NFT purchased! Transaction:', tx);
      return { signature: tx };

    } catch (error) {
      console.error('❌ Error buying NFT:', error);
      throw error;
    }
  }
}