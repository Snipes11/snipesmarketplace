// backend/src/solana/lpChecker.js
import { Connection, PublicKey } from '@solana/web3.js';
import BN from 'bn.js';
import dotenv from 'dotenv';
dotenv.config();

const connection = new Connection(process.env.SOLANA_RPC || 'https://api.devnet.solana.com', 'confirmed');

/**
 * Read SPL token account balance (raw amount and decimals) given token account address
 * @param {string} tokenAccountAddr
 * @returns {Promise<{amount: number, uiAmount: number, decimals: number}>}
 */
export async function readTokenAccountBalance(tokenAccountAddr) {
  const pub = new PublicKey(tokenAccountAddr);
  const resp = await connection.getParsedAccountInfo(pub, 'confirmed');
  if (!resp || !resp.value) throw new Error('Token account not found: ' + tokenAccountAddr);

  const parsed = resp.value.data;
  // parsed is token account parsed data if this is an SPL token account
  // For RPC parsed account structure:
  // resp.value.data.parsed.info.tokenAmount -> {amount, decimals, uiAmount}
  try {
    const tokenAmount = resp.value.data.parsed.info.tokenAmount;
    return {
      amount: Number(tokenAmount.amount), // integer (base units)
      uiAmount: tokenAmount.uiAmount,
      decimals: tokenAmount.decimals,
    };
  } catch (err) {
    // fallback: if not parsed, try getTokenAccountBalance
    const bal = await connection.getTokenAccountBalance(pub, 'confirmed');
    return {
      amount: Number(bal.value.amount),
      uiAmount: Number(bal.value.uiAmount),
      decimals: bal.value.decimals,
    };
  }
}

/**
 * Compute LP value in SOL for a typical 2-token AMM pool (symmetric pool).
 * We need:
 *  - tokenVaultA: token account address holding token A
 *  - tokenVaultB: token account address holding token B (usually W-SOL)
 *  - info about which vault is SOL (so we can express LP value in SOL)
 *
 * For simplicity: if one of the vaults is SOL-wrapped (WSOL mint), we treat the SOL-side as canonical.
 *
 * Returns:
 *  { lpInSOL: number, tokenAAmount: number (ui), tokenBAmount: number (ui), decimalsA, decimalsB }
 *
 * NOTE: This is a simplification that works for common AMMs (Raydium, Orca). For CLMM pools (ticks), deeper parsing is needed.
 */
export async function getPoolLiquidityInSOL({ tokenVaultA, tokenVaultB, wSolMint = 'So11111111111111111111111111111111111111112' }) {
  // read both vaults
  const a = await readTokenAccountBalance(tokenVaultA);
  const b = await readTokenAccountBalance(tokenVaultB);

  // Determine which vault corresponds to WSOL by reading the owner? We cannot see mint from token account parsed easily here.
  // Let's fetch parsed data for both accounts to get mint info
  async function getMintOfAccount(accountAddr) {
    const info = await connection.getParsedAccountInfo(new PublicKey(accountAddr), 'confirmed');
    if (!info.value) throw new Error('Account not found for mint lookup: ' + accountAddr);
    try {
      const mint = info.value.data.parsed.info.mint;
      return mint;
    } catch (err) {
      // fallback undefined
      return null;
    }
  }
  const mintA = await getMintOfAccount(tokenVaultA);
  const mintB = await getMintOfAccount(tokenVaultB);

  // decide which side is SOL (WSOL)
  let solSide = null;
  if (mintA === wSolMint) solSide = 'A';
  else if (mintB === wSolMint) solSide = 'B';

  // if we found wSol side, compute LP value in SOL = 2 * solAmount (ui)
  if (solSide) {
    const solUi = solSide === 'A' ? a.uiAmount : b.uiAmount;
    const tokenUi = solSide === 'A' ? b.uiAmount : a.uiAmount;
    return {
      lpInSOL: solUi * 2, // approximate pool value in SOL
      tokenAAmount: a.uiAmount,
      tokenBAmount: b.uiAmount,
      mintA,
      mintB,
      decimalsA: a.decimals,
      decimalsB: b.decimals,
    };
  }

  // If no wSOL side, we attempt to value both sides by using prices.
  // For devnet we may not have an oracle. Return summed token UI as fallback.
  return {
    lpInSOL: (a.uiAmount + b.uiAmount), // fallback, not accurate
    tokenAAmount: a.uiAmount,
    tokenBAmount: b.uiAmount,
    mintA,
    mintB,
    decimalsA: a.decimals,
    decimalsB: b.decimals,
  };
}

/**
 * Compute percent change between lpInitial and lpNow
 */
export function computeLpChangePct(lpInitial, lpNow) {
  if (!lpInitial || lpInitial === 0) return null;
  return ((lpNow - lpInitial) / lpInitial) * 100;
}

/**
 * Detect rapid removal - if LP shrinks by thresholdPct within windowMs between two samples
 * samples param: array of {ts, lpInSOL}
 */
export function detectRapidRemoval(samples = [], thresholdPct = 15, windowMs = 60 * 1000) {
  if (!samples || samples.length < 2) return false;
  const now = Date.now();
  // find sample from windowMs ago
  let older = null;
  for (let i = samples.length - 1; i >= 0; i--) {
    if (now - samples[i].ts >= windowMs) {
      older = samples[i];
      break;
    }
  }
  if (!older) older = samples[0];
  const latest = samples[samples.length - 1];
  const pct = computeLpChangePct(older.lpInSOL, latest.lpInSOL);
  return pct !== null && pct <= -Math.abs(thresholdPct);
}

/**
 * Check concentration heuristic: if token side holders concentrated in one account - optional.
 * For now we simply return false (to be implemented using on-chain holder queries).
 */
export async function checkConcentrationHeuristic(/* tokenMint */) {
  // implement later with top-token-holders via indexer (Helius / BigTable)
  return { concentrated: false, reason: null };
}
