/**
 * Test Trading Bot with Wallet Manager Settings on Devnet
 * This script creates a mock trade and monitors it using your actual wallet manager configuration
 */

require('dotenv').config();
const mongoose = require('mongoose');
const { Connection, Keypair, PublicKey, LAMPORTS_PER_SOL } = require('@solana/web3.js');
const bs58 = require('bs58');

// Import models
const Wallet = require('./models/Wallet');
const BotConfig = require('./models/BotConfig');

// Trade schema
const tradeSchema = new mongoose.Schema({
  userId: String,
  walletAddress: { type: String, index: true },
  mint: String,
  amount: Number,
  type: { type: String, enum: ['buy', 'sell'] },
  status: { type: String, enum: ['pending', 'completed', 'failed'], default: 'pending' },
  entryPrice: Number,
  exitPrice: Number,
  exitReason: String,
  completedAt: Date,
  tokenAmount: Number,
  signature: String,
  highestPrice: Number,
  partialSellsExecuted: [Number],
  partialSells: [{
    percentage: Number,
    price: Number,
    reason: String,
    signature: String,
    timestamp: Date
  }],
  createdAt: { type: Date, default: Date.now },
});

const Trade = mongoose.models.Trade || mongoose.model("Trade", tradeSchema);

const DEVNET_RPC = 'https://api.devnet.solana.com';
const TEST_TOKEN_MINT = 'Gh9ZwEmdLJ8DscKNTkTqPbNwLNNBjuSzaG9Vp2KGtKJr'; // USDC devnet

async function main() {
  console.log('🚀 Testing Trading Bot with Wallet Manager Settings\n');

  // Connect to MongoDB
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('✅ Connected to MongoDB\n');
  } catch (error) {
    console.error('❌ MongoDB connection error:', error.message);
    process.exit(1);
  }

  console.log('📝 Setup Instructions:');
  console.log('1. Open http://localhost:3003/wallet-manager');
  console.log('2. Connect your wallet');
  console.log('3. Add a wallet with your private key');
  console.log('4. Configure bot settings (TP/SL/Trailing Stop/Partial Sells)');
  console.log('5. Run this script again\n');

  // Prompt for user's wallet address
  const readline = require('readline').createInterface({
    input: process.stdin,
    output: process.stdout
  });

  readline.question('Enter your wallet address (from Wallet Manager): ', async (walletAddress) => {
    readline.close();

    if (!walletAddress) {
      console.log('❌ No wallet address provided');
      process.exit(1);
    }

    console.log('\n💼 Looking up your configuration...');

    // Find wallet
    const wallet = await Wallet.findOne({ publicKey: walletAddress });
    if (!wallet) {
      console.log('❌ Wallet not found. Please add it in Wallet Manager first.');
      process.exit(1);
    }

    console.log('✅ Wallet found:', wallet.label);

    // Find config
    const config = await BotConfig.findOne({ 
      $or: [
        { walletAddress },
        { userId: wallet.userId }
      ]
    });

    if (!config) {
      console.log('❌ No bot configuration found. Please configure in Wallet Manager first.');
      process.exit(1);
    }

    console.log('\n⚙️  Your Bot Configuration:');
    console.log('   Take Profit:', config.takeProfit + '%');
    console.log('   Stop Loss:', config.stopLoss + '%');
    console.log('   Trade Size:', config.tradeSize + '% of balance');
    console.log('   Rug Protection:', config.rugProtection + '%');
    console.log('   Trailing Stop:', config.trailingStopEnabled ? 'Enabled (' + config.trailingStopDistance + '%)' : 'Disabled');
    console.log('   Partial Sells:', config.partialSellEnabled ? 'Enabled' : 'Disabled');
    console.log('   Auto Trade:', config.autoTrade ? '🟢 Active' : '🔴 Inactive');

    // Check devnet balance
    const connection = new Connection(DEVNET_RPC, 'confirmed');
    const publicKey = new PublicKey(walletAddress);
    const balance = await connection.getBalance(publicKey);
    const solBalance = balance / LAMPORTS_PER_SOL;

    console.log('\n💰 Devnet Balance:', solBalance, 'SOL');

    if (solBalance === 0) {
      console.log('\n⚠️  You need devnet SOL to test. Get free devnet SOL:');
      console.log('   Method 1: solana airdrop 2 ' + walletAddress + ' --url devnet');
      console.log('   Method 2: https://faucet.solana.com/');
      process.exit(0);
    }

    // Create test trade
    console.log('\n📊 Creating test trade position...');
    const testAmount = (solBalance * config.tradeSize / 100).toFixed(4);
    
    const testTrade = await Trade.create({
      userId: wallet.userId,
      walletAddress,
      mint: TEST_TOKEN_MINT,
      amount: parseFloat(testAmount),
      type: 'buy',
      status: 'pending',
      entryPrice: 1.0,
      tokenAmount: 100000000,
      signature: 'devnet-test-' + Date.now(),
      highestPrice: 1.0,
      partialSellsExecuted: [],
      partialSells: []
    });

    console.log('✅ Test trade created:');
    console.log('   Trade ID:', testTrade._id);
    console.log('   Token:', TEST_TOKEN_MINT);
    console.log('   Entry Price: $1.00');
    console.log('   Position Size:', testAmount, 'SOL (' + config.tradeSize + '% of balance)');

    // Simulate price scenarios
    console.log('\n\n🧪 TESTING SCENARIOS WITH YOUR SETTINGS');
    console.log('='.repeat(60));

    // Scenario 1: Take Profit
    console.log('\n1️⃣  Testing Take Profit (' + config.takeProfit + '%)');
    const tpPrice = 1.0 * (1 + config.takeProfit / 100);
    console.log('   Entry: $1.00 → Target: $' + tpPrice.toFixed(2));
    await simulatePrice(testTrade, tpPrice, config);

    // Scenario 2: Stop Loss
    console.log('\n2️⃣  Testing Stop Loss (' + config.stopLoss + '%)');
    const testTrade2 = await Trade.create({
      ...testTrade.toObject(),
      _id: undefined,
      status: 'pending',
      partialSellsExecuted: []
    });
    const slPrice = 1.0 * (1 - config.stopLoss / 100);
    console.log('   Entry: $1.00 → Target: $' + slPrice.toFixed(2));
    await simulatePrice(testTrade2, slPrice, config);

    // Scenario 3: Trailing Stop
    if (config.trailingStopEnabled) {
      console.log('\n3️⃣  Testing Trailing Stop (' + config.trailingStopDistance + '%)');
      const testTrade3 = await Trade.create({
        ...testTrade.toObject(),
        _id: undefined,
        status: 'pending',
        highestPrice: 1.40,
        partialSellsExecuted: []
      });
      const trailPrice = 1.40 * (1 - config.trailingStopDistance / 100);
      console.log('   Peak: $1.40 → Current: $' + trailPrice.toFixed(2));
      await simulatePrice(testTrade3, trailPrice, config);
    }

    // Scenario 4: Rug Protection
    if (config.rugProtection > 0) {
      console.log('\n4️⃣  Testing Rug Protection (' + config.rugProtection + '%)');
      const testTrade4 = await Trade.create({
        ...testTrade.toObject(),
        _id: undefined,
        status: 'pending',
        partialSellsExecuted: []
      });
      const rugPrice = 1.0 * (1 - config.rugProtection / 100);
      console.log('   Entry: $1.00 → Sudden drop to: $' + rugPrice.toFixed(2));
      await simulatePrice(testTrade4, rugPrice, config);
    }

    console.log('\n\n✅ All tests completed!');
    console.log('\n📝 Next Steps:');
    console.log('   1. Your bot is configured with these settings');
    console.log('   2. Go to http://localhost:3003/bot-dashboard');
    console.log('   3. Click "Start Bot" to activate');
    console.log('   4. Make real trades on devnet');
    console.log('   5. Bot will monitor and execute based on your settings');
    console.log('\n💡 Tip: Adjust settings in Wallet Manager if needed');

    await mongoose.disconnect();
  });
}

