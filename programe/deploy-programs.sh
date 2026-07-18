#!/bin/bash
# deploy-programs.sh - Smart deployment script for Anchor programs

echo "🚀 Solana Program Deployment Script"
echo "==================================="
echo ""

# Check if we're in the right directory
if [ ! -f "Anchor.toml" ]; then
    echo "❌ Please run this script from the programe directory"
    exit 1
fi

echo "📊 Checking Solana configuration..."
solana config get

echo ""
echo "💰 Checking wallet balance..."
BALANCE=$(solana balance)
echo "Current balance: $BALANCE"

# Check if balance is sufficient (minimum 5 SOL for deployment)
BALANCE_NUM=$(echo $BALANCE | cut -d' ' -f1)
if (( $(echo "$BALANCE_NUM < 5" | bc -l) )); then
    echo "⚠️ Low balance detected. You may need to airdrop some SOL:"
    echo "   solana airdrop 5"
    read -p "Continue anyway? (y/N): " -n 1 -r
    echo
    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
        exit 1
    fi
fi

echo ""
echo "🔨 Building programs first..."
anchor build

if [ $? -ne 0 ]; then
    echo "❌ Build failed. Please fix compilation errors first."
    exit 1
fi

echo ""
echo "📦 Checking built programs..."
if [ ! -f "target/deploy/nft_marketplace.so" ]; then
    echo "❌ nft_marketplace.so not found in target/deploy/"
    exit 1
fi

if [ ! -f "target/deploy/snp_arena.so" ]; then
    echo "❌ snp_arena.so not found in target/deploy/"
    exit 1
fi

echo "✅ Both programs built successfully"

echo ""
echo "🔍 Checking existing program accounts..."

# Get program IDs from Anchor.toml
NFT_MARKETPLACE_ID=$(grep -A 10 "\[programs.devnet\]" Anchor.toml | grep "nft_marketplace" | cut -d'"' -f2)
SNP_ARENA_ID=$(grep -A 10 "\[programs.devnet\]" Anchor.toml | grep "snp_arena" | cut -d'"' -f2)

echo "NFT Marketplace ID: $NFT_MARKETPLACE_ID"
echo "SNP Arena ID: $SNP_ARENA_ID"

# Check if programs exist on-chain
echo ""
echo "📡 Checking on-chain program accounts..."

NFT_ACCOUNT_INFO=$(solana account $NFT_MARKETPLACE_ID 2>/dev/null)
SNP_ACCOUNT_INFO=$(solana account $SNP_ARENA_ID 2>/dev/null)

if [ $? -eq 0 ]; then
    echo "ℹ️ Programs already exist on-chain. This will be an upgrade."
else
    echo "ℹ️ Programs don't exist yet. This will be a fresh deployment."
fi

echo ""
echo "🚀 Starting deployment..."

# Try to deploy with buffer account approach for large programs
echo "Attempting deployment with Anchor..."

# Method 1: Standard anchor deploy
anchor deploy

if [ $? -eq 0 ]; then
    echo "✅ Deployment successful!"
else
    echo ""
    echo "⚠️ Standard deployment failed. Trying alternative approach..."
    
    # Method 2: Deploy individual programs with solana program deploy
    echo ""
    echo "📦 Deploying nft_marketplace individually..."
    solana program deploy target/deploy/nft_marketplace.so --program-id $NFT_MARKETPLACE_ID
    
    if [ $? -eq 0 ]; then
        echo "✅ nft_marketplace deployed successfully"
    else
        echo "❌ nft_marketplace deployment failed"
        
        # Method 3: Close existing account and redeploy
        echo ""
        echo "🔄 Trying to close and redeploy nft_marketplace..."
        
        # Generate a new program keypair
        echo "Generating new program keypair..."
        solana-keygen new -o ./new-nft-marketplace-keypair.json --no-bip39-passphrase
        NEW_NFT_ID=$(solana-keygen pubkey ./new-nft-marketplace-keypair.json)
        
        echo "New NFT Marketplace ID: $NEW_NFT_ID"
        
        # Deploy with new keypair
        solana program deploy target/deploy/nft_marketplace.so --program-id ./new-nft-marketplace-keypair.json
        
        if [ $? -eq 0 ]; then
            echo "✅ nft_marketplace deployed with new ID: $NEW_NFT_ID"
            echo ""
            echo "🔧 Update your Anchor.toml with the new program ID:"
            echo "   nft_marketplace = \"$NEW_NFT_ID\""
        else
            echo "❌ All deployment methods failed for nft_marketplace"
        fi
    fi
    
    echo ""
    echo "📦 Deploying snp_arena individually..."
    solana program deploy target/deploy/snp_arena.so --program-id $SNP_ARENA_ID
    
    if [ $? -eq 0 ]; then
        echo "✅ snp_arena deployed successfully"
    else
        echo "❌ snp_arena deployment failed"
        
        # Method 3: Close existing account and redeploy
        echo ""
        echo "🔄 Trying to close and redeploy snp_arena..."
        
        # Generate a new program keypair
        echo "Generating new program keypair..."
        solana-keygen new -o ./new-snp-arena-keypair.json --no-bip39-passphrase
        NEW_SNP_ID=$(solana-keygen pubkey ./new-snp-arena-keypair.json)
        
        echo "New SNP Arena ID: $NEW_SNP_ID"
        
        # Deploy with new keypair
        solana program deploy target/deploy/snp_arena.so --program-id ./new-snp-arena-keypair.json
        
        if [ $? -eq 0 ]; then
            echo "✅ snp_arena deployed with new ID: $NEW_SNP_ID"
            echo ""
            echo "🔧 Update your Anchor.toml with the new program ID:"
            echo "   snp_arena = \"$NEW_SNP_ID\""
        else
            echo "❌ All deployment methods failed for snp_arena"
        fi
    fi
fi

echo ""
echo "📋 Final deployment status:"
echo "=========================="

# Verify deployments
if solana account $NFT_MARKETPLACE_ID >/dev/null 2>&1; then
    echo "✅ nft_marketplace: Deployed and accessible"
else
    echo "❌ nft_marketplace: Not found on-chain"
fi

if solana account $SNP_ARENA_ID >/dev/null 2>&1; then
    echo "✅ snp_arena: Deployed and accessible"
else
    echo "❌ snp_arena: Not found on-chain"
fi

echo ""
echo "🎉 Deployment process completed!"
echo ""
echo "Next steps:"
echo "1. If any program IDs changed, update Anchor.toml"
echo "2. Update your frontend/backend with the new program IDs"
echo "3. Test the programs with anchor test"
echo ""