#!/bin/bash

# SNP Arena Setup Script
echo "🎮 Setting up SNP Arena..."

# Check prerequisites
echo "📋 Checking prerequisites..."

# Check Node.js
if ! command -v node &> /dev/null; then
    echo "❌ Node.js not found. Please install Node.js 18+ first."
    exit 1
fi

NODE_VERSION=$(node -v | cut -d'v' -f2)
echo "✅ Node.js version: $NODE_VERSION"

# Check if in project root
if [ ! -f "package.json" ] || [ ! -d "client" ] || [ ! -d "backend" ]; then
    echo "❌ Please run this script from the project root directory"
    exit 1
fi

echo "✅ Project structure verified"

# Generate oracle keypair if .env doesn't exist
if [ ! -f ".env" ]; then
    echo "🔐 Generating oracle keypair..."
    cp .env.example .env
    
    # Generate keypair using Node.js
    node -e "
    const nacl = require('tweetnacl') || require('./node_modules/tweetnacl');
    const kp = nacl.sign.keyPair();
    const fs = require('fs');
    
    let envContent = fs.readFileSync('.env', 'utf8');
    envContent = envContent.replace('your_oracle_ed25519_private_key_64_bytes_hex', Buffer.from(kp.secretKey).toString('hex'));
    envContent = envContent.replace('your_oracle_ed25519_public_key_32_bytes_hex', Buffer.from(kp.publicKey).toString('hex'));
    envContent = envContent.replace('your_secure_admin_key_here', Math.random().toString(36).substring(2, 15));
    
    fs.writeFileSync('.env', envContent);
    console.log('✅ Oracle keypair generated and saved to .env');
    " 2>/dev/null || echo "⚠️ Please install tweetnacl and manually generate oracle keypair"
else
    echo "✅ Environment file already exists"
fi

# Install backend dependencies
echo "📦 Installing backend dependencies..."
cd backend
if npm install; then
    echo "✅ Backend dependencies installed"
else
    echo "❌ Failed to install backend dependencies"
    exit 1
fi
cd ..

# Install frontend dependencies  
echo "📦 Installing frontend dependencies..."
cd client
if npm install; then
    echo "✅ Frontend dependencies installed"
else
    echo "❌ Failed to install frontend dependencies"
    exit 1
fi
cd ..

# Create startup scripts
echo "📝 Creating startup scripts..."

# Backend startup script
cat > start-backend.sh << 'EOF'
#!/bin/bash
echo "🚀 Starting SNP Arena Oracle Server..."
cd backend
npm run dev
EOF

# Frontend startup script
cat > start-frontend.sh << 'EOF'
#!/bin/bash
echo "🚀 Starting SNP Arena Frontend..."
cd client
npm run dev
EOF

# Make scripts executable
chmod +x start-backend.sh start-frontend.sh

# Development startup script
cat > start-dev.sh << 'EOF'
#!/bin/bash
echo "🚀 Starting SNP Arena Development Environment..."

# Function to cleanup background processes
cleanup() {
    echo "🛑 Shutting down services..."
    kill $(jobs -p) 2>/dev/null
    exit 0
}

# Set trap to cleanup on script exit
trap cleanup EXIT INT TERM

# Start backend in background
echo "🔧 Starting Oracle Server..."
cd backend && npm run dev &
BACKEND_PID=$!

# Wait a moment for backend to start
sleep 3

# Start frontend in background
echo "🎨 Starting Frontend..."
cd ../client && npm run dev &
FRONTEND_PID=$!

echo ""
echo "✅ SNP Arena is starting up!"
echo "🔧 Oracle Server: http://localhost:3001"
echo "🎨 Frontend: http://localhost:3000"
echo "📚 Setup Guide: SNP_ARENA_SETUP.md"
echo ""
echo "Press Ctrl+C to stop all services"

# Wait for background processes
wait
EOF

chmod +x start-dev.sh

echo ""
echo "🎉 SNP Arena setup complete!"
echo ""
echo "📋 Next Steps:"
echo "1. Review and update .env file with your configuration"
echo "2. Deploy the Solana program: cd programe && anchor deploy"
echo "3. Update SNP_ARENA_PROGRAM_ID in .env with deployed program ID"
echo "4. Start development: ./start-dev.sh"
echo ""
echo "📚 Full setup guide: SNP_ARENA_SETUP.md"
echo "🎮 Have fun battling in SNP Arena!"