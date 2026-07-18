// server.js
// server.js
const express = require('express');
const { Connection, PublicKey, LAMPORTS_PER_SOL } = require('@solana/web3.js');
const { Metaplex } = require('@metaplex-foundation/js');
const { getAssociatedTokenAddress } = require('@solana/spl-token');
const cors = require('cors');
const path = require('path');
const mongoose = require('mongoose');
require('dotenv').config({ path: path.join(__dirname, '.env') });

// Start Discord and Telegram bots
if (process.env.DISCORD_BOT_TOKEN) {
  try {
    const { startDiscordBot } = require('./src/services/discordBot.js');
    startDiscordBot();
    console.log('🤖 Discord bot started');
  } catch (error) {
    console.log('❌ Discord bot error:', error.message);
  }
}

// Telegram bot temporarily disabled due to connection timeout
// if (process.env.TG_BOT_TOKEN) {
//   try {
//     const { startTelegramBot } = require('./src/services/telegramBot.js');
//     startTelegramBot();
//     console.log('🤖 Telegram bot started');
//   } catch (error) {
//     console.log('❌ Telegram bot error:', error.message);
//   }
// }

// Start Rug Protection Monitor
try {
  const { startRugProtectionMonitor } = require('./src/services/rugProtection.js');
  mongoose.connection.once('open', () => {
    startRugProtectionMonitor();
  });
} catch (error) {
  console.log('❌ Rug protection monitor error:', error.message);
}

// Start Trading Bot (TP/SL Monitor)
try {
  const { startTradingBot } = require('./src/services/tradingBot.js');
  mongoose.connection.once('open', () => {
    startTradingBot();
  });
} catch (error) {
  console.log('❌ Trading bot error:', error.message);
}

// Start Real-time Blockchain Monitor (replaces polling)
try {
  const { startBlockchainMonitor } = require('./src/services/blockchainMonitor.js');
  mongoose.connection.once('open', () => {
    startBlockchainMonitor();
  });
} catch (error) {
  console.log('❌ Blockchain monitor error:', error.message);
}

// Fallback: Token Scanner (polling if real-time fails)
try {
  const { startTokenScanner } = require('./src/services/tokenScanner.js');
  mongoose.connection.once('open', () => {
    // startTokenScanner(); // Disabled in favor of real-time monitoring
  });
} catch (error) {
  console.log('❌ Token scanner error:', error.message);
}

const app = express();
app.use(cors());
app.use(express.json());

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ 
    success: true, 
    message: 'AI NFT Marketplace Backend is running',
    timestamp: new Date().toISOString(),
    mongodb: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
    deployedPrograms: {
      nftMarketplace: process.env.NFT_MARKETPLACE_PROGRAM_ID,
      snpArena: process.env.SNP_ARENA_PROGRAM_ID
    }
  });
});

// Program validation endpoint
app.post('/api/validate-program', (req, res) => {
  const { programId, programType } = req.body;
  
  let isValid = false;
  let expectedId = null;
  
  switch (programType) {
    case 'marketplace':
      expectedId = process.env.NFT_MARKETPLACE_PROGRAM_ID;
      isValid = programId === expectedId;
      break;
    case 'arena':
      expectedId = process.env.SNP_ARENA_PROGRAM_ID;
      isValid = programId === expectedId;
      break;
    default:
      return res.status(400).json({ success: false, error: 'Unknown program type' });
  }
  
  res.json({
    success: true,
    valid: isValid,
    programId,
    programType,
    expectedId,
    message: isValid ? 'Program ID is valid' : 'Program ID mismatch'
  });
});

// MongoDB connection
const mongoUrl = process.env.MONGODB_URI || 'mongodb://localhost:27017/nft-marketplace';
mongoose.connect(mongoUrl, {
  useNewUrlParser: true,
  useUnifiedTopology: true
}).then(() => {
  console.log('✅ MongoDB connected successfully');
}).catch((error) => {
  console.error('❌ MongoDB connection error:', error.message);
  console.log('⚠️  Server will continue without MongoDB - some features may not work');
});

