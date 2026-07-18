# Ubuntu Setup Guide for Solana NFT Marketplace

## Prerequisites

### 1. Install Node.js and npm
```bash
# Update system packages
sudo apt update

# Install Node.js 18 or later
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs

# Verify installation
node --version
npm --version
```

### 2. Install Rust and Cargo
```bash
# Install Rust
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
source ~/.cargo/env

# Verify installation
rustc --version
cargo --version
```

### 3. Install Solana CLI
```bash
# Install Solana CLI
sh -c "$(curl -sSfL https://release.solana.com/v1.17.0/install)"

# Add to PATH (add to ~/.bashrc or ~/.zshrc)
export PATH="/home/$USER/.local/share/solana/install/active_release/bin:$PATH"

# Reload shell or run:
source ~/.bashrc

# Verify installation
solana --version
```

### 4. Install Anchor Framework
```bash
# Install avm (Anchor Version Manager)
cargo install --git https://github.com/coral-xyz/anchor avm --locked --force

# Install latest Anchor version
avm install latest
avm use latest

# Verify installation
anchor --version
```

## Project Transfer and Setup

### 1. Transfer Project Files
```bash
# If using scp from Windows to Ubuntu:
# scp -r "c:\Market place\Download solana-nft-marketplace111111" username@ubuntu-ip:/home/username/

# Or use Git if you have it in a repository:
# git clone <your-repo-url>
```

### 2. Navigate to Project Directory
```bash
cd /path/to/solana-nft-marketplace111111
```

### 3. Install Dependencies

#### Install Root Dependencies
```bash
npm install
```

#### Install Frontend Dependencies
```bash
cd client
npm install
cd ..
```

#### Install Backend Dependencies
```bash
cd backend
npm install
cd ..
```

#### Build Solana Program
```bash
cd programe
anchor build
cd ..
```

## Configuration Setup

### 1. Create Environment Files

#### Frontend Environment (.env.local)
```bash
cd client
cp .env.local.example .env.local
# Edit with your configuration
nano .env.local
```

#### Backend Environment (.env)
```bash
cd backend
cp .env.example .env
# Edit with your configuration
nano .env
```

### 2. Solana Configuration
```bash
# Set Solana cluster (devnet/testnet/mainnet)
solana config set --url devnet

# Create or import wallet
solana-keygen new --outfile ~/.config/solana/id.json
# OR import existing wallet:
# solana-keygen recover 'prompt:' --outfile ~/.config/solana/id.json

# Get some SOL for testing (devnet only)
solana airdrop 2
```

### 3. Deploy Solana Program (if needed)
```bash
cd programe
anchor deploy
cd ..
```

## Running the Application

### 1. Start Backend Server
```bash
cd backend
npm start
# Backend will run on http://localhost:3001
```

### 2. Start Frontend (in new terminal)
```bash
cd client
npm run dev
# Frontend will run on http://localhost:3000
```

### 3. Access the Application
Open your browser and navigate to: `http://localhost:3000`

## Troubleshooting

### Common Issues and Solutions

#### 1. Permission Issues
```bash
# Fix npm permissions
sudo chown -R $(whoami) ~/.npm
sudo chown -R $(whoami) /usr/local/lib/node_modules
```

#### 2. Anchor Build Issues
```bash
# Clear Anchor cache
anchor clean
anchor build
```

#### 3. Solana Connection Issues
```bash
# Check Solana config
solana config get

# Test connection
solana cluster-version
```

#### 4. Node Version Issues
```bash
# Use Node Version Manager if needed
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.39.0/install.sh | bash
source ~/.bashrc
nvm install 18
nvm use 18
```

## Development Commands

### Frontend Development
```bash
cd client
npm run dev          # Start development server
npm run build        # Build for production
npm run start        # Start production server
npm run lint         # Run ESLint
```

### Backend Development
```bash
cd backend
npm start            # Start server
npm run dev          # Start with nodemon (auto-restart)
```

### Solana Program Development
```bash
cd programe
anchor build         # Build program
anchor test          # Run tests
anchor deploy        # Deploy to configured cluster
```

## Security Notes

1. **Never commit private keys** to version control
2. Use **environment variables** for sensitive configuration
3. Keep your **Solana wallet secure**
4. Use **devnet/testnet** for development
5. **Audit smart contracts** before mainnet deployment

## Support

If you encounter issues:
1. Check the console for error messages
2. Verify all dependencies are installed correctly
3. Ensure Solana cluster is accessible
4. Check firewall settings for local development ports

## Additional Resources

- [Solana Documentation](https://docs.solana.com/)
- [Anchor Framework Guide](https://anchor-lang.com/)
- [Next.js Documentation](https://nextjs.org/docs)
- [Node.js Ubuntu Installation](https://nodejs.org/en/download/package-manager/)