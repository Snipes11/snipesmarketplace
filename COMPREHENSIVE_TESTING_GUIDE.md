# 🚀 Comprehensive Testing Instructions

## Prerequisites Setup

### 1. Environment Configuration
Make sure your environment files are properly configured:

**Backend (.env):**
```env
NFT_MARKETPLACE_PROGRAM_ID=78N562hfiMGCWTUycyfz7ChJhB8v7LougUUHyLsEt2fS
SNP_ARENA_PROGRAM_ID=48MEwgnY2nUcCsuVJpXrsWQMhvPYn55U1Lc7hTBVxjLg
SOLANA_RPC=https://api.devnet.solana.com
OPENAI_API_KEY=your-openai-api-key
PINATA_API_KEY=your-pinata-api-key
PINATA_SECRET_KEY=your-pinata-secret-key
MONGODB_URI=mongodb://localhost:27017/nft-marketplace
```

**Frontend (.env.local):**
```env
NEXT_PUBLIC_BACKEND_URL=http://localhost:5000
NEXT_PUBLIC_SOLANA_RPC=https://api.devnet.solana.com
```

### 2. Start Required Services

**Terminal 1 - Backend:**
```bash
cd backend
npm run marketplace
```

**Terminal 2 - Frontend (for integration tests):**
```bash
cd client
npm run dev
```

**Terminal 3 - MongoDB (if local):**
```bash
mongod
```

## 🧪 Running All 4 Test Components

### Option 1: Run Comprehensive Test Suite (Recommended)
```bash
cd backend
npm run test-comprehensive
```

This will test all 4 components:
1. ✅ AI NFT minting flow with deployed contracts
2. ✅ Frontend integration with new program IDs  
3. ✅ Complete marketplace functionality
4. ✅ Off-chain leaderboard integration

### Option 2: Run Individual Test Components

**1. AI NFT Minting Flow:**
```bash
cd backend
npm run test-direct
```

**2. Frontend Integration:**
Check that program IDs are updated in:
- `client/utils/programIds.js`
- Any component using program IDs

**3. Marketplace Functionality:**
Test marketplace endpoints and smart contract integration

**4. Leaderboard Integration:**
```bash
curl http://localhost:5000/api/leaderboard
curl http://localhost:5000/api/leaderboard/stats
```

## 📊 Expected Test Results

### ✅ Success Indicators:
- AI images generate successfully via DALL-E 3
- Images upload to IPFS via Pinata
- Backend health check shows MongoDB connected
- Program IDs match deployed contracts
- Leaderboard API endpoints respond correctly
- Database operations complete successfully

### ❌ Common Issues & Solutions:

**"OpenAI API Error"**
```bash
# Check API key and credits
export OPENAI_API_KEY=your-actual-key
```

**"IPFS Upload Failed"**
```bash
# Verify Pinata credentials
export PINATA_API_KEY=your-pinata-key
export PINATA_SECRET_KEY=your-pinata-secret
```

**"MongoDB Connection Failed"**
```bash
# Start MongoDB
mongod
# Or update connection string for cloud MongoDB
```

**"Program ID Mismatch"**
- Verify program IDs in all config files match deployed contracts

## 🎯 Test Coverage

The comprehensive test suite covers:

### AI NFT Generation (3 tests)
- ✅ Backend health and API connectivity
- ✅ DALL-E 3 image generation with multiple styles
- ✅ IPFS upload and metadata creation

### Frontend Integration (1 test)  
- ✅ Program ID configuration validation
- ✅ Frontend build compatibility

### Marketplace Functionality (2 tests)
- ✅ Smart contract accessibility  
- ✅ NFT listing workflow simulation

### Off-chain Leaderboard (2 tests)
- ✅ API endpoints (CRUD operations)
- ✅ MongoDB integration and persistence

## 📋 Test Report Generation

After running tests, you'll get:
- ✅ Console output with real-time results
- ✅ JSON report with detailed metrics
- ✅ Generated asset URLs (images, IPFS links)
- ✅ Performance timing information

## 🔗 Integration Verification

### Frontend Integration Check:
```bash
# Verify program IDs are properly imported
grep -r "78N562hfiMGCWTUycyfz7ChJhB8v7LougUUHyLsEt2fS" client/
grep -r "48MEwgnY2nUcCsuVJpXrsWQMhvPYn55U1Lc7hTBVxjLg" client/
```

### Backend Integration Check:
```bash
# Test API endpoints
curl http://localhost:5000/api/health
curl http://localhost:5000/api/leaderboard
curl -X POST http://localhost:5000/api/validate-program \
  -H "Content-Type: application/json" \
  -d '{"programId":"78N562hfiMGCWTUycyfz7ChJhB8v7LougUUHyLsEt2fS","programType":"marketplace"}'
```

## 🎉 Success Criteria

All tests passing means:
- ✅ AI NFT generation pipeline works end-to-end
- ✅ Smart contracts deployed and accessible
- ✅ Frontend properly configured with new program IDs
- ✅ Marketplace functionality ready for production
- ✅ Off-chain leaderboard system operational
- ✅ Database integration working correctly

Ready to test the complete system! 🚀