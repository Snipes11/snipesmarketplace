#!/bin/bash
# setup-ai-nft-marketplace.sh - Quick setup script for AI NFT Marketplace

echo "🚀 AI NFT Marketplace Setup Script"
echo "=================================="
echo ""

# Check if we're in the right directory
if [ ! -f "README.md" ]; then
    echo "❌ Please run this script from the marketplace root directory"
    exit 1
fi

echo "📦 Setting up AI NFT Marketplace..."

# 1. Backend setup
echo ""
echo "1️⃣ Setting up backend dependencies..."
cd backend
if [ ! -f "package.json" ]; then
    echo "❌ Backend package.json not found"
    exit 1
fi

npm install
if [ $? -ne 0 ]; then
    echo "❌ Backend npm install failed"
    exit 1
fi
echo "✅ Backend dependencies installed"

# 2. Frontend setup
echo ""
echo "2️⃣ Setting up frontend dependencies..."
cd ../client
if [ ! -f "package.json" ]; then
    echo "❌ Frontend package.json not found"
    exit 1
fi

npm install
if [ $? -ne 0 ]; then
    echo "❌ Frontend npm install failed"
    exit 1
fi
echo "✅ Frontend dependencies installed"

# 3. Smart contracts setup
echo ""
echo "3️⃣ Building smart contracts..."
cd ../programe
if command -v anchor &> /dev/null; then
    anchor build
    if [ $? -eq 0 ]; then
        echo "✅ Smart contracts built successfully"
    else
        echo "⚠️ Smart contract build failed (you can continue without this)"
    fi
else
    echo "⚠️ Anchor not found - skipping smart contract build"
    echo "   Install Anchor from: https://www.anchor-lang.com/docs/installation"
fi

# 4. Create environment file templates
echo ""
echo "4️⃣ Creating environment file templates..."
cd ..

# Backend .env template
if [ ! -f "backend/.env" ]; then
    cat > backend/.env << EOF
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
EOF
    echo "✅ Created backend/.env template"
else
    echo "ℹ️ Backend .env already exists"
fi

# Frontend .env.local template
if [ ! -f "client/.env.local" ]; then
    cat > client/.env.local << EOF
NEXT_PUBLIC_BACKEND_URL=http://localhost:5000
NEXT_PUBLIC_SOLANA_RPC=https://api.devnet.solana.com
EOF
    echo "✅ Created client/.env.local template"
else
    echo "ℹ️ Frontend .env.local already exists"
fi

echo ""
echo "🎉 Setup Complete!"
echo ""
echo "📝 Next Steps:"
echo "1. Edit backend/.env with your API keys:"
echo "   - OpenAI API key (for DALL-E 3)"
echo "   - Pinata API keys (for IPFS)"
echo "   - MongoDB URI (if using cloud)"
echo ""
echo "2. Start the services:"
echo "   Terminal 1: cd backend && npm run marketplace"
echo "   Terminal 2: cd client && npm run dev"
echo ""
echo "3. Visit the AI Mint page:"
echo "   http://localhost:3000/ai-mint"
echo ""
echo "4. Run tests to verify everything works:"
echo "   cd backend && npm test"
echo ""
echo "📖 For detailed instructions, see AI_NFT_SETUP_GUIDE.md"
echo ""
echo "🚀 Happy minting!"