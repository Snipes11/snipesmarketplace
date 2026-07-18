const express = require('express');
const cors = require('cors');
const { Connection, PublicKey } = require('@solana/web3.js');
const nacl = require('tweetnacl');
// SNPArenaManager is client-side only - not needed in backend
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json());

// Oracle configuration
const ORACLE_PRIVATE_KEY = process.env.ORACLE_PRIVATE_KEY; // Ed25519 private key (64 bytes hex)
const ORACLE_PUBLIC_KEY = nacl.sign.keyPair.fromSecretKey(
  Buffer.from(ORACLE_PRIVATE_KEY, 'hex')
).publicKey;

// Solana connection
const connection = new Connection(process.env.SOLANA_RPC_URL || 'https://api.devnet.solana.com');

// In-memory game sessions (use Redis in production)
const gameSessions = new Map();
const battleResults = new Map();

/**
 * Game session management
 */
class GameSession {
  constructor(battleId, player1, player2, stake1, stake2) {
    this.battleId = battleId;
    this.player1 = player1;
    this.player2 = player2;
    this.stake1 = stake1;
    this.stake2 = stake2;
    this.status = 'waiting'; // waiting, active, completed
    this.startTime = Date.now();
    this.moves = [];
    this.currentTurn = player1;
    this.gameState = this.initializeGameState();
  }

  initializeGameState() {
    return {
      player1: {
        health: 100,
        energy: 50,
        attack: 25,
        defense: 15,
        special: 0
      },
      player2: {
        health: 100,
        energy: 50,
        attack: 25,
        defense: 15,
        special: 0
      },
      round: 1,
      maxRounds: 10
    };
  }

  processMove(player, moveType, target = null) {
    if (this.currentTurn !== player || this.status !== 'active') {
      throw new Error('Invalid turn or game not active');
    }

    const attacker = player === this.player1 ? 'player1' : 'player2';
    const defender = attacker === 'player1' ? 'player2' : 'player1';

    let damage = 0;
    let energyCost = 0;

    switch (moveType) {
      case 'attack':
        damage = Math.max(1, this.gameState[attacker].attack - this.gameState[defender].defense);
        energyCost = 10;
        break;
      case 'heavy_attack':
        damage = Math.max(1, (this.gameState[attacker].attack * 1.5) - this.gameState[defender].defense);
        energyCost = 20;
        break;
      case 'defend':
        this.gameState[attacker].defense += 5;
        energyCost = 5;
        break;
      case 'special':
        if (this.gameState[attacker].special >= 50) {
          damage = this.gameState[attacker].attack * 2;
          this.gameState[attacker].special = 0;
        } else {
          throw new Error('Insufficient special energy');
        }
        energyCost = 0;
        break;
      default:
        throw new Error('Invalid move type');
    }

    // Check energy requirement
    if (this.gameState[attacker].energy < energyCost) {
      throw new Error('Insufficient energy');
    }

    // Apply damage and energy cost
    this.gameState[defender].health = Math.max(0, this.gameState[defender].health - damage);
    this.gameState[attacker].energy = Math.max(0, this.gameState[attacker].energy - energyCost);
    this.gameState[attacker].special = Math.min(100, this.gameState[attacker].special + 10);

    // Record move
    this.moves.push({
      player,
      moveType,
      damage,
      energyCost,
      timestamp: Date.now(),
      gameState: JSON.parse(JSON.stringify(this.gameState))
    });

    // Check win condition
    if (this.gameState[defender].health <= 0) {
      this.status = 'completed';
      this.winner = player;
      this.endTime = Date.now();
      return this.getGameResult();
    }

    // Check round limit
    if (this.moves.length >= this.gameState.maxRounds * 2) {
      this.status = 'completed';
      // Determine winner by remaining health
      if (this.gameState.player1.health > this.gameState.player2.health) {
        this.winner = this.player1;
      } else if (this.gameState.player2.health > this.gameState.player1.health) {
        this.winner = this.player2;
      } else {
        // Tie - winner is determined by higher initial stake
        this.winner = this.stake1 >= this.stake2 ? this.player1 : this.player2;
      }
      this.endTime = Date.now();
      return this.getGameResult();
    }

    // Switch turns
    this.currentTurn = this.currentTurn === this.player1 ? this.player2 : this.player1;
    this.gameState.round = Math.floor(this.moves.length / 2) + 1;

    // Regenerate energy each turn
    this.gameState.player1.energy = Math.min(50, this.gameState.player1.energy + 5);
    this.gameState.player2.energy = Math.min(50, this.gameState.player2.energy + 5);

    return {
      success: true,
      gameState: this.gameState,
      currentTurn: this.currentTurn,
      lastMove: this.moves[this.moves.length - 1]
    };
  }

  getGameResult() {
    return {
      battleId: this.battleId,
      winner: this.winner,
      loser: this.winner === this.player1 ? this.player2 : this.player1,
      duration: this.endTime - this.startTime,
      totalMoves: this.moves.length,
      finalState: this.gameState,
      prizeAmount: this.stake1 + this.stake2 + (5 * Math.pow(10, 6) * 2) // Stakes + entry fees
    };
  }
}

/**
 * API Routes
 */

// Health check
app.get('/health', (req, res) => {
  res.json({ 
    status: 'healthy', 
    timestamp: Date.now(),
    oraclePublicKey: Buffer.from(ORACLE_PUBLIC_KEY).toString('hex')
  });
});

