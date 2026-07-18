import * as anchor from "@coral-xyz/anchor";
import { PublicKey, SystemProgram, SYSVAR_RENT_PUBKEY, Keypair, Transaction } from "@solana/web3.js";
import {
  TOKEN_PROGRAM_ID,
  ASSOCIATED_TOKEN_PROGRAM_ID,
  getAssociatedTokenAddress,
  createAssociatedTokenAccountInstruction,
  createTransferInstruction,
} from "@solana/spl-token";
import snpArenaIdl from "../idl/snp_arena.json";

// Program constants
export const PROGRAM_ID = new PublicKey("9AUyfkXkGE6GjBvJnDLT1b9Kz5qF6R8Reia92MKf4Ppy"); // SNP Arena Program ID
export const SNP_TOKEN_MINT = new PublicKey("5V2jMjAjqFSfRfrTr1e56GKcZNsMs3Pf8FzG5k2eaM88"); // SNP Token mint
export const ADMIN_TOKEN_ACCOUNT = new PublicKey("FQR4mZbcqUeZKqHmvj5wsHhCQNeFuKomjh4vtSmJGvdH"); // Admin wallet
export const DECIMALS = 6; // SNP token has 6 decimals
export const STORE_WALLET = new PublicKey("FQR4mZbcqUeZKqHmvj5wsHhCQNeFuKomjh4vtSmJGvdH"); // Store/Admin wallet for purchases

// Initialize Anchor Provider
export const initAnchorProvider = (wallet, connection) => {
  console.log("🔄 initAnchorProvider called");
  console.log("Wallet:", wallet?.publicKey?.toString());
  console.log("Connection:", connection?.rpcEndpoint);
  
  if (!wallet || !wallet.publicKey || !connection) {
    console.warn("⚠️ Missing wallet or connection");
    return { program: null, provider: null };
  }
  
  try {
    const provider = new anchor.AnchorProvider(
      connection,
      wallet,
      anchor.AnchorProvider.defaultOptions()
    );
    anchor.setProvider(provider);
    console.log("✅ Provider created");
    
    // Verify IDL structure
    console.log("📋 IDL address from file:", snpArenaIdl.address);
    console.log("📋 Expected PROGRAM_ID:", PROGRAM_ID.toString());
    
    // Create a properly formatted IDL for Anchor
    const formattedIdl = {
      ...snpArenaIdl,
      address: PROGRAM_ID.toString() // Use our constant to ensure consistency
    };
    
    // Initialize program with formatted IDL
    const program = new anchor.Program(formattedIdl, provider);
    
    console.log("✅ SNP Arena program initialized:", program.programId.toString());
    console.log("Program methods available:", Object.keys(program.methods));
    
    // Verify program ID matches
    if (program.programId.toString() !== PROGRAM_ID.toString()) {
      console.error("❌ Program ID mismatch!");
      console.error("Expected:", PROGRAM_ID.toString());
      console.error("Got:", program.programId.toString());
      throw new Error("Program ID mismatch");
    }
    
    return { program, provider };
  } catch (error) {
    console.error("❌ Error initializing anchor provider:", error);
    return { program: null, provider: null };
  }
};

// Find Vault PDA
export const findVaultPDA = async (programId = PROGRAM_ID) => {
  return await PublicKey.findProgramAddress(
    [Buffer.from("vault")],
    programId
  );
};

// Get or create associated token account instruction
export const getOrCreateAssociatedTokenAccountIx = async (
  connection,
  payer,
  mint,
  owner
) => {
  const associatedTokenAddress = await getAssociatedTokenAddress(
    mint,
    owner,
    false,
    TOKEN_PROGRAM_ID,
    ASSOCIATED_TOKEN_PROGRAM_ID
  );

  const accountInfo = await connection.getAccountInfo(associatedTokenAddress);
  
  if (!accountInfo) {
    return {
      address: associatedTokenAddress,
      instruction: createAssociatedTokenAccountInstruction(
        payer,
        associatedTokenAddress,
        owner,
        mint,
        TOKEN_PROGRAM_ID,
        ASSOCIATED_TOKEN_PROGRAM_ID
      )
    };
  }

  return {
    address: associatedTokenAddress,
    instruction: null
  };
};

// Fetch all battles
export const fetchAllBattles = async (program) => {
  try {
    const battles = await program.account.battle.all();
    return battles;
  } catch (error) {
    console.error("Error fetching battles:", error);
    return [];
  }
};

