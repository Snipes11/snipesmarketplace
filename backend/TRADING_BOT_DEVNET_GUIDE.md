# Trading Bot Devnet Testing Guide

## Overview
Test your trading bot on Solana devnet before deploying to mainnet. This ensures all TP/SL logic, partial sells, and trailing stops work correctly without risking real funds.

## Quick Start

### 1. Run the Test Script
```bash
cd backend
node test-trading-bot-devnet.js
```

### 2. Get Devnet SOL
If you need devnet SOL:
```bash
solana airdrop 2 YOUR_WALLET_ADDRESS --url devnet
```
Or visit: https://faucet.solana.com/

### 3. Start the Trading Bot
```bash
npm start
```

## Test Scenarios Included

### ✅ Scenario 1: Take Profit (50%)
- Entry: $1.00
- Target: $1.50 (+50%)
- Expected: Full position sell

### ✅ Scenario 2: Partial Sell (25%)
- Entry: $1.00
- Target: $1.25 (+25%)
- Expected: 30% position sell, rest remains open

### ✅ Scenario 3: Stop Loss (20%)
- Entry: $1.00
- Target: $0.80 (-20%)
- Expected: Full position sell to limit loss

### ✅ Scenario 4: Trailing Stop (15%)
- Entry: $1.00
- Peak: $1.40
- Current: $1.19 (-15% from peak)
- Expected: Full position sell

## Bot Configuration Options

```javascript
{
  takeProfit: 50,              // 50% profit target
  stopLoss: 20,                // 20% stop loss
  slippage: 2,                 // 2% slippage tolerance
  priorityFee: 0.0001,         // Priority fee in SOL
  
  // Trailing Stop
  trailingStopEnabled: true,   
  trailingStopDistance: 15,    // Sell if drops 15% from peak
  
  // Partial Sells
  partialSellEnabled: true,
  partialSells: [
    { profitTarget: 25, percentage: 30 },  // Sell 30% at +25%
    { profitTarget: 40, percentage: 40 }   // Sell 40% at +40%
  ],
  
  // Protection
  rugProtection: true,         // Monitor for suspicious activity
  autoMonitor: true            // Auto-monitor new positions
}
```

## Database Collections

### BotConfig
Stores user bot settings per wallet address.

### Trade
Stores all trade positions with:
- Entry/exit prices
- P&L tracking
- Partial sell history
- Exit reasons

## Testing Real Trades on Devnet

### Step 1: Get Test Tokens
```bash
# Install SPL Token CLI
npm install -g @solana/spl-token

# Get devnet USDC or create test token
spl-token create-token --url devnet
```

### Step 2: Create Test Position
```javascript
const testTrade = await Trade.create({
  walletAddress: 'YOUR_DEVNET_WALLET',
  mint: 'TEST_TOKEN_MINT',
  amount: 0.1,
  type: 'buy',
  status: 'pending',
  entryPrice: 1.0,
  tokenAmount: 100000000
});
```

### Step 3: Monitor Bot Logs
```bash
# Bot checks positions every 10 seconds
npm start

# Watch for:
# ✅ Take Profit triggered
# ✅ Stop Loss triggered
# ✅ Partial sell executed
# ✅ Trailing stop triggered
```

## Environment Variables

Add to `backend/.env`:
```env
# Network
SOLANA_NETWORK=devnet
SOLANA_RPC=https://api.devnet.solana.com

# Test Wallet (optional - script generates one if not set)
TEST_WALLET_PRIVATE_KEY=your_base58_private_key

# MongoDB (use your existing connection)
MONGODB_URI=your_mongodb_uri
```

## Bot Monitoring Cycle

```
Every 10 seconds:
1. Fetch all pending buy positions
2. Get current price from DEXScreener
3. Calculate P&L percentage
4. Check conditions in order:
   - Partial Sells (if enabled)
   - Trailing Stop (if enabled)
   - Take Profit
   - Stop Loss
5. Execute sell if triggered
6. Update trade status
7. Send notifications (if Discord connected)
```

## Price Simulation

The test script simulates different price scenarios without real market data:

```javascript
// Test with mock prices
await simulatePriceChange(trade, 1.50, config);  // +50% profit
await simulatePriceChange(trade, 0.80, config);  // -20% loss
await simulatePriceChange(trade, 1.19, config);  // Trailing stop
```

## Integration with Frontend

Users can configure bot settings from the Settings page:

1. Navigate to: `/settings?section=bots`
2. Toggle bot features:
   - Rug Protection
   - Trading Bot Active
   - Auto Monitor
3. Settings save to MongoDB and apply immediately

## Mainnet Deployment Checklist

Before switching to mainnet:

- [ ] All devnet tests passing
- [ ] Partial sell logic verified
- [ ] Trailing stop working correctly
- [ ] Stop loss triggers at right percentage
- [ ] Take profit executes properly
- [ ] MongoDB connection stable
- [ ] Jupiter swap integration tested
- [ ] Wallet private keys secure
- [ ] Error handling robust
- [ ] Notifications working (Discord/Telegram)

## Update to Mainnet

Change `backend/.env`:
```env
SOLANA_NETWORK=mainnet-beta
SOLANA_RPC=https://api.mainnet-beta.solana.com
# Or use Helius/QuickNode RPC for better reliability
```

## Common Issues

### Issue: "No wallet found"
**Solution:** Create wallet in Wallet collection with proper schema

### Issue: "Price data not available"
**Solution:** Use real token with DEXScreener data or mock price feed

### Issue: "Transaction simulation failed"
**Solution:** Check devnet SOL balance, increase slippage, or verify token mint

### Issue: "MongoDB connection timeout"
**Solution:** Check MONGODB_URI and network connection

## Support

For issues or questions:
1. Check server logs: `backend/server-log.txt`
2. Verify MongoDB connection
3. Confirm devnet RPC is accessible
4. Test with small amounts first

## Next Steps

1. Run test script to verify bot logic
2. Monitor console output for triggers
3. Check MongoDB for trade updates
4. Test with real devnet swaps
5. Deploy to mainnet when confident
