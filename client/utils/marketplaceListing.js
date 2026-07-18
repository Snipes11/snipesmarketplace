// client/utils/marketplaceListing.js
import { PublicKey, SystemProgram, LAMPORTS_PER_SOL, Transaction } from '@solana/web3.js';
import { TOKEN_PROGRAM_ID, getAssociatedTokenAddress } from '@solana/spl-token';
import { getNftMarketplaceProgram, getConnection } from './programManager';
import BN from 'bn.js';

/**
 * List an NFT on the deployed marketplace contract
 */
export async function listNftOnMarketplace(nftMintAddress, priceInSol, wallet) {
  try {
    console.log('🏪 Listing NFT on deployed marketplace...');
    console.log('NFT Mint:', nftMintAddress);
    console.log('Price:', priceInSol, 'SOL');

    // Get the deployed marketplace program
    const program = getNftMarketplaceProgram();
    const connection = getConnection();

    // Convert price to lamports
    const priceInLamports = new BN(priceInSol * LAMPORTS_PER_SOL);

    // Generate listing account (new keypair for each listing)
    const listingAccount = PublicKey.generateSync();

    // Find marketplace authority PDA
    const [marketplaceAuthority] = await PublicKey.findProgramAddress(
      [Buffer.from('marketplace')],
      program.programId
    );

    // Get associated token accounts
    const sellerTokenAccount = await getAssociatedTokenAddress(
      new PublicKey(nftMintAddress),
      wallet.publicKey
    );

    const marketplaceTokenAccount = await getAssociatedTokenAddress(
      new PublicKey(nftMintAddress),
      marketplaceAuthority,
      true // Allow PDA owner
    );

    console.log('Seller Token Account:', sellerTokenAccount.toString());
    console.log('Marketplace Token Account:', marketplaceTokenAccount.toString());
    console.log('Marketplace Authority:', marketplaceAuthority.toString());

    // Create listing instruction
    const listingInstruction = await program.methods
      .listNft(priceInLamports)
      .accounts({
        seller: wallet.publicKey,
        nftMint: new PublicKey(nftMintAddress),
        sellerTokenAccount: sellerTokenAccount,
        marketplaceTokenAccount: marketplaceTokenAccount,
        listingAccount: listingAccount,
        marketplaceAuthority: marketplaceAuthority,
        tokenProgram: TOKEN_PROGRAM_ID,
        systemProgram: SystemProgram.programId,
      })
      .instruction();

    // Create transaction
    const { blockhash } = await connection.getLatestBlockhash();
    const transaction = new Transaction({
      recentBlockhash: blockhash,
      feePayer: wallet.publicKey,
    });

    transaction.add(listingInstruction);

    // Sign and send transaction
    const signedTx = await wallet.signTransaction(transaction);
    const txSignature = await connection.sendRawTransaction(signedTx.serialize());
    
    // Confirm transaction
    await connection.confirmTransaction(txSignature, 'confirmed');

    console.log('✅ NFT listed successfully!');
    console.log('Transaction:', txSignature);
    console.log('Listing Account:', listingAccount.toString());

    return {
      success: true,
      signature: txSignature,
      listingAccount: listingAccount.toString(),
      marketplaceTokenAccount: marketplaceTokenAccount.toString()
    };

  } catch (error) {
    console.error('❌ Error listing NFT on marketplace:', error);
    
    // Return error details for debugging
    return {
      success: false,
      error: error.message,
      details: {
        programId: program?.programId?.toString(),
        nftMint: nftMintAddress,
        price: priceInSol
      }
    };
  }
}

/**
 * Get all listings from the marketplace
 */
export async function getMarketplaceListings() {
  try {
    const program = getNftMarketplaceProgram();
    
    // Fetch all listing accounts
    const listings = await program.account.listing.all();
    
    return listings.map(listing => ({
      publicKey: listing.publicKey.toString(),
      ...listing.account,
      price: listing.account.price.toString(),
      seller: listing.account.seller.toString(),
      nftMint: listing.account.nftMint.toString(),
    }));

  } catch (error) {
    console.error('Error fetching marketplace listings:', error);
    return [];
  }
}

/**
 * Purchase an NFT from the marketplace
 */
export async function purchaseNftFromMarketplace(listingAccount, wallet) {
  try {
    console.log('🛒 Purchasing NFT from marketplace...');

    const program = getNftMarketplaceProgram();
    const connection = getConnection();

    // Get listing data
    const listing = await program.account.listing.fetch(new PublicKey(listingAccount));
    
    // Find marketplace authority PDA
    const [marketplaceAuthority] = await PublicKey.findProgramAddress(
      [Buffer.from('marketplace')],
      program.programId
    );

    // Get token accounts
    const buyerTokenAccount = await getAssociatedTokenAddress(
      listing.nftMint,
      wallet.publicKey
    );

    const marketplaceTokenAccount = await getAssociatedTokenAddress(
      listing.nftMint,
      marketplaceAuthority,
      true
    );

    // Create purchase instruction
    const purchaseInstruction = await program.methods
      .purchaseNft()
      .accounts({
        buyer: wallet.publicKey,
        seller: listing.seller,
        nftMint: listing.nftMint,
        buyerTokenAccount: buyerTokenAccount,
        marketplaceTokenAccount: marketplaceTokenAccount,
        listingAccount: new PublicKey(listingAccount),
        marketplaceAuthority: marketplaceAuthority,
        tokenProgram: TOKEN_PROGRAM_ID,
        systemProgram: SystemProgram.programId,
      })
      .instruction();

    // Create and send transaction
    const { blockhash } = await connection.getLatestBlockhash();
    const transaction = new Transaction({
      recentBlockhash: blockhash,
      feePayer: wallet.publicKey,
    });

    transaction.add(purchaseInstruction);

    const signedTx = await wallet.signTransaction(transaction);
    const txSignature = await connection.sendRawTransaction(signedTx.serialize());
    
    await connection.confirmTransaction(txSignature, 'confirmed');

    console.log('✅ NFT purchased successfully!');
    
    return {
      success: true,
      signature: txSignature,
      nftMint: listing.nftMint.toString()
    };

  } catch (error) {
    console.error('❌ Error purchasing NFT:', error);
    return {
      success: false,
      error: error.message
    };
  }
}