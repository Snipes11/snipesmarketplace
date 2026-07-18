# AI NFT Marketplace - Complete Setup Guide

## 🚀 Overview

This is a comprehensive AI-powered NFT marketplace built on Solana that includes:
- **AI NFT Generation** using DALL-E 3
- **Decentralized Storage** via IPFS (Pinata)  
- **Smart Contract Integration** with Anchor
- **Off-chain Leaderboard** system with MongoDB
- **Professional Frontend** with Next.js

## 📋 Prerequisites

1. **Node.js** (v18 or higher)
2. **Rust** (latest stable)
3. **Solana CLI** (v1.18+)
4. **Anchor** (v0.31.1)
5. **MongoDB** (local or cloud)
6. **API Keys**:
   - OpenAI API key (for DALL-E 3)
   - Pinata API keys (for IPFS)

## ⚙️ Environment Setup

### 1. Backend Configuration
Create `backend/.env` file:
```env
# Solana Configuration
SOLANA_RPC=https://api.devnet.solana.com
ADMIN_WALLET=YOUR_ADMIN_WALLET_PUBKEY
TOKEN_MINT=YOUR_TOKEN_MINT_ADDRESS

# AI Generation
OPENAI_API_KEY=sk-your-openai-api-key

# IPFS Storage
PINATA_API_KEY=your-pinata-api-key
PINATA_SECRET_KEY=your-pinata-secret-key

# Database
MONGODB_URI=mongodb://localhost:27017/nft-marketplace

# Server
PORT=5000
```

### 2. Frontend Configuration
Create `client/.env.local` file:
```env
NEXT_PUBLIC_BACKEND_URL=http://localhost:5000
NEXT_PUBLIC_SOLANA_RPC=https://api.devnet.solana.com
```

## 🏗️ Installation & Setup

### 1. Install Dependencies

**Backend:**
```bash
cd backend
npm install
```

**Frontend:**
```bash
cd client
npm install
```

**Smart Contracts:**
```bash
cd programe
anchor build
```

### 2. Database Setup

Start MongoDB (local) or configure cloud connection in `.env`

### 3. Start Services

**Backend (Terminal 1):**
```bash
cd backend
npm run marketplace
```

**Frontend (Terminal 2):**
```bash
cd client
npm run dev
```

## 🧪 Testing

### Automated Test Suite
```bash
cd backend
npm test
```

This will run comprehensive tests for:
- ✅ Backend health check
- ✅ AI image generation
- ✅ IPFS upload functionality
- ✅ Leaderboard API endpoints
- ✅ Database operations
- ✅ Complete NFT metadata flow

### Manual Testing

1. **Frontend AI Mint Page**: `http://localhost:3000/ai-mint`
2. **Backend Health Check**: `http://localhost:5000/api/health`
3. **Leaderboard API**: `http://localhost:5000/api/leaderboard`

## 🎨 AI NFT Generation Flow

### Step-by-Step Process

1. **User Input**: User enters prompt and selects artistic style
2. **AI Generation**: DALL-E 3 creates unique image
3. **Trait Editing**: User can customize NFT attributes
4. **IPFS Upload**: Image and metadata stored on IPFS
5. **Blockchain Mint**: NFT minted on Solana using marketplace contract

### Supported Art Styles

- 🎭 **Realistic** - Photorealistic imagery
- 🎨 **Abstract** - Modern abstract art
- 👑 **Fantasy** - Magical and mythical themes
- 🤖 **Cyberpunk** - Futuristic sci-fi aesthetic
- 🖼️ **Anime** - Japanese animation style
- ⚖️ **Minimalist** - Clean, simple designs
- 📷 **Vintage** - Retro and classic looks
- 🌈 **Psychedelic** - Vibrant, surreal patterns

## 📊 Leaderboard System

### Player Statistics Tracked

- **Experience Points** - Gained through battles and activities
- **Win/Loss Records** - Battle performance tracking
- **Token Earnings** - Rewards accumulated
- **Win Streaks** - Consecutive victory tracking
- **Achievement Unlocks** - Special milestone rewards

### API Endpoints

- `GET /api/leaderboard` - Get ranked player list
- `GET /api/leaderboard/player/:wallet` - Get specific player stats
- `POST /api/leaderboard/player/:wallet/update` - Update player stats
- `GET /api/leaderboard/stats` - Get overall statistics

## 🗂️ File Structure

```
backend/
├── controllers/
│   └── nftController.js       # NFT marketplace logic
├── models/
│   ├── PlayerStats.js         # Player statistics model
│   └── Battle.js              # Battle history model
├── routes/
│   ├── aiGeneration.js        # AI NFT generation API
│   └── leaderboard.js         # Leaderboard API endpoints
├── services/
│   └── ipfsService.js         # IPFS upload service
├── test/
│   ├── ai-nft-flow-test.js    # Comprehensive test suite
│   └── run-tests.js           # Test runner
└── server.js                  # Main server file

client/
├── components/
│   ├── NFTCard.js             # NFT display component
│   └── WalletConnect.js       # Wallet integration
├── pages/
│   ├── ai-mint.js             # AI NFT minting interface
│   ├── snp-arena.js           # Gaming arena
│   └── index.js               # Homepage
└── styles/
    └── AIMint.module.css      # AI minting styles

programe/
├── nft_marketplace/           # Main marketplace contract
├── snp_arena/                 # Gaming contract
└── target/                    # Compiled programs
```

## 🔧 Troubleshooting

### Common Issues

**1. OpenAI API Errors**
- Verify API key is valid and has credits
- Check rate limits (3 RPM for free tier)

**2. IPFS Upload Failures**
- Confirm Pinata API keys are correct
- Check file size limits (100MB max)

**3. Database Connection Issues**
- Ensure MongoDB is running
- Verify connection string format

**4. Smart Contract Errors**
- Run `anchor build` to recompile
- Check Solana CLI connection: `solana config get`

### Debug Commands

```bash
# Check backend logs
cd backend && npm run marketplace

# Test individual components
cd backend && node test/ai-nft-flow-test.js

# Verify smart contracts
cd programe && anchor test
```

## 🚀 Deployment

### Backend Deployment
1. Deploy to Heroku, Railway, or VPS
2. Set environment variables
3. Update frontend `NEXT_PUBLIC_BACKEND_URL`

### Frontend Deployment
1. Deploy to Vercel, Netlify, or VPS
2. Update backend CORS settings
3. Configure custom domain

### Smart Contracts
```bash
cd programe
anchor deploy --provider.cluster devnet
```

## 📈 Performance Optimization

- **AI Generation**: ~15-30 seconds per image
- **IPFS Upload**: ~5-10 seconds per NFT
- **Database Queries**: <1 second with proper indexing
- **Frontend Loading**: <3 seconds with caching

## 🔐 Security Considerations

- API keys stored securely in environment variables
- Wallet connections use standard Solana wallet adapters
- Database queries use Mongoose validation
- CORS properly configured for production

## 📞 Support

For issues or questions:
1. Check this README
2. Review test output for specific errors
3. Verify all environment variables are set
4. Ensure all services are running

---

## 🎉 Quick Start Summary

1. **Setup environment** variables (backend/.env, client/.env.local)
2. **Install dependencies** (npm install in both backend and client)
3. **Start MongoDB** (local or cloud)
4. **Run backend** (npm run marketplace)
5. **Run frontend** (npm run dev)
6. **Run tests** (npm test)
7. **Visit AI Mint page** (http://localhost:3000/ai-mint)

Your AI NFT marketplace is now ready! 🚀