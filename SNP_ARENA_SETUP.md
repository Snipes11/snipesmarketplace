# SNP Arena - Complete Setup Guide

## Overview
SNP Arena is a blockchain-based battle game built on Solana where players stake SNP tokens to battle each other. The system includes:

- **Frontend**: Next.js React application with real-time game interface
- **Backend**: Oracle server for secure game result verification
- **Smart Contract**: Solana program handling token staking and battle settlement
- **Game Engine**: Turn-based battle system with multiple move types

## Architecture

### 1. Smart Contract (Rust/Anchor)
- Player registration and stats management
- Battle creation with token staking (minimum 75 SNP)
- Battle joining with matching/higher stakes
- Oracle-verified battle settlement with winner-takes-all rewards
- On-chain leaderboard with top 50 players

### 2. Oracle Server (Node.js/Express)
- Ed25519 signature verification for tamper-proof results
- Real-time game session management
- Turn-based battle mechanics (attack, defend, special moves)
- Automatic game result signing for blockchain settlement

### 3. Frontend (Next.js/React)
- Wallet integration with Solana wallet adapter
- Real-time battle interface with health/energy bars
- Battle creation and joining system
- Leaderboard and player statistics
- Audio effects and game feedback

## Setup Instructions

### Prerequisites
- Node.js 18+ and npm/yarn
- Rust and Solana CLI tools
- Anchor framework
- Git

### 1. Environment Setup

```bash
# Copy environment template
cp .env.example .env

# Generate Oracle Ed25519 keypair
node -e "
const nacl = require('tweetnacl');
const kp = nacl.sign.keyPair();
console.log('ORACLE_PRIVATE_KEY=' + Buffer.from(kp.secretKey).toString('hex'));
console.log('ORACLE_PUBLIC_KEY=' + Buffer.from(kp.publicKey).toString('hex'));
"
```

Update your `.env` file with:
- Generated oracle keys
- Your Solana RPC endpoint
- Program ID (after deployment)
- Secure admin key

### 2. Smart Contract Deployment

```bash
# Navigate to program directory
cd programe

# Build the program
anchor build

# Deploy to devnet
anchor deploy --provider.cluster devnet

# Copy the program ID to your .env file
# Update SNP_ARENA_PROGRAM_ID in .env
```

### 3. Backend Setup

```bash
# Navigate to backend
cd backend

# Install dependencies
npm install

# Start oracle server
npm run dev
```

The oracle server will:
- Start on port 3001 (configurable)
- Generate and log the oracle public key
- Provide game session management APIs
- Sign game results with Ed25519 for blockchain verification

### 4. Frontend Setup

```bash
# Navigate to client
cd client

# Install dependencies
npm install

# Start development server
npm run dev
```

## Game Flow

### 1. Player Registration
- One-time player registration creates PlayerStats PDA
- Tracks wins, losses, experience, level, and streaks
- Required before creating or joining battles

### 2. Battle Creation
- Player A stakes minimum 75 SNP tokens + 5 SNP entry fee
- Creates BattleState account with stake amount and timeout
- Battle appears in active battles list for others to join

### 3. Battle Joining
- Player B stakes equal or higher amount + entry fee
- Triggers game session initialization on oracle server
- Both players enter real-time battle interface

### 4. Game Mechanics
- Turn-based combat with 4 move types:
  - **Attack**: 10 energy, basic damage
  - **Heavy Attack**: 20 energy, 1.5x damage
  - **Defend**: 5 energy, increases defense
  - **Special**: 50 special energy, 2x damage
- Health: 100 HP each player
- Energy: 50 max, regenerates 5 per turn
- Special: Builds 10 per turn, consumed on special attack
- Win conditions: Reduce opponent to 0 HP or highest HP after 10 rounds

### 5. Battle Settlement
- Oracle server signs game result with Ed25519 private key
- Frontend calls end_battle with oracle signature
- Smart contract verifies signature using Ed25519Program
- Winner receives entire prize pool (both stakes + entry fees)
- Player stats and leaderboard updated on-chain

