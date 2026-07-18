# Solana NFT Marketplace README# Solana NFT Marketplace

A decentralized NFT marketplace built on Solana with Metaplex, featuring free listings, lazy minting, 1.5%-2% seller fees, creator royalties, and token-based discounts.

## Setup Instructions

1. *Smart Contract*:
   - Navigate to /program.
   - Install Anchor: cargo install --git https://github.com/coral-xyz/anchor anchor-cli --locked.
   - Build: anchor build.
   - Deploy: anchor deploy --provider.cluster devnet.
   - Update program_id in lib.rs and Anchor.toml.

2. *Backend*:
   - Navigate to /backend.
   - Install dependencies: npm install.
   - Set up .env with SOLANA_RPC_URL and ADMIN_WALLET.
   - Start server: npm start.

3. *Frontend*:
   - Navigate to /client.
   - Install dependencies: npm install.
   - Set up .env.local with NEXT_PUBLIC_SOLANA_RPC_URL and NEXT_PUBLIC_ADMIN_WALLET.
   - Run: npm run dev.

## Features
- Free NFT listings
- Lazy minting with Metaplex
- 1.5%-2% seller fees
- Creator royalties (5%)
- Token-based discounts (0.5%)
- Responsive UI with wallet integration

## Requirements
- Node.js 18.x
- Rust and Anchor CLI
- Solana CLI
- A Solana wallet with Devnet SOL