// Create battle on chain
export const createBattleOnChain = async (
  program,
  provider,
  stakeAmount,
  nftMint = null
) => {
  try {
    console.log("🎮 Creating battle on-chain...");
    console.log("Stake amount:", stakeAmount, "SNP");
    console.log("Wallet:", provider.wallet.publicKey.toString());
    
    const battleKeypair = Keypair.generate();
    const wallet = provider.wallet;
    const connection = provider.connection;
    
    console.log("⚔️ Battle address:", battleKeypair.publicKey.toString());
    
    // Find vault PDA for this battle
    const [vaultAuthority, bump] = await PublicKey.findProgramAddress(
      [Buffer.from("vault"), battleKeypair.publicKey.toBuffer()],
      PROGRAM_ID
    );
    
    console.log("🏦 Vault authority:", vaultAuthority.toString());

    // Get player token account
    const playerTokenAccount = await getAssociatedTokenAddress(
      SNP_TOKEN_MINT,
      wallet.publicKey
    );

    // Get vault token account (PDA-owned)
    const vaultTokenAccount = await getAssociatedTokenAddress(
      SNP_TOKEN_MINT,
      vaultAuthority,
      true // allowOwnerOffCurve - vault authority is a PDA
    );

    // Get admin token account
    const adminTokenAccount = await getAssociatedTokenAddress(
      SNP_TOKEN_MINT,
      ADMIN_TOKEN_ACCOUNT
    );
    
    console.log("💳 Player token account:", playerTokenAccount.toString());
    console.log("💳 Vault token account:", vaultTokenAccount.toString());
    console.log("💳 Admin token account:", adminTokenAccount.toString());

    // Check if vault token account exists, if not create it
    console.log("🔍 Checking if vault token account exists...");
    const vaultTokenAccountInfo = await connection.getAccountInfo(vaultTokenAccount);
    
    if (!vaultTokenAccountInfo) {
      console.log("⚙️ Creating vault token account...");
      
      const createVaultTokenIx = createAssociatedTokenAccountInstruction(
        wallet.publicKey, // payer
        vaultTokenAccount, // associated token account
        vaultAuthority, // owner (PDA)
        SNP_TOKEN_MINT // mint
      );
      
      const createVaultTx = new anchor.web3.Transaction().add(createVaultTokenIx);
      const createVaultSig = await wallet.sendTransaction(createVaultTx, connection);
      await connection.confirmTransaction(createVaultSig, 'confirmed');
      
      console.log("✅ Vault token account created:", createVaultSig);
    } else {
      console.log("✅ Vault token account already exists");
    }

    const stakeAmountBN = new anchor.BN(stakeAmount * 10 ** DECIMALS);
    const nftMintOption = nftMint ? { some: nftMint } : null;
    
    console.log("📝 Building transaction...");

    const tx = await program.methods
      .createBattle(stakeAmountBN, nftMintOption)
      .accounts({
        battleState: battleKeypair.publicKey,
        vaultAuthority: vaultAuthority,
        vaultToken: vaultTokenAccount,
        adminToken: adminTokenAccount,
        player1: wallet.publicKey,
        player1Token: playerTokenAccount,
        snpMint: SNP_TOKEN_MINT,
        tokenProgram: TOKEN_PROGRAM_ID,
        associatedTokenProgram: ASSOCIATED_TOKEN_PROGRAM_ID,
        systemProgram: SystemProgram.programId,
        rent: SYSVAR_RENT_PUBKEY,
      })
      .signers([battleKeypair])
      .rpc();

    console.log("✅ Battle created! Transaction:", tx);
    console.log("🔗 View on explorer: https://explorer.solana.com/tx/" + tx + "?cluster=devnet");
    
    return {
      signature: tx,
      battleAddress: battleKeypair.publicKey.toString()
    };
  } catch (error) {
    console.error("❌ Error creating battle:", error);
    console.error("Error details:", error.message);
    if (error.logs) {
      console.error("Program logs:", error.logs);
    }
    throw error;
  }
};

