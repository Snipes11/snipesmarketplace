/**
 * Trading Bot Devnet Test Script
 * 
 * Tests the trading bot on Solana devnet with mock trades
 * Run: node test-trading-bot-devnet.js
 */

require('dotenv').config();
const mongoose = require('mongoose');
const { Connection, Keypair, PublicKey, LAMPORTS_PER_SOL } = require('@solana/web3.js');
const bs58 = require('bs58');

// Define schemas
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

const botConfigSchema = new mongoose.Schema({
  walletAddress: { type: String, required: true, unique: true },
  userId: String,
  takeProfit: { type: Number, default: 50 },
  stopLoss: { type: Number, default: 20 },
  slippage: { type: Number, default: 1 },
  priorityFee: { type: Number, default: 0.0001 },
  trailingStopEnabled: { type: Boolean, default: false },
  trailingStopDistance: { type: Number, default: 10 },
  partialSellEnabled: { type: Boolean, default: false },
  partialSells: [{
    profitTarget: Number,
    percentage: Number
  }],
  rugProtection: { type: Boolean, default: true },
  autoMonitor: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now }
});

const Trade = mongoose.models.Trade || mongoose.model("Trade", tradeSchema);
const BotConfig = mongoose.models.BotConfig || mongoose.model("BotConfig", botConfigSchema);

// Test token on devnet (USDC devnet)
const TEST_TOKEN_MINT = 'Gh9ZwEmdLJ8DscKNTkTqPbNwLNNBjuSzaG9Vp2KGtKJr';
const DEVNET_RPC = 'https://api.devnet.solana.com';

