const { getPumpFunNewTokens, getTokenData, getTokenAgeHours } = require('./priceFeeds');
const BotConfig = require('../../models/BotConfig');
const { buyToken } = require('./jupiterSwap');
const Wallet = require('../../models/Wallet');
const mongoose = require('mongoose');

// Define Trade schema
const tradeSchema = new mongoose.Schema({
  walletAddress: { type: String, required: true },
  mint: { type: String, required: true },
  amount: Number,
  type: { type: String, enum: ['buy', 'sell'], required: true },
  status: { type: String, enum: ['pending', 'completed', 'failed'], default: 'pending' },
  userId: String,
  entryPrice: Number,
  exitPrice: Number,
  exitReason: String,
  completedAt: Date,
  tokenAmount: Number,
  signature: String,
  createdAt: { type: Date, default: Date.now },
});

const Trade = mongoose.models.Trade || mongoose.model("Trade", tradeSchema);

// Track recently scanned tokens to avoid duplicates
const scannedTokens = new Set();
const SCAN_INTERVAL = 30000; // 30 seconds
const RECENT_TOKEN_MEMORY = 3600000; // 1 hour

/**
 * Start token scanner
 */
async function startTokenScanner() {
  console.log('🔍 Token Scanner started');

  setInterval(async () => {
    try {
      // Get all users with auto-trade enabled
      const configs = await BotConfig.find({ autoTrade: true });

      if (configs.length === 0) {
        return;
      }

      // Get new tokens from Pump.fun
      const newTokens = await getPumpFunNewTokens(50);

      for (const token of newTokens) {
        // Skip if already scanned recently
        if (scannedTokens.has(token.mint)) {
          continue;
        }

        // Add to scanned set
        scannedTokens.add(token.mint);
        setTimeout(() => scannedTokens.delete(token.mint), RECENT_TOKEN_MEMORY);

        // Get full token data
        const tokenData = await getTokenData(token.mint);

        if (!tokenData || !tokenData.dexScreener) {
          continue;
        }

        // Check each user's filters
        for (const config of configs) {
          try {
            if (await shouldBuyToken(tokenData, config)) {
              await executeBuy(tokenData, config);
            }
          } catch (error) {
            console.error(`Error processing token for user ${config.userId}:`, error.message);
          }
        }

        // Small delay to avoid rate limits
        await new Promise(resolve => setTimeout(resolve, 500));
      }
    } catch (error) {
      console.error('Token scanner error:', error.message);
    }
  }, SCAN_INTERVAL);
}

/**
 * Check if token matches user's buy criteria
 */
async function shouldBuyToken(tokenData, config) {
  try {
    const { dexScreener, pumpFun } = tokenData;

    // Check safety score first
    if (config.minSafetyScore && config.minSafetyScore > 0) {
      const { isTokenSafe } = require('./rugDetection');
      const safety = await isTokenSafe(tokenData.mint, config.minSafetyScore);
      
      if (!safety.isSafe) {
        console.log(`⚠️ Token ${tokenData.mint} failed safety check: ${safety.reason}`);
        return false;
      }
    }

    // Check market cap filter
    if (dexScreener.marketCap < config.minMarketCap || dexScreener.marketCap > config.maxMarketCap) {
      return false;
    }

    // Check token age filter
    const tokenAge = getTokenAgeHours(pumpFun?.createdAt || dexScreener.createdAt);
    if (tokenAge !== null && (tokenAge < config.minTokenAge || tokenAge > config.maxTokenAge)) {
      return false;
    }

    // Check liquidity (minimum $1000)
    if (dexScreener.liquidity < 1000) {
      return false;
    }

    // Check if already have active position
    const existingTrade = await Trade.findOne({
      walletAddress: config.walletAddress,
      mint: tokenData.mint,
      status: 'pending'
    });

    if (existingTrade) {
      return false;
    }

    console.log(`✅ Token ${tokenData.mint} matches filters for user ${config.userId}`);
    return true;
  } catch (error) {
    console.error('Filter check error:', error.message);
    return false;
  }
}

/**
 * Execute buy order
 */
async function executeBuy(tokenData, config) {
  try {
    // Get user's wallet
    const wallet = await Wallet.findOne({
      userId: config.userId,
      isMainRpc: true
    });

    if (!wallet) {
      console.error(`No wallet found for user ${config.userId}`);
      return;
    }

    // Get wallet balance
    const { Connection, PublicKey, LAMPORTS_PER_SOL } = require('@solana/web3.js');
    const connection = new Connection(wallet.rpcUrl);
    const balance = await connection.getBalance(new PublicKey(wallet.publicKey));
    const solBalance = balance / LAMPORTS_PER_SOL;

    // Calculate buy amount based on trade size percentage
    const buyAmount = (solBalance * config.tradeSize) / 100;

    if (buyAmount < 0.01) {
      console.log(`Insufficient balance for user ${config.userId}: ${solBalance} SOL`);
      return;
    }

    console.log(`🚀 Executing buy: ${buyAmount} SOL of ${tokenData.mint}`);

    // Decrypt private key
    const privateKey = wallet.getPrivateKey();

    // Execute buy
    const result = await buyToken(
      privateKey,
      tokenData.mint,
      buyAmount,
      config.slippage,
      config.priorityFee
    );

    if (!result.success) {
      console.error(`Buy failed for ${tokenData.mint}:`, result.error);
      return;
    }

    // Create trade record
    const trade = new Trade({
      walletAddress: wallet.publicKey,
      mint: tokenData.mint,
      amount: buyAmount,
      type: 'buy',
      status: 'pending',
      userId: config.userId,
      entryPrice: tokenData.dexScreener.priceNative,
      tokenAmount: result.outputAmount,
      signature: result.signature,
      createdAt: new Date()
    });

    await trade.save();

    console.log(`✅ Buy executed: ${result.signature}`);

    // Send notification
    await notifyTrade(config.userId, 'buy', tokenData, buyAmount, result.signature);

  } catch (error) {
    console.error('Execute buy error:', error.message);
  }
}

/**
 * Send trade notification to Discord
 */
async function notifyTrade(userId, type, tokenData, amount, signature) {
  try {
    const { getDiscordBot } = require('./discordBot');
    const bot = getDiscordBot();

    if (!bot) return;

    const user = await bot.users.fetch(userId);
    if (!user) return;

    const emoji = type === 'buy' ? '🟢' : '🔴';
    const action = type === 'buy' ? 'BOUGHT' : 'SOLD';

    await user.send(
      `${emoji} **${action}**\n\n` +
      `Token: \`${tokenData.mint.slice(0, 12)}...\`\n` +
      `Amount: **${amount} SOL**\n` +
      `Market Cap: **$${tokenData.dexScreener.marketCap.toLocaleString()}**\n` +
      `TX: https://solscan.io/tx/${signature}`
    );
  } catch (error) {
    console.error('Notification error:', error.message);
  }
}

module.exports = { startTokenScanner };