// Join battle on chain
export const joinBattleOnChain = async (
  program,
  provider,
  battleAddress,
  stakeAmount,
  nftMint = null
) => {
  try {
    const wallet = provider.wallet;
    const battlePubkey = new PublicKey(battleAddress);
    
    // Find vault PDA for this battle
    const [vaultAuthority] = await PublicKey.findProgramAddress(
      [Buffer.from("vault"), battlePubkey.toBuffer()],
      PROGRAM_ID
    );

    // Get player token account
    const playerTokenAccount = await getAssociatedTokenAddress(
      SNP_TOKEN_MINT,
      wallet.publicKey
    );

    // Get vault token account
    const vaultTokenAccount = await getAssociatedTokenAddress(
      SNP_TOKEN_MINT,
      vaultAuthority,
      true
    );

    // Get admin token account
    const adminTokenAccount = await getAssociatedTokenAddress(
      SNP_TOKEN_MINT,
      ADMIN_TOKEN_ACCOUNT
    );

    const stakeAmountBN = new anchor.BN(stakeAmount * 10 ** DECIMALS);
    const nftMintOption = nftMint ? { some: nftMint } : null;

    const tx = await program.methods
      .joinBattle(stakeAmountBN, nftMintOption)
      .accounts({
        battleState: battlePubkey,
        vaultAuthority: vaultAuthority,
        vaultToken: vaultTokenAccount,
        adminToken: adminTokenAccount,
        player2: wallet.publicKey,
        player2Token: playerTokenAccount,
        snpMint: SNP_TOKEN_MINT,
        tokenProgram: TOKEN_PROGRAM_ID,
        associatedTokenProgram: ASSOCIATED_TOKEN_PROGRAM_ID,
      })
      .rpc();

    console.log("✅ Joined battle:", tx);
    return tx;
  } catch (error) {
    console.error("❌ Error joining battle:", error);
    throw error;
  }
};

// End battle on chain
export const endBattleOnChain = async (
  program,
  wallet,
  battleAddress,
  winner
) => {
  try {
    const [vaultPDA] = await findVaultPDA();
    
    const tx = await program.methods
      .endBattle(new PublicKey(winner))
      .accounts({
        battle: new PublicKey(battleAddress),
        authority: wallet.publicKey,
        vault: vaultPDA,
        winner: new PublicKey(winner),
        systemProgram: SystemProgram.programId,
      })
      .rpc();

    return tx;
  } catch (error) {
    console.error("Error ending battle:", error);
    throw error;
  }
};

// Purchase store item with SNP tokens
export const purchaseStoreItem = async (
  connection,
  wallet,
  itemPrice
) => {
  try {
    console.log("🛒 Purchasing store item...");
    console.log("Price:", itemPrice, "SNP");
    console.log("Buyer:", wallet.publicKey.toString());
    console.log("Store wallet:", STORE_WALLET.toString());
    
    if (!wallet.publicKey) {
      throw new Error("Wallet not connected");
    }

    // Get buyer's token account
    const buyerTokenAccount = await getAssociatedTokenAddress(
      SNP_TOKEN_MINT,
      wallet.publicKey
    );

    // Get store's token account
    const storeTokenAccount = await getAssociatedTokenAddress(
      SNP_TOKEN_MINT,
      STORE_WALLET
    );

    console.log("💳 Buyer token account:", buyerTokenAccount.toString());
    console.log("💳 Store token account:", storeTokenAccount.toString());

    // Calculate amount with decimals (6 decimals for SNP)
    const amount = itemPrice * (10 ** DECIMALS);
    
    console.log("💰 Transfer amount:", amount, "lamports");

    // Create transfer instruction
    const transferInstruction = createTransferInstruction(
      buyerTokenAccount,
      storeTokenAccount,
      wallet.publicKey,
      amount,
      [],
      TOKEN_PROGRAM_ID
    );

    // Create transaction
    const transaction = new Transaction().add(transferInstruction);
    
    // Get recent blockhash
    const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash();
    transaction.recentBlockhash = blockhash;
    transaction.feePayer = wallet.publicKey;

    console.log("📝 Transaction created, requesting signature...");

    // Sign and send transaction
    const signedTx = await wallet.signTransaction(transaction);
    const signature = await connection.sendRawTransaction(signedTx.serialize());
    
    console.log("📤 Transaction sent:", signature);
    
    // Confirm transaction
    await connection.confirmTransaction({
      signature,
      blockhash,
      lastValidBlockHeight
    });

    console.log("✅ Purchase completed! Transaction:", signature);
    console.log("🔗 View on explorer: https://explorer.solana.com/tx/" + signature + "?cluster=devnet");
    
    return {
      signature,
      success: true
    };
  } catch (error) {
    console.error("❌ Error purchasing item:", error);
    console.error("Error details:", error.message);
    throw error;
  }
};

export default {
  initAnchorProvider,
  fetchAllBattles,
  createBattleOnChain,
  joinBattleOnChain,
  endBattleOnChain,
  findVaultPDA,
  getOrCreateAssociatedTokenAccountIx,
  purchaseStoreItem,
  PROGRAM_ID,
  ADMIN_TOKEN_ACCOUNT,
  SNP_TOKEN_MINT,
  STORE_WALLET,
  DECIMALS,
};