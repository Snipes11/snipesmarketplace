/**
 * Initialize Marketplace Account
 * Run this script once before using the marketplace program
 */

const anchor = require('@coral-xyz/anchor');
const { Connection, Keypair, PublicKey } = require('@solana/web3.js');
const fs = require('fs');

// Configuration
const PROGRAM_ID = new PublicKey('bnKEnMnBa5SYqCJWFVZcfv3MxWf6LkdpRHogvUHh5Ge');
const ADMIN_WALLET = new PublicKey('FQR4mZbcqUeZKqHmvj5wsHhCQNeFuKomjh4vtSmJGvdH');
const SNP_TOKEN_MINT = new PublicKey('5V2jMjAjqFSfRfrTr1e56GKcZNsMs3Pf8FzG5k2eaM88');

// Fee structure
const SELLER_FEE = 150; // 1.5% (basis points)
const CREATOR_ROYALTY = 500; // 5% (basis points)
const TOKEN_DISCOUNT = 1000; // 10% discount for SNP holders (basis points)

async function initializeMarketplace() {
  try {
    console.log('🚀 Initializing Marketplace...\n');

    // Load wallet keypair from Solana CLI default location
    const os = require('os');
    const path = require('path');
    const walletPath = path.join(os.homedir(), '.config', 'solana', 'id.json');
    
    if (!fs.existsSync(walletPath)) {
      console.error('❌ Keypair not found at:', walletPath);
      console.log('Please make sure your Solana CLI wallet is configured');
      process.exit(1);
    }

    const keypairData = JSON.parse(fs.readFileSync(walletPath, 'utf-8'));
    const wallet = Keypair.fromSecretKey(new Uint8Array(keypairData));
    console.log('💼 Fee payer wallet:', wallet.publicKey.toString());

    // Connect to devnet
    const connection = new Connection('https://api.devnet.solana.com', 'confirmed');
    
    // Check balance
    const balance = await connection.getBalance(wallet.publicKey);
    console.log('💰 Balance:', (balance / 1e9).toFixed(4), 'SOL\n');

    if (balance < 0.01 * 1e9) {
      console.log('⚠️  Low balance! You need at least 0.01 SOL');
      console.log('Get devnet SOL: solana airdrop 1 ' + wallet.publicKey.toString());
      process.exit(1);
    }

    // Derive marketplace PDA
    const [marketplacePda, bump] = await PublicKey.findProgramAddress(
      [Buffer.from('marketplace')],
      PROGRAM_ID
    );

    console.log('📍 Marketplace PDA:', marketplacePda.toString());
    console.log('📍 PDA Bump:', bump, '\n');

    // Check if marketplace already exists
    const marketplaceAccount = await connection.getAccountInfo(marketplacePda);
    if (marketplaceAccount) {
      console.log('✅ Marketplace already initialized!');
      console.log('Account data size:', marketplaceAccount.data.length, 'bytes');
      return;
    }

    console.log('📝 Creating marketplace instruction...');

    // Create instruction data with correct discriminator from IDL
    const discriminator = Buffer.from([47, 81, 64, 0, 96, 56, 105, 7]);
    
    // Instruction data: discriminator + seller_fee (u16) + creator_royalty (u16) + token_discount (u16)
    const instructionData = Buffer.concat([
      discriminator,
      Buffer.from(new Uint16Array([SELLER_FEE]).buffer),
      Buffer.from(new Uint16Array([CREATOR_ROYALTY]).buffer),
      Buffer.from(new Uint16Array([TOKEN_DISCOUNT]).buffer),
    ]);

    // Account keys - marketplace PDA should NOT be signer (it's a PDA)
    const keys = [
      { pubkey: marketplacePda, isSigner: false, isWritable: true },
      { pubkey: wallet.publicKey, isSigner: true, isWritable: true },
      { pubkey: anchor.web3.SystemProgram.programId, isSigner: false, isWritable: false },
    ];

    const instruction = new anchor.web3.TransactionInstruction({
      keys,
      programId: PROGRAM_ID,
      data: instructionData,
    });

    // Create and send transaction
    const transaction = new anchor.web3.Transaction().add(instruction);
    transaction.feePayer = wallet.publicKey;
    transaction.recentBlockhash = (await connection.getLatestBlockhash()).blockhash;

    console.log('📤 Sending transaction...');
    const signature = await anchor.web3.sendAndConfirmTransaction(
      connection,
      transaction,
      [wallet],
      { commitment: 'confirmed' }
    );

    console.log('\n✅ Marketplace initialized successfully!');
    console.log('🔗 Transaction:', `https://explorer.solana.com/tx/${signature}?cluster=devnet`);
    console.log('📜 Marketplace:', `https://explorer.solana.com/address/${marketplacePda.toString()}?cluster=devnet`);
    console.log('\nConfiguration:');
    console.log('  - Admin:', ADMIN_WALLET.toString());
    console.log('  - Seller Fee:', (SELLER_FEE / 100).toFixed(2) + '%');
    console.log('  - Creator Royalty:', (CREATOR_ROYALTY / 100).toFixed(2) + '%');
    console.log('  - SNP Holder Discount:', (TOKEN_DISCOUNT / 100).toFixed(2) + '%');
    console.log('  - SNP Token Mint:', SNP_TOKEN_MINT.toString());

  } catch (error) {
    console.error('\n❌ Error:', error.message);
    if (error.logs) {
      console.error('Program logs:', error.logs);
    }
    process.exit(1);
  }
}

// Run if called directly
if (require.main === module) {
  initializeMarketplace();
}

module.exports = { initializeMarketplace };
