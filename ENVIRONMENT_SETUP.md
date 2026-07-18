# Environment Setup Guide for Solana Inscription Marketplace

## Overview
This guide will help you configure the environment variables needed for your Solana inscription marketplace to function properly.

## Required Services

### 1. MongoDB Database
**Purpose**: Store inscription metadata, transactions, and user data
**Setup**:
1. Go to [MongoDB Atlas](https://cloud.mongodb.com/)
2. Create a free account and cluster
3. Get your connection string
4. Replace `mongodb+srv://user:pass@cluster.mongodb.net/marketplace` with your actual connection string

### 2. Helius API Key
**Purpose**: Interact with Solana blockchain and detect inscriptions
**Setup**:
1. Go to [Helius](https://dev.helius.xyz/)
2. Create a free account
3. Get your API key
4. Replace `59e6dc1d-e303-4202-80fc-e8ef8682cad4` with your actual API key

### 3. Solana Wallet
**Purpose**: Receive marketplace fees and inscription creation costs
**Setup**:
1. Create a Solana wallet (Phantom, Solflare, etc.)
2. Copy your wallet's public address
3. Replace `5z771y1UK5SVhpdaKGAFktqsdURDcjKneGbJ8Y6tvA4Q` with your actual wallet address

## Environment Files Updated

### Backend (.env)
✅ `/backend/.env` - Updated with marketplace wallet configuration

### Frontend (.env.local)
✅ `/client/.env.local` - Updated with inscription marketplace configuration

## Critical Variables to Update

### 🔴 MUST CHANGE (Security & Functionality)

1. **MARKETPLACE_WALLET** & **MARKETPLACE_WALLET_ADDRESS**
   - Current: `5z771y1UK5SVhpdaKGAFktqsdURDcjKneGbJ8Y6tvA4Q`
   - Replace with: Your actual Solana wallet address
   - Purpose: This wallet receives all marketplace fees

2. **MONGODB_URI**
   - Current: `mongodb+srv://user:pass@cluster.mongodb.net/marketplace`
   - Replace with: Your MongoDB Atlas connection string
   - Purpose: Database for storing inscription data

3. **HELIUS_API_KEY**
   - Current: `59e6dc1d-e303-4202-80fc-e8ef8682cad4`
   - Replace with: Your Helius API key
   - Purpose: Solana blockchain interaction

### 🟡 OPTIONAL (Recommended Changes)

4. **SOLANA_RPC_URL** & **NEXT_PUBLIC_SOLANA_RPC**
   - Current: `https://api.devnet.solana.com` (Devnet)
   - For production: Use `https://api.mainnet-beta.solana.com` or paid RPC
   - Purpose: Solana network connection

5. **MAX_INSCRIPTION_SIZE**
   - Current: `1000` bytes (1KB)
   - Adjust based on your needs
   - Purpose: Limit inscription content size

## Revenue Configuration

### Marketplace Fees
- **Creation Fees**: ~0.000005 SOL + storage cost → Your wallet
- **Trading Fees**: 2.5% of sale price → Your wallet
- **Royalty Fees**: 0-50% (set by creator) → Original creator

### Fee Destinations
- All marketplace fees go to your `MARKETPLACE_WALLET` address
- Make sure you control the private key for this wallet

## Quick Setup Steps

1. **Get MongoDB Connection String**:
   ```bash
   # Replace this in both .env files:
   MONGODB_URI=your_mongodb_connection_string_here
   ```

2. **Get Helius API Key**:
   ```bash
   # Replace this in both .env files:
   HELIUS_API_KEY=your_helius_api_key_here
   ```

3. **Set Your Wallet Address**:
   ```bash
   # Replace this in both .env files:
   MARKETPLACE_WALLET=your_solana_wallet_address_here
   MARKETPLACE_WALLET_ADDRESS=your_solana_wallet_address_here
   ```

4. **Test the Setup**:
   ```bash
   # Frontend
   cd client
   npm run build
   npm run dev
   
   # Backend (if using)
   cd ../backend
   npm start
   ```

## Production Considerations

### Security
- Never commit real API keys to version control
- Use different wallets for development and production
- Consider using environment-specific configurations

### Performance
- Use paid RPC providers for production (QuickNode, Alchemy, Helius)
- Set up database connection pooling
- Configure rate limiting

### Monitoring
- Monitor your marketplace wallet balance
- Set up alerts for failed transactions
- Track inscription creation and trading volume

## Troubleshooting

### Common Issues
1. **"Invalid address format"** → Check wallet address format
2. **"Database connection failed"** → Verify MongoDB URI
3. **"Helius API error"** → Check API key and quota
4. **"Transaction failed"** → Ensure wallet has sufficient SOL

### Network Configuration
- **Devnet**: Free, for development and testing
- **Mainnet**: Production, requires real SOL for transactions

## Support
If you encounter issues:
1. Check the browser console for errors
2. Verify all environment variables are set correctly
3. Ensure your wallet has sufficient SOL for transactions
4. Test with small amounts first on devnet

## File Locations
- Backend config: `/backend/.env`
- Frontend config: `/client/.env.local`
- This guide: `/ENVIRONMENT_SETUP.md`