/**
 * Simulate price change and check bot logic
 */
async function simulatePrice(trade, currentPrice, config) {
  const entryPrice = trade.entryPrice;
  const pnlPercent = ((currentPrice - entryPrice) / entryPrice) * 100;

  console.log(`   P&L: ${pnlPercent > 0 ? '+' : ''}${pnlPercent.toFixed(2)}%`);

  // Update highest price
  if (currentPrice > trade.highestPrice) {
    trade.highestPrice = currentPrice;
  }

  let shouldSell = false;
  let sellPercentage = 100;
  let sellReason = '';

  // Check Partial Sells
  if (config.partialSellEnabled && config.partialSells && config.partialSells.length > 0) {
    for (const partialSell of config.partialSells) {
      const alreadyExecuted = trade.partialSellsExecuted.includes(partialSell.profitTarget);
      
      if (!alreadyExecuted && pnlPercent >= partialSell.profitTarget) {
        shouldSell = true;
        sellPercentage = partialSell.percentage;
        sellReason = `Partial Sell: ${partialSell.percentage}% at +${pnlPercent.toFixed(2)}%`;
        trade.partialSellsExecuted.push(partialSell.profitTarget);
        break;
      }
    }
  }

  // Check Trailing Stop
  if (!shouldSell && config.trailingStopEnabled && trade.highestPrice) {
    const dropFromPeak = ((trade.highestPrice - currentPrice) / trade.highestPrice) * 100;
    
    if (dropFromPeak >= config.trailingStopDistance) {
      shouldSell = true;
      sellPercentage = 100;
      sellReason = `Trailing Stop: ${dropFromPeak.toFixed(2)}% drop from peak ($${trade.highestPrice.toFixed(2)})`;
    }
  }

  // Check Take Profit
  if (!shouldSell && pnlPercent >= config.takeProfit) {
    shouldSell = true;
    sellPercentage = 100;
    sellReason = `Take Profit: +${pnlPercent.toFixed(2)}%`;
  }

  // Check Stop Loss
  if (!shouldSell && pnlPercent <= -config.stopLoss) {
    shouldSell = true;
    sellPercentage = 100;
    sellReason = `Stop Loss: ${pnlPercent.toFixed(2)}%`;
  }

  // Check Rug Protection
  if (!shouldSell && config.rugProtection > 0 && pnlPercent <= -config.rugProtection) {
    shouldSell = true;
    sellPercentage = 100;
    sellReason = `RUG PROTECTION: ${pnlPercent.toFixed(2)}% rapid drop`;
  }

  if (shouldSell) {
    console.log(`   ✅ SELL TRIGGERED: ${sellReason}`);
    console.log(`   📤 Selling ${sellPercentage}% of position`);
    
    // Update trade
    if (sellPercentage === 100) {
      trade.status = 'completed';
      trade.exitPrice = currentPrice;
      trade.exitReason = sellReason;
      trade.completedAt = new Date();
    } else {
      trade.partialSells.push({
        percentage: sellPercentage,
        price: currentPrice,
        reason: sellReason,
        signature: 'test-sell-' + Date.now(),
        timestamp: new Date()
      });
    }
    await trade.save();
  } else {
    console.log(`   ⏳ No action - position still open`);
  }
}

// Run the test
main().catch(error => {
  console.error('❌ Test error:', error);
  process.exit(1);
});
