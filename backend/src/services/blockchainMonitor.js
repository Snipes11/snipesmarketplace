const { Connection, PublicKey } = require('@solana/web3.js');
const { getTokenData } = require('./priceFeeds');
const BotConfig = require('../../models/BotConfig');
const { buyToken } = require('./jupiterSwap');
const Wallet = require('../../models/Wallet');
const mongoose = require('mongoose');

// Raydium AMM Program ID
const RAYDIUM_AMM_PROGRAM = new PublicKey('675kPX9MHTjS2zt1qfr1NYHuzeLXfQM9H24wFSUt1Mp8');
// Pump.fun Program ID
const PUMPFUN_PROGRAM = new PublicKey('6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P');

// Trade schema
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

let connection;
let subscriptionId = null;
const processedSignatures = new Set();
const SIGNATURE_MEMORY = 3600000; // 1 hour

/**
 * Start real-time blockchain monitoring
 */
async function startBlockchainMonitor() {
  console.log('⚡ Real-time Blockchain Monitor started');

  // Use mainnet RPC with WebSocket support
  const rpcUrl = process.env.SOLANA_RPC_URL || 'https://api.mainnet-beta.solana.com';
  connection = new Connection(rpcUrl, {
    commitment: 'confirmed',
    wsEndpoint: rpcUrl.replace('https://', 'wss://').replace('http://', 'ws://')
  });

  // Monitor Raydium pool creations
  monitorRaydiumPools();

  // Monitor Pump.fun token launches
  monitorPumpFunLaunches();

  console.log('🎯 Monitoring Raydium and Pump.fun for new tokens');
}

/**
 * Monitor Raydium pool creation events
 */
function monitorRaydiumPools() {
  try {
    connection.onLogs(
      RAYDIUM_AMM_PROGRAM,
      async (logs, context) => {
        try {
          const signature = logs.signature;

          // Skip if already processed
          if (processedSignatures.has(signature)) {
            return;
          }

          processedSignatures.add(signature);
          setTimeout(() => processedSignatures.delete(signature), SIGNATURE_MEMORY);

          // Check if this is a pool initialization
          const logMessages = logs.logs;
          const isPoolInit = logMessages.some(log => 
            log.includes('initialize') || log.includes('InitializeInstruction')
          );

          if (!isPoolInit) {
            return;
          }

          console.log('🆕 New Raydium pool detected:', signature);

          // Parse transaction to extract token mint
          const tx = await connection.getParsedTransaction(signature, {
            maxSupportedTransactionVersion: 0
          });

          if (!tx || !tx.meta) {
            return;
          }

          // Extract token mints from transaction
          const tokenMints = extractTokenMints(tx);

          for (const mint of tokenMints) {
            await processNewToken(mint, 'raydium', signature);
          }
        } catch (error) {
          console.error('Error processing Raydium log:', error.message);
        }
      },
      'confirmed'
    );

    console.log('✅ Raydium pool monitor active');
  } catch (error) {
    console.error('Error starting Raydium monitor:', error.message);
  }
}

/**
 * Monitor Pump.fun token launches
 */
function monitorPumpFunLaunches() {
  try {
    connection.onLogs(
      PUMPFUN_PROGRAM,
      async (logs, context) => {
        try {
          const signature = logs.signature;

          // Skip if already processed
          if (processedSignatures.has(signature)) {
            return;
          }

          processedSignatures.add(signature);
          setTimeout(() => processedSignatures.delete(signature), SIGNATURE_MEMORY);

          const logMessages = logs.logs;
          const isTokenCreate = logMessages.some(log => 
            log.includes('create') || log.includes('CreateInstruction')
          );

          if (!isTokenCreate) {
            return;
          }

          console.log('🚀 New Pump.fun token detected:', signature);

          // Parse transaction
          const tx = await connection.getParsedTransaction(signature, {
            maxSupportedTransactionVersion: 0
          });

          if (!tx || !tx.meta) {
            return;
          }

          const tokenMints = extractTokenMints(tx);

          for (const mint of tokenMints) {
            await processNewToken(mint, 'pumpfun', signature);
          }
        } catch (error) {
          console.error('Error processing Pump.fun log:', error.message);
        }
      },
      'confirmed'
    );

    console.log('✅ Pump.fun launch monitor active');
  } catch (error) {
    console.error('Error starting Pump.fun monitor:', error.message);
  }
}

/**
 * Extract token mints from parsed transaction
 */
function extractTokenMints(transaction) {
  const mints = new Set();

  try {
    if (!transaction.meta || !transaction.meta.postTokenBalances) {
      return Array.from(mints);
    }

    // Get token mints from post balances
    for (const balance of transaction.meta.postTokenBalances) {
      if (balance.mint) {
        mints.add(balance.mint);
      }
    }

    // Also check account keys
    if (transaction.transaction && transaction.transaction.message) {
      const message = transaction.transaction.message;
      if (message.accountKeys) {
        for (const key of message.accountKeys) {
          const pubkey = typeof key === 'string' ? key : key.pubkey.toString();
          // Skip common program IDs
          if (!pubkey.startsWith('11111') && 
              !pubkey.startsWith('Token') && 
              pubkey.length === 44) {
            mints.add(pubkey);
          }
        }
      }
    }
  } catch (error) {
    console.error('Error extracting mints:', error.message);
  }

  return Array.from(mints);
}

/**
 * Process newly detected token
 */
