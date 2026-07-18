#!/bin/bash

# Ubuntu Setup Script for Solana NFT Marketplace
# Run with: chmod +x setup-ubuntu.sh && ./setup-ubuntu.sh

set -e

echo "🚀 Setting up Solana NFT Marketplace on Ubuntu..."

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Function to print colored output
print_status() {
    echo -e "${GREEN}[INFO]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Check if running on Ubuntu
if ! command -v apt &> /dev/null; then
    print_error "This script is designed for Ubuntu/Debian systems with apt package manager."
    exit 1
fi

print_status "Updating system packages..."
sudo apt update

# Install Node.js 18
print_status "Installing Node.js 18..."
if ! command -v node &> /dev/null; then
    curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
    sudo apt-get install -y nodejs
    print_status "Node.js installed: $(node --version)"
else
    print_status "Node.js already installed: $(node --version)"
fi

# Install Rust
print_status "Installing Rust..."
if ! command -v rustc &> /dev/null; then
    curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh -s -- -y
    source ~/.cargo/env
    print_status "Rust installed: $(rustc --version)"
else
    print_status "Rust already installed: $(rustc --version)"
fi

# Install Solana CLI
print_status "Installing Solana CLI..."
if ! command -v solana &> /dev/null; then
    sh -c "$(curl -sSfL https://release.solana.com/v1.17.0/install)"
    
    # Add to PATH
    export PATH="/home/$USER/.local/share/solana/install/active_release/bin:$PATH"
    
    # Add to bashrc for future sessions
    echo 'export PATH="/home/$USER/.local/share/solana/install/active_release/bin:$PATH"' >> ~/.bashrc
    
    print_status "Solana CLI installed: $(solana --version)"
else
    print_status "Solana CLI already installed: $(solana --version)"
fi

# Install Anchor
print_status "Installing Anchor Framework..."
if ! command -v anchor &> /dev/null; then
    cargo install --git https://github.com/coral-xyz/anchor avm --locked --force
    avm install latest
    avm use latest
    print_status "Anchor installed: $(anchor --version)"
else
    print_status "Anchor already installed: $(anchor --version)"
fi

# Install project dependencies
print_status "Installing project dependencies..."

# Root dependencies
if [ -f "package.json" ]; then
    print_status "Installing root dependencies..."
    npm install
fi

# Frontend dependencies
if [ -d "client" ] && [ -f "client/package.json" ]; then
    print_status "Installing frontend dependencies..."
    cd client
    npm install
    cd ..
fi

# Backend dependencies
if [ -d "backend" ] && [ -f "backend/package.json" ]; then
    print_status "Installing backend dependencies..."
    cd backend
    npm install
    cd ..
fi

# Setup Solana configuration
print_status "Setting up Solana configuration..."
solana config set --url devnet

# Create wallet if it doesn't exist
WALLET_PATH="$HOME/.config/solana/id.json"
if [ ! -f "$WALLET_PATH" ]; then
    print_warning "Creating new Solana wallet at $WALLET_PATH"
    print_warning "Please save your seed phrase securely!"
    solana-keygen new --outfile "$WALLET_PATH"
    
    print_status "Getting devnet SOL for testing..."
    solana airdrop 2
else
    print_status "Solana wallet already exists at $WALLET_PATH"
fi

# Build Solana program
if [ -d "programe" ] && [ -f "programe/Anchor.toml" ]; then
    print_status "Building Solana program..."
    cd programe
    anchor build
    cd ..
fi

# Create environment files from examples
print_status "Setting up environment files..."

# Frontend environment
if [ -d "client" ] && [ ! -f "client/.env.local" ]; then
    if [ -f "client/.env.local.example" ]; then
        cp client/.env.local.example client/.env.local
        print_status "Created client/.env.local from example"
    fi
fi

# Backend environment
if [ -d "backend" ] && [ ! -f "backend/.env" ]; then
    if [ -f "backend/.env.example" ]; then
        cp backend/.env.example backend/.env
        print_status "Created backend/.env from example"
    fi
fi

print_status "Setup completed successfully! 🎉"
echo
echo "Next steps:"
echo "1. Edit environment files:"
echo "   - client/.env.local"
echo "   - backend/.env"
echo
echo "2. Start the backend server:"
echo "   cd backend && npm start"
echo
echo "3. Start the frontend (in new terminal):"
echo "   cd client && npm run dev"
echo
echo "4. Access your marketplace at: http://localhost:3000"
echo
print_warning "Don't forget to save your wallet seed phrase securely!"