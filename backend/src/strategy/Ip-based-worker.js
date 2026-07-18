// backend/src/strategy/lp-based-worker.js
import { getPoolLiquidityInSOL, computeLpChangePct, detectRapidRemoval } from '../solana/lpChecker.js';
import { executeSignedTxBase64 } from '../solana/tradeExecutor.js';
import { PublicKey } from '@solana/web3.js';
import { loadKeypairFromEnv } from '../solana/wallet.js';

/**
 * startLpMonitor
 * - tradeRecord must include: { _id, userId, tokenMint, poolInfo: { tokenVaultA, tokenVaultB }, lpInitial(optional) }
 * - config includes user-configured tp_pct and sl_pct and rapidRemovalThreshold
 *
 * This function polls every pollIntervalMs, computes LP change, and calls sellCallback when conditions met.
 */
export function startLpMonitor({ tradeRecord, config = {}, pollIntervalMs = 15000, onSell }) {
  const operator = loadKeypairFromEnv();
  const poolInfo = tradeRecord.poolInfo;
  if (!poolInfo || !poolInfo.tokenVaultA || !poolInfo.tokenVaultB) {
    throw new Error('Missing poolInfo.tokenVault* in tradeRecord');
  }

  // Ensure initial LP is recorded. If not present, capture it now.
  let lpInitialPromise = (async () => {
    if (tradeRecord.lpInitial) {
      return tradeRecord.lpInitial;
    }
    const info = await getPoolLiquidityInSOL({ tokenVaultA: poolInfo.tokenVaultA, tokenVaultB: poolInfo.tokenVaultB });
    return info.lpInSOL;
  })();

  // Keep recent samples for rapid removal detection
  const samples = [];

  let running = true;

  async function loop() {
    try {
      const lpInitial = await lpInitialPromise;
      const info = await getPoolLiquidityInSOL({ tokenVaultA: poolInfo.tokenVaultA, tokenVaultB: poolInfo.tokenVaultB });
      const nowLp = info.lpInSOL;
      const ts = Date.now();
      samples.push({ ts, lpInSOL: nowLp });
      // keep last 20 samples
      if (samples.length > 100) samples.shift();

      const lpChangePct = computeLpChangePct(lpInitial, nowLp);

      // rapid removal detection
      const rapid = detectRapidRemoval(samples, config.rapidRemovalThresholdPct || 20, config.rapidWindowMs || 60 * 1000);

      // Log / notify somewhere: tradeId, lpChangePct, nowLp
      console.log(`[LP MONITOR] trade=${tradeRecord._id} lpInit=${lpInitial} lpNow=${nowLp} lpChangePct=${lpChangePct?.toFixed(2)}% rapid=${rapid}`);

      // SELL LOGIC:
      // 1) If LP increased enough => take profit
      if (config.tp_pct && lpChangePct !== null && lpChangePct >= config.tp_pct) {
        console.log('[LP MONITOR] TP condition met, executing sell...');
        await sellAllPosition({ tradeRecord, operator });
        running = false;
        if (onSell) onSell({ reason: 'lp_tp', lpChangePct, info });
        return;
      }

      // 2) If LP decreased past SL threshold => stop loss
      if (config.sl_pct && lpChangePct !== null && lpChangePct <= -Math.abs(config.sl_pct)) {
        console.log('[LP MONITOR] SL condition met, executing sell...');
        await sellAllPosition({ tradeRecord, operator });
        running = false;
        if (onSell) onSell({ reason: 'lp_sl', lpChangePct, info });
        return;
      }

      // 3) Rapid removal -> emergency sell
      if (rapid) {
        console.log('[LP MONITOR] Rapid LP removal detected, executing emergency sell...');
        await sellAllPosition({ tradeRecord, operator });
        running = false;
        if (onSell) onSell({ reason: 'lp_rapid_removal', lpChangePct, info });
        return;
      }

      // 4) Additional heuristics (concentration, small LP) can be plugged in here.
    } catch (err) {
      console.error('LP monitor loop error', err);
    } finally {
      if (running) setTimeout(loop, pollIntervalMs);
    }
  }

  // starts
  setTimeout(loop, 1000);

  return {
    stop() { running = false; }
  };
}

/**
 * sellAllPosition
 * - This is a generic helper: it constructs a Jupiter sell transaction for token -> SOL,
 *   signs it with the operator keypair, and sends it.
 *
 * NOTE: This function expects that you have a function that builds the Jupiter swap txBase64
 * given input and output mints. The scaffold earlier had getJupiterSwapTransaction and executeSignedTxBase64.
 *
 * In this example we assume tokenMint is tradeRecord.tokenMint and we sell ALL token amount present
 * in operator's token account for that mint. For custodial user flows you must determine the correct token account.
 */
async function sellAllPosition({ tradeRecord, operator }) {
  // The exact sell flow depends on how the initial buy was performed:
  // - If operator wallet holds the tokens (custodial), compute token account balances and swap them back to SOL via Jupiter
  // - If user holds tokens client-side, you must instead build the tx and ask user to sign. This worker assumes operator custody.

  // Minimal pseudo-implementation follows: adapt to your Jupiter tx builder in your project.

  const tokenMint = tradeRecord.tokenMint;
  // we'll use a helper from your jupiter module to get a swap txBase64 selling tokenMint -> SOL
  // Example:
  // const { txBase64 } = await getJupiterSwapTransaction({ inputMint: tokenMint, outputMint: 'So11111111111111111111111111111111111111112', amount: amountInSmallestUnits, slippagePct: 0.05 });
  // then:
  // const sig = await executeSignedTxBase64({ txBase64, signers: [operator] });

  // Because the exact Jupiter flow varies, throw an informative error if not implemented
  throw new Error('sellAllPosition not implemented: wire your Jupiter swap builder here (getJupiterSwapTransaction & executeSignedTxBase64).');
}