// Initialize game session when battle is joined
app.post('/api/game/initialize', async (req, res) => {
  try {
    const { battleId, player1, player2, stake1, stake2 } = req.body;

    if (!battleId || !player1 || !player2) {
      return res.status(400).json({ error: 'Missing required parameters' });
    }

    const session = new GameSession(battleId, player1, player2, stake1, stake2);
    session.status = 'active';
    gameSessions.set(battleId, session);

    res.json({
      success: true,
      battleId,
      gameState: session.gameState,
      currentTurn: session.currentTurn
    });
  } catch (error) {
    console.error('Error initializing game:', error);
    res.status(500).json({ error: error.message });
  }
});

// Make a move in the game
app.post('/api/game/move', async (req, res) => {
  try {
    const { battleId, player, moveType, signature } = req.body;

    if (!battleId || !player || !moveType) {
      return res.status(400).json({ error: 'Missing required parameters' });
    }

    const session = gameSessions.get(battleId);
    if (!session) {
      return res.status(404).json({ error: 'Game session not found' });
    }

    // Verify player signature (optional but recommended)
    // const message = `${battleId}:${player}:${moveType}:${Date.now()}`;
    // Verify signature here if implementing client-side move signing

    const result = session.processMove(player, moveType);

    // If game is completed, prepare oracle signature
    if (session.status === 'completed') {
      const gameResult = session.getGameResult();
      const signedResult = await signGameResult(gameResult);
      battleResults.set(battleId, signedResult);
      
      res.json({
        success: true,
        gameCompleted: true,
        result: gameResult,
        oracleSignature: signedResult
      });
    } else {
      res.json({
        success: true,
        gameCompleted: false,
        ...result
      });
    }
  } catch (error) {
    console.error('Error processing move:', error);
    res.status(400).json({ error: error.message });
  }
});

// Get game state
app.get('/api/game/:battleId/state', (req, res) => {
  try {
    const { battleId } = req.params;
    const session = gameSessions.get(battleId);

    if (!session) {
      return res.status(404).json({ error: 'Game session not found' });
    }

    res.json({
      battleId,
      status: session.status,
      gameState: session.gameState,
      currentTurn: session.currentTurn,
      moves: session.moves.slice(-5), // Last 5 moves
      winner: session.winner || null
    });
  } catch (error) {
    console.error('Error getting game state:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get signed game result for blockchain settlement
app.get('/api/game/:battleId/result', (req, res) => {
  try {
    const { battleId } = req.params;
    const result = battleResults.get(battleId);

    if (!result) {
      return res.status(404).json({ error: 'Battle result not found or game not completed' });
    }

    res.json(result);
  } catch (error) {
    console.error('Error getting battle result:', error);
    res.status(500).json({ error: error.message });
  }
});

// Admin endpoint to end game (emergency)
app.post('/api/admin/end-game', async (req, res) => {
  try {
    const { battleId, winner, adminKey } = req.body;

    // Verify admin key (implement proper admin authentication)
    if (adminKey !== process.env.ADMIN_KEY) {
      return res.status(403).json({ error: 'Unauthorized' });
    }

    const session = gameSessions.get(battleId);
    if (!session) {
      return res.status(404).json({ error: 'Game session not found' });
    }

    session.status = 'completed';
    session.winner = winner;
    session.endTime = Date.now();

    const gameResult = session.getGameResult();
    const signedResult = await signGameResult(gameResult);
    battleResults.set(battleId, signedResult);

    res.json({
      success: true,
      result: gameResult,
      oracleSignature: signedResult
    });
  } catch (error) {
    console.error('Error ending game:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * Oracle signature functions
 */
async function signGameResult(gameResult) {
  try {
    // Create deterministic message for blockchain verification
    const message = JSON.stringify({
      program: "snp_arena",
      battle: gameResult.battleId,
      winner: gameResult.winner,
      loser: gameResult.loser,
      duration: gameResult.duration,
      timestamp: Math.floor(Date.now() / 1000),
      totalMoves: gameResult.totalMoves,
      prizeAmount: gameResult.prizeAmount
    });

    const messageBuffer = Buffer.from(message);
    const signature = nacl.sign.detached(messageBuffer, Buffer.from(ORACLE_PRIVATE_KEY, 'hex'));

    return {
      gameResult,
      message: messageBuffer.toString('hex'),
      signature: Buffer.from(signature).toString('hex'),
      oraclePublicKey: Buffer.from(ORACLE_PUBLIC_KEY).toString('hex'),
      timestamp: Date.now()
    };
  } catch (error) {
    console.error('Error signing game result:', error);
    throw error;
  }
}

// Cleanup old sessions periodically
setInterval(() => {
  const now = Date.now();
  const maxAge = 24 * 60 * 60 * 1000; // 24 hours

  for (const [battleId, session] of gameSessions.entries()) {
    if (now - session.startTime > maxAge) {
      gameSessions.delete(battleId);
      battleResults.delete(battleId);
    }
  }
}, 60 * 60 * 1000); // Run every hour

// Start server
app.listen(PORT, () => {
  console.log(`SNP Arena Oracle Server running on port ${PORT}`);
  console.log(`Oracle Public Key: ${Buffer.from(ORACLE_PUBLIC_KEY).toString('hex')}`);
});

module.exports = app;