async function processNewToken(mint, source, signature) {
  try {
    console.log(`📊 Processing new ${source} token: ${mint}`);

    // Small delay to let liquidity settle
    await new Promise(resolve => setTimeout(resolve, 2000));

    // Get token data
    const tokenData = await getTokenData(mint);

    if (!tokenData || !tokenData.dexScreener) {
      console.log(`⚠️ No data available for ${mint}`);
      return;
    }

    // Get all users with auto-trade enabled
    const configs = await BotConfig.find({ autoTrade: true });

    if (configs.length === 0) {
      return;
    }

    // Check filters for each user in parallel
    await Promise.allSettled(
      configs.map(async (config) => {
        try {
          if (await shouldBuyToken(tokenData, config)) {
            await executeBuy(tokenData, config, signature);
          }
        } catch (error) {
          console.error(`Error processing for user ${config.userId}:`, error.message);
        }
      })
    );
  } catch (error) {
    console.error('Error processing new token:', error.message);
  }
}

/**
 * Check if token matches buy criteria
 */
async function shouldBuyToken(tokenData, config) {
  try {
    const { dexScreener } = tokenData;

    // Market cap filter
    if (dexScreener.marketCap < config.minMarketCap || dexScreener.marketCap > config.maxMarketCap) {
      return false;
    }

    // Liquidity check (minimum $1000)
    if (dexScreener.liquidity < 1000) {
      return false;
    }

    // Volume/Liquidity health check
    const { checkVolumeHealth } = require('./priceFeeds');
    const volumeHealth = await checkVolumeHealth(tokenData.mint);
    
    if (!volumeHealth.healthy) {
      console.log(`⚠️ Low volume/liquidity ratio: ${volumeHealth.ratio.toFixed(2)}`);
      return false;
    }

    console.log(`✅ Volume health: ${volumeHealth.assessment} (${volumeHealth.ratio.toFixed(2)}x)`);

    return true;
  } catch (error) {
    return false;
  }
}

/**
 * Execute buy order
 */
async function executeBuy(tokenData, config, launchSignature) {
  try {
    // Risk management checks
    const { canTrade, isTokenAllowed, recordTrade, shouldPauseTrading } = require('./riskManagement');
    
    // Check if trading should be paused
    const pauseCheck = await shouldPauseTrading(config.userId);
    if (pauseCheck.shouldPause) {
      console.log(`⏸️ Trading paused for ${config.userId}: ${pauseCheck.reason}`);
      return;
    }

    // Check if token is allowed
    const tokenCheck = await isTokenAllowed(tokenData.mint, config);
    if (!tokenCheck.allowed) {
      console.log(`🚫 Token blocked: ${tokenCheck.reason}`);
      return;
    }

    // Check if user can trade
    const tradeCheck = await canTrade(config.userId, config);
    if (!tradeCheck.canTrade) {
      console.log(`⛔ Cannot trade: ${tradeCheck.reasons.join(', ')}`);
      return;
    }

    const wallet = await Wallet.findOne({ publicKey: config.walletAddress });

    if (!wallet) {
      console.log('No wallet found for config');
      return;
    }

    // Calculate SOL amount based on trade size percentage
    const solAmount = (wallet.balance * config.tradeSize) / 100;

    if (solAmount < 0.01) {
      console.log('Insufficient balance for trade');
      return;
    }

    console.log(`💰 Executing buy: ${solAmount} SOL for ${tokenData.dexScreener.symbol}`);

    // Get private key
    const privateKey = wallet.getPrivateKey();

    // Record trade attempt
    recordTrade(config.userId);

    // Execute buy
    const result = await buyToken(privateKey, tokenData.mint, solAmount, config.slippage || 1);

    if (result.success) {
      // Create trade record
      const trade = new Trade({
        walletAddress: wallet.publicKey,
        mint: tokenData.mint,
        amount: solAmount,
        type: 'buy',
        status: 'pending',
        userId: config.userId,
        entryPrice: tokenData.dexScreener.priceNative,
        tokenAmount: result.tokensReceived,
        signature: result.signature,
        createdAt: new Date()
      });

      await trade.save();

      console.log(`✅ Buy executed: ${result.signature}`);

      // Notify user
      await notifyTrade(config, 'buy', tokenData, result);
    } else {
      console.log(`❌ Buy failed: ${result.error}`);
    }
  } catch (error) {
    console.error('Execute buy error:', error.message);
  }
}

/**
 * Send trade notification
 */
async function notifyTrade(config, type, tokenData, result) {
  try {
    if (!config.discordDM) {
      return;
    }

    const { getDiscordBot } = require('./discordBot');
    const bot = getDiscordBot();

    if (!bot || !config.discordUserId) {
      return;
    }

    const user = await bot.users.fetch(config.discordUserId);
    if (!user) {
      return;
    }

    const message = `🎯 **${type.toUpperCase()} Executed**\n\n` +
      `Token: ${tokenData.dexScreener.symbol}\n` +
      `Price: ${tokenData.dexScreener.priceUsd}\n` +
      `Market Cap: $${tokenData.dexScreener.marketCap.toLocaleString()}\n` +
      `TX: \`${result.signature}\`\n\n` +
      `View: https://solscan.io/tx/${result.signature}`;

    await user.send(message);
  } catch (error) {
    console.error('Notify error:', error.message);
  }
}

/**
 * Stop blockchain monitor
 */
async function stopBlockchainMonitor() {
  if (subscriptionId && connection) {
    await connection.removeOnLogsListener(subscriptionId);
    console.log('Blockchain monitor stopped');
  }
}

module.exports = {
  startBlockchainMonitor,
  stopBlockchainMonitor
};
