const mongoose = require('mongoose');

// Define User schema inline for CommonJS compatibility
const userSchema = new mongoose.Schema({
  username: String,
  walletAddress: String,
  telegramId: String,
  discordId: String,
  plan: { type: String, default: "FREE" },
  apiKey: String,
  tpPct: { type: Number, default: 20 },
  slPct: { type: Number, default: 10 },
  createdAt: { type: Date, default: Date.now },
});

const User = mongoose.models.User || mongoose.model("User", userSchema);

// Define Trade schema inline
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
  createdAt: { type: Date, default: Date.now },
});

const Trade = mongoose.models.Trade || mongoose.model("Trade", tradeSchema);

/**
 * Execute a buy trade
 * @param {string} mint - Token mint address
 * @param {string} amount - Amount in SOL
 * @param {string} userId - Discord or Telegram user ID
 */
async function buy(mint, amount, userId) {
  try {
    const Wallet = require('../../models/Wallet');
    const BotConfig = require('../../models/BotConfig');
    const { buyToken } = require('./jupiterSwap');
    const { getTokenData } = require('./priceFeeds');
    
    // Find config by Discord ID
    const config = await BotConfig.findOne({ discordUserId: userId });
    if (!config) {
      return '❌ Link your Discord ID on the dashboard first.\n\nYour Discord ID: `' + userId + '`';
    }
    
    // Find user's wallet via config
    const wallet = await Wallet.findOne({ publicKey: config.walletAddress });
    
    if (!wallet) {
      return "❌ Please add a wallet first via the dashboard!";
    }

    // Use config for slippage/priority fee
    const slippage = config?.slippage || 1;
    const priorityFee = config?.priorityFee || 0.0001;

    const solAmount = parseFloat(amount);
    
    if (isNaN(solAmount) || solAmount <= 0) {
      return "❌ Invalid amount. Example: /buy <token_address> 0.1";
    }

    // Get token data
    const tokenData = await getTokenData(mint);
    
    // Decrypt private key and execute buy
    const privateKey = wallet.getPrivateKey();
    const result = await buyToken(privateKey, mint, solAmount, slippage, priorityFee);

    if (!result.success) {
      return `❌ Buy failed: ${result.error}`;
    }

    // Create trade record
    const trade = new Trade({
      walletAddress: wallet.publicKey,
      mint,
      amount: solAmount,
      type: 'buy',
      status: 'pending',
      userId,
      entryPrice: tokenData?.dexScreener?.priceNative || 0,
      tokenAmount: result.outputAmount,
      signature: result.signature
    });
    
    await trade.save();

    return `✅ **BUY EXECUTED**\n\n` +
           `Amount: ${solAmount} SOL\n` +
           `Token: \`${mint.slice(0, 12)}...\`\n` +
           `TX: https://solscan.io/tx/${result.signature}`;
  } catch (error) {
    console.error('Buy command error:', error);
    return `❌ Error: ${error.message}`;
  }
}

/**
 * Execute a sell trade
 * @param {string} mint - Token mint address
 * @param {string} userId - Discord or Telegram user ID
 */
async function sell(mint, userId) {
  try {
    const Wallet = require('../../models/Wallet');
    const BotConfig = require('../../models/BotConfig');
    const { sellToken, getTokenBalance } = require('./jupiterSwap');
    const { getDexScreenerPrice } = require('./priceFeeds');
    
    // Find config by Discord ID
    const config = await BotConfig.findOne({ discordUserId: userId });
    if (!config) {
      return '❌ Link your Discord ID on the dashboard first.\n\nYour Discord ID: `' + userId + '`';
    }
    
    // Find user's wallet via config
    const wallet = await Wallet.findOne({ publicKey: config.walletAddress });
    
    if (!wallet) {
      return "❌ Please add a wallet first via the dashboard!";
    }

    // Use config for slippage/priority fee
    const slippage = config?.slippage || 1;
    const priorityFee = config?.priorityFee || 0.0001;

    // Get token balance
    const tokenBalance = await getTokenBalance(wallet.publicKey, mint);
    
    if (tokenBalance === 0) {
      return "❌ No tokens to sell in your wallet!";
    }

    // Get current price
    const priceData = await getDexScreenerPrice(mint);
    
    // Decrypt private key and execute sell
    const privateKey = wallet.getPrivateKey();
    const tokenAmount = Math.floor(tokenBalance * 1e9);
    const result = await sellToken(privateKey, mint, tokenAmount, slippage, priorityFee);

    if (!result.success) {
      return `❌ Sell failed: ${result.error}`;
    }

    // Update any pending buy positions to completed
    await Trade.updateMany(
      { userId, mint, type: 'buy', status: 'pending' },
      { status: 'completed', exitPrice: priceData?.priceNative || 0, exitReason: 'Manual sell', completedAt: new Date() }
    );

    return `✅ **SELL EXECUTED**\n\n` +
           `Received: ${result.outputAmount} SOL\n` +
           `Token: \`${mint.slice(0, 12)}...\`\n` +
           `TX: https://solscan.io/tx/${result.signature}`;
  } catch (error) {
    console.error('Sell command error:', error);
    return `❌ Error: ${error.message}`;
  }
}

module.exports = { buy, sell };