## API Endpoints

### Oracle Server (Backend)

#### GET /health
Returns server status and oracle public key

#### POST /api/game/initialize
Initialize game session when battle is joined
```json
{
  "battleId": "string",
  "player1": "pubkey",
  "player2": "pubkey", 
  "stake1": "number",
  "stake2": "number"
}
```

#### POST /api/game/move
Make a move in active game
```json
{
  "battleId": "string",
  "player": "pubkey",
  "moveType": "attack|heavy_attack|defend|special"
}
```

#### GET /api/game/:battleId/state
Get current game state

#### GET /api/game/:battleId/result
Get signed game result for blockchain settlement

#### POST /api/admin/end-game
Emergency game termination (admin only)

## Security Features

### Oracle Verification
- Ed25519 signatures prevent result tampering
- Deterministic message format ensures consistency
- Server private key must be kept secure (HSM recommended)

### Smart Contract Security
- PDA-based account derivation prevents account confusion
- Instruction sysvar verification ensures oracle signature validity
- State checks prevent double-spending and race conditions
- Timeout mechanism allows refunds for abandoned battles

### Frontend Security
- Wallet signature required for all transactions
- Input validation and sanitization
- Rate limiting on API calls
- Secure WebSocket connections for real-time updates

## Token Economics

### Battle Fees
- Minimum stake: 75 SNP tokens
- Entry fee: 5 SNP tokens per player
- Winner receives: Both stakes + both entry fees
- Platform fee: None (entry fees cover operational costs)

### Experience and Levels
- Winner EXP: 50-200 based on battle type
- Loser EXP: 15-60 based on battle type  
- Level calculation: floor(sqrt(exp / 100))
- Leaderboard ranking by experience points

### Battle Types
- **Standard**: 75+ SNP stake, 50 EXP winner
- **Ranked**: 100+ SNP stake, 100 EXP winner
- **Tournament**: 200+ SNP stake, 200 EXP winner

## Monitoring and Maintenance

### Logs and Analytics
- Battle creation and completion rates
- Average game duration and moves per game
- Player retention and engagement metrics
- Token flow and prize distribution

### Operational Tasks
- Monitor oracle server uptime and performance
- Backup and rotate oracle private keys securely  
- Update leaderboard size limits as needed
- Handle abandoned battle refunds

### Scaling Considerations
- Redis for session storage in production
- Database for detailed battle history and analytics
- CDN for static assets and game audio files
- Load balancing for multiple oracle server instances

## Troubleshooting

### Common Issues

#### "Insufficient SNP tokens" Error
- Check user's SNP token balance
- Verify token mint address matches program configuration
- Ensure associated token account exists

#### "Battle timeout not reached" on Refund
- Battles have 24-hour timeout before refund eligibility
- Check battle creation timestamp vs current time

#### Oracle Signature Verification Failed
- Verify oracle public key matches between frontend and program
- Check message format consistency
- Ensure Ed25519Program instruction is included in transaction

#### Game Session Not Found
- Sessions expire after 24 hours of inactivity
- Check battle ID format and server logs
- Verify oracle server is running and accessible

### Development Tips
- Use devnet for testing with airdropped SOL
- Monitor program logs with `solana logs` command  
- Test oracle signatures independently before integration
- Use browser developer tools to debug WebSocket connections

## Future Enhancements

### Planned Features
- Tournament brackets with multiple rounds
- Team battles (2v2, 3v3)
- Character NFT integration for stat bonuses
- Seasonal leaderboards with special rewards
- Mobile app with React Native

### Potential Improvements  
- Commit-reveal scheme for move secrecy
- Multi-signature oracle setup for decentralization
- On-chain randomness for critical hits and dodges
- Cross-chain token bridging for broader adoption

## Support and Community

- GitHub Issues: Report bugs and request features
- Discord: Real-time community support and discussions  
- Documentation: Comprehensive guides and API reference
- Developer Resources: Smart contract examples and SDK libraries

---

For technical support or partnership inquiries, contact the development team through official channels.