// Prevent mongoose from crashing the server on connection errors
mongoose.connection.on('error', (err) => {
  console.error('❌ MongoDB error:', err.message);
});

// ✅ Use correct env variable
console.log("RPC:", process.env.SOLANA_RPC);
const rpcUrl = process.env.SOLANA_RPC || 'https://api.devnet.solana.com';
console.log("Using RPC URL:", rpcUrl);

// Only create connection if we have a valid URL
let connection, metaplex;
try {
  connection = new Connection(rpcUrl, 'confirmed');
  metaplex = Metaplex.make(connection);
  console.log("Solana connection established");
} catch (error) {
  console.error("❌ Failed to establish Solana connection:", error.message);
}

// ------------------- ROUTES -------------------

// ✅ Get all NFTs owned by ADMIN_WALLET
app.get('/api/nfts', async (req, res) => {
  try {
    if (!metaplex || !connection) {
      return res.status(500).json({ error: "Solana connection not available" });
    }
    
    const nfts = await metaplex.nfts().findAllByOwner({
      owner: new PublicKey(process.env.ADMIN_WALLET),
    });
    res.json(nfts);
  } catch (err) {
    console.error("Error fetching NFTs:", err.message);
    res.status(500).json({ error: "Failed to fetch NFTs" });
  }
});

// ✅ Mint endpoint (simulated discount logic)
app.post('/api/mint', async (req, res) => {
  try {
    const { uri, supply, creator, tokenIncentive } = req.body;

    const tokenAccount = await getAssociatedTokenAddress(
      new PublicKey(process.env.TOKEN_MINT),
      new PublicKey(creator)
    );

    const accountInfo = await connection.getTokenAccountBalance(tokenAccount);
    const discount = accountInfo.value.amount > 0 && tokenIncentive ? 0.005 : 0; // 0.5% discount

    // ⚠ Real minting would be handled by smart contract
    res.json({
      message: `Minted with ${discount ? '0.5%' : 'no'} discount`,
      uri,
      supply,
      discount,
    });
  } catch (err) {
    console.error("Error in /api/mint:", err.message);
    res.status(500).json({ error: "Mint failed" });
  }
});

// ✅ Buy endpoint (simulated referral + discount logic)
app.post('/api/buy', async (req, res) => {
  try {
    const { listingId, price, buyer } = req.body;

    const tokenAccount = await getAssociatedTokenAddress(
      new PublicKey(process.env.TOKEN_MINT),
      new PublicKey(buyer)
    );

    const accountInfo = await connection.getTokenAccountBalance(tokenAccount);
    const discount = accountInfo.value.amount > 0 ? price * 0.005 : 0;
    const referralBonus = 0.01 * LAMPORTS_PER_SOL; // 0.01 SOL

    // ⚠ Actual burn/transfer handled by smart contract
    res.json({
      message: 'Purchase processed',
      listingId,
      buyer,
      discount,
      referralBonus,
    });
  } catch (err) {
    console.error("Error in /api/buy:", err.message);
    res.status(500).json({ error: "Buy failed" });
  }
});

// ------------------- ROUTE IMPORTS -------------------
const collectionRoutes = require('./routes/collection');
const aiGenerationRoutes = require('./routes/aiGeneration');
const leaderboardRoutes = require('./routes/leaderboard');
const playersRoutes = require('./routes/players');
const botRoutes = require('./routes/botRoutes');
const walletRoutes = require('./routes/walletRoutes');
const tradingBotApiRoutes = require('./routes/tradingBotApi');

// ------------------- ROUTE MIDDLEWARE -------------------
app.use('/api/collections', collectionRoutes);
app.use('/api', aiGenerationRoutes);
app.use('/api/leaderboard', leaderboardRoutes);
app.use('/api/players', playersRoutes);
app.use('/api/user', botRoutes);
app.use('/api', walletRoutes);
app.use('/api/trading-bot', tradingBotApiRoutes);

// ------------------- SERVER -------------------
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Backend running on port ${PORT}`));