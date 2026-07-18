// utils/mintNft.js
import {
  PublicKey, 
  Keypair, 
  Transaction,
  SystemProgram,
  SYSVAR_RENT_PUBKEY
} from "@solana/web3.js";
import {
  createInitializeMintInstruction,
  createAssociatedTokenAccountInstruction,
  createMintToInstruction,
  getAssociatedTokenAddress,
  MINT_SIZE,
  TOKEN_PROGRAM_ID,
  ASSOCIATED_TOKEN_PROGRAM_ID
} from "@solana/spl-token";
import { PROGRAM_IDS, SOLANA_CONFIG } from './programIds';

export async function mintNftOnSolana(
  connection,
  walletPublicKey,
  sendTransaction,
  file,
  formData, // contains name, description, externalUrl, collection, price
  traits
) {
  try {
    const { name, description, externalUrl, collection, price } = formData;

    // Check wallet balance first
    const balance = await connection.getBalance(walletPublicKey);
    const balanceInSol = balance / 1e9; // Convert lamports to SOL
    
    console.log('💰 Wallet balance:', balanceInSol, 'SOL');
    
    // Require at least 0.01 SOL for minting (covers rent + fees)
    const requiredBalance = 0.01;
    if (balanceInSol < requiredBalance) {
      throw new Error(`Insufficient balance. You need at least ${requiredBalance} SOL to mint an NFT. Current balance: ${balanceInSol.toFixed(4)} SOL`);
    }

    // Upload file to local backend first
    const formDataUpload = new FormData();
    formDataUpload.append('file', file);
    
    console.log('📤 Uploading file...');
    const uploadResponse = await fetch('/api/upload', {
      method: 'POST',
      body: formDataUpload,
    });
    
    if (!uploadResponse.ok) {
      throw new Error('Failed to upload file');
    }
    
    const { url: imageUrl } = await uploadResponse.json();
    console.log('✅ File uploaded:', imageUrl);
    
    // Build metadata with traits + price
    const metadata = {
      name,
      symbol: "SNIPES",
      description,
      external_url: externalUrl,
      collection: collection ? { name: collection, family: "SNIPES" } : null,
      attributes: traits || [],
      properties: {
        files: [{ uri: imageUrl, type: file.type }],
        category: "image",
      },
      image: imageUrl,
      price, // ✅ store mint price here
    };

    // Upload metadata to local backend
    console.log('📤 Uploading metadata...');
    const metadataResponse = await fetch('/api/upload-metadata', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(metadata),
    });
    
    if (!metadataResponse.ok) {
      throw new Error('Failed to upload metadata');
    }
    
    const { uri } = await metadataResponse.json();
    console.log('✅ Metadata uploaded:', uri);

    // Create mint account
    const mintKeypair = Keypair.generate();
    console.log('🏭 Creating mint account:', mintKeypair.publicKey.toBase58());
    
    // Get minimum balance for rent exemption
    const mintRent = await connection.getMinimumBalanceForRentExemption(MINT_SIZE);
    
    // Get associated token account address
    const associatedTokenAccount = await getAssociatedTokenAddress(
      mintKeypair.publicKey,
      walletPublicKey
    );

    // Build transaction
    const transaction = new Transaction();
    
    // Create mint account
    transaction.add(
      SystemProgram.createAccount({
        fromPubkey: walletPublicKey,
        newAccountPubkey: mintKeypair.publicKey,
        lamports: mintRent,
        space: MINT_SIZE,
        programId: TOKEN_PROGRAM_ID,
      })
    );
    
    // Initialize mint
    transaction.add(
      createInitializeMintInstruction(
        mintKeypair.publicKey,
        0, // decimals
        walletPublicKey, // mint authority
        walletPublicKey, // freeze authority
      )
    );
    
    // Create associated token account
    transaction.add(
      createAssociatedTokenAccountInstruction(
        walletPublicKey, // payer
        associatedTokenAccount, // associated token account
        walletPublicKey, // owner
        mintKeypair.publicKey, // mint
      )
    );
    
    // Mint 1 token to associated account
    transaction.add(
      createMintToInstruction(
        mintKeypair.publicKey,
        associatedTokenAccount,
        walletPublicKey,
        1, // amount (1 NFT)
      )
    );

    // Set recent blockhash
    const { blockhash } = await connection.getLatestBlockhash();
    transaction.recentBlockhash = blockhash;
    transaction.feePayer = walletPublicKey;
    
    // Sign with mint keypair
    transaction.partialSign(mintKeypair);
    
    console.log('📝 Sending transaction...');
    
    // Send transaction
    const txid = await sendTransaction(transaction, connection, {
      skipPreflight: false,
      preflightCommitment: 'confirmed',
    });
    
    console.log('✅ NFT minted successfully!');
    console.log('🆔 Transaction ID:', txid);
    console.log('🏭 Mint Address:', mintKeypair.publicKey.toBase58());
    console.log('📄 Metadata URI:', uri);

    return mintKeypair.publicKey.toBase58();
  } catch (err) {
    console.error("Minting failed:", err);
    throw err;
  }
}