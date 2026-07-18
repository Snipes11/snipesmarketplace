#!/bin/bash
# deploy-gaming.sh - Script to deploy the Solana gaming programs

echo "🎮 Starting Solana Gaming Program Deployment..."

# Check if Anchor CLI is installed
if ! command -v anchor &> /dev/null; then
    echo "❌ Anchor CLI not found. Please install Anchor first."
    echo "Visit: https://book.anchor-lang.com/getting_started/installation.html"
    exit 1
fi

# Check if Solana CLI is installed
if ! command -v solana &> /dev/null; then
    echo "❌ Solana CLI not found. Please install Solana CLI first."
    echo "Visit: https://docs.solana.com/cli/install-solana-cli-tools"
    exit 1
fi

# Set Solana cluster
echo "🌐 Setting Solana cluster to devnet..."
solana config set --url devnet

# Check wallet balance
echo "💰 Checking wallet balance..."
BALANCE=$(solana balance)
echo "Current balance: $BALANCE"

if [[ "$BALANCE" == "0 SOL" ]]; then
    echo "💸 Airdropping SOL for deployment..."
    solana airdrop 2
    sleep 5
fi

# Build the program
echo "🔨 Building the program..."
anchor build

if [ $? -ne 0 ]; then
    echo "❌ Build failed!"
    exit 1
fi

# Deploy the program
echo "🚀 Deploying the program to devnet..."
anchor deploy

if [ $? -ne 0 ]; then
    echo "❌ Deployment failed!"
    exit 1
fi

# Get the program ID
PROGRAM_ID=$(solana address -k target/deploy/nft_marketplace-keypair.json)
echo "📋 Program deployed successfully!"
echo "Program ID: $PROGRAM_ID"

# Update the program ID in lib.rs
echo "📝 Updating program ID in lib.rs..."
sed -i "s/declare_id!(\".*\")/declare_id!(\"$PROGRAM_ID\")/" src/lib.rs

# Update Anchor.toml
echo "📝 Updating Anchor.toml with program ID..."
sed -i "s/nft_marketplace = \".*\"/nft_marketplace = \"$PROGRAM_ID\"/" Anchor.toml

# Rebuild with correct program ID
echo "🔨 Rebuilding with correct program ID..."
anchor build

# Redeploy with correct program ID
echo "🚀 Redeploying with correct program ID..."
anchor deploy

echo "✅ Gaming program deployment complete!"
echo ""
echo "🎯 Next Steps:"
echo "1. Update your frontend client with the new program ID: $PROGRAM_ID"
echo "2. Update environment variables with the program ID"
echo "3. Test the gaming functions using the provided test suite"
echo ""
echo "🧪 To run tests:"
echo "anchor test"
echo ""
echo "📊 To verify deployment:"
echo "solana program show $PROGRAM_ID"