async function main() {
  console.log('🚀 Trading Bot Devnet Test Starting...\n');

  // Connect to MongoDB
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('✅ Connected to MongoDB');
  } catch (error) {
    console.error('❌ MongoDB connection error:', error.message);
    process.exit(1);
  }

  // Generate or use test wallet
  let testWallet;
  if (process.env.TEST_WALLET_PRIVATE_KEY) {
    testWallet = Keypair.fromSecretKey(
      bs58.decode(process.env.TEST_WALLET_PRIVATE_KEY)
    );
  } else {
    testWallet = Keypair.generate();
    console.log('\n📝 Generated new test wallet:');
    console.log('   Public Key:', testWallet.publicKey.toString());
    console.log('   Private Key (bs58):', bs58.encode(testWallet.secretKey));
    console.log('\n⚠️  Save this private key to .env as TEST_WALLET_PRIVATE_KEY');
  }

  const walletAddress = testWallet.publicKey.toString();
  console.log('\n💼 Test Wallet:', walletAddress);

  // Check wallet balance on devnet
  const connection = new Connection(DEVNET_RPC, 'confirmed');
  const balance = await connection.getBalance(testWallet.publicKey);
  console.log('   Balance:', balance / LAMPORTS_PER_SOL, 'SOL');

  if (balance === 0) {
    console.log('\n⚠️  Wallet has no SOL. Request airdrop:');
    console.log(`   solana airdrop 2 ${walletAddress} --url devnet`);
    console.log('   Or visit: https://faucet.solana.com/');
    
    // Try automatic airdrop
    try {
      console.log('\n🎁 Attempting automatic airdrop...');
      const airdropSignature = await connection.requestAirdrop(
        testWallet.publicKey,
        2 * LAMPORTS_PER_SOL
      );
      await connection.confirmTransaction(airdropSignature);
      console.log('✅ Airdrop successful!');
      
      const newBalance = await connection.getBalance(testWallet.publicKey);
      console.log('   New Balance:', newBalance / LAMPORTS_PER_SOL, 'SOL');
    } catch (error) {
      console.log('❌ Automatic airdrop failed:', error.message);
      console.log('   Please request manually.');
      process.exit(0);
    }
  }

  // Create or update bot config
  console.log('\n⚙️  Setting up bot configuration...');
  const config = await BotConfig.findOneAndUpdate(
    { walletAddress },
    {
      walletAddress,
      userId: 'devnet-test',
      takeProfit: 50, // 50% profit target
      stopLoss: 20, // 20% stop loss
      slippage: 2, // 2% slippage for devnet
      priorityFee: 0.0001,
      trailingStopEnabled: true,
      trailingStopDistance: 15, // 15% trailing stop
      partialSellEnabled: true,
      partialSells: [
        { profitTarget: 25, percentage: 30 }, // Sell 30% at +25%
        { profitTarget: 40, percentage: 40 }  // Sell 40% at +40%
      ],
      rugProtection: true,
      autoMonitor: true
    },
    { upsert: true, new: true }
  );

  console.log('✅ Bot config saved:');
  console.log('   Take Profit:', config.takeProfit + '%');
  console.log('   Stop Loss:', config.stopLoss + '%');
  console.log('   Trailing Stop:', config.trailingStopEnabled ? config.trailingStopDistance + '%' : 'Disabled');
  console.log('   Partial Sells:', config.partialSellEnabled ? 'Enabled' : 'Disabled');

  // Create mock trade position
  console.log('\n📊 Creating test trade position...');
  const testTrade = await Trade.create({
    walletAddress,
    mint: TEST_TOKEN_MINT,
    amount: 0.1, // 0.1 SOL invested
    type: 'buy',
    status: 'pending',
    userId: 'devnet-test',
    entryPrice: 1.0, // Entry price at $1
    tokenAmount: 100000000, // 0.1 tokens (in base units)
    signature: 'test-buy-' + Date.now(),
    highestPrice: 1.0,
    partialSellsExecuted: [],
    partialSells: []
  });

  console.log('✅ Test trade created:');
  console.log('   Trade ID:', testTrade._id);
  console.log('   Token:', TEST_TOKEN_MINT);
  console.log('   Entry Price: $1.00');
  console.log('   Amount: 0.1 SOL');
  console.log('   Status:', testTrade.status);

  // Test scenarios
  console.log('\n\n🧪 TEST SCENARIOS');
  console.log('='.repeat(60));

  console.log('\n1️⃣  Testing Take Profit (50%)');
  console.log('   Entry: $1.00 → Current: $1.50 (+ 50%)');
  await simulatePriceChange(testTrade, 1.50, config);

  console.log('\n2️⃣  Testing Partial Sell (25%)');
  console.log('   Entry: $1.00 → Current: $1.25 (+ 25%)');
  const partialTrade = await Trade.create({
    ...testTrade.toObject(),
    _id: undefined,
    status: 'pending',
    partialSellsExecuted: []
  });
  await simulatePriceChange(partialTrade, 1.25, config);

  console.log('\n3️⃣  Testing Stop Loss (20%)');
  console.log('   Entry: $1.00 → Current: $0.80 (- 20%)');
  const slTrade = await Trade.create({
    ...testTrade.toObject(),
    _id: undefined,
    status: 'pending',
    partialSellsExecuted: []
  });
  await simulatePriceChange(slTrade, 0.80, config);

  console.log('\n4️⃣  Testing Trailing Stop');
  console.log('   Entry: $1.00 → Peak: $1.40 → Current: $1.19 (- 15% from peak)');
  const trailTrade = await Trade.create({
    ...testTrade.toObject(),
    _id: undefined,
    status: 'pending',
    highestPrice: 1.40,
    partialSellsExecuted: []
  });
  await simulatePriceChange(trailTrade, 1.19, config);

  console.log('\n\n✅ All tests completed!');
  console.log('\n📝 To monitor real trades:');
  console.log('   1. Keep this wallet funded with devnet SOL');
  console.log('   2. Create real buy transactions on devnet');
  console.log('   3. Start the trading bot: npm start');
  console.log('   4. Bot will monitor positions every 10 seconds');

  await mongoose.disconnect();
  console.log('\n👋 Disconnected from database');
}

/**
 * Simulate price change and check bot logic
 */
async function simulatePriceChange(trade, currentPrice, config) {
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
  if (config.partialSellEnabled && config.partialSells) {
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
      sellReason = `Trailing Stop: ${dropFromPeak.toFixed(2)}% drop from peak ($${trade.highestPrice})`;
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
