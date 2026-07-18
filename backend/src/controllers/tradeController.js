import Trade from "../models/Trade.js";
import { buyToken } from "../services/jupiter.js";
import { fetchLpData } from "../services/raydium.js";
import { startLpWatcher } from "../workers/LpWatcher.js";

export const buy = async (req, res) => {
  try {
    const { userId, mint, amountSol, tpPct, slPct } = req.body;

    const lpData = await fetchLpData(mint);
    if (!lpData) return res.json({ error: "LP pool not found" });

    const buyTx = await buyToken(mint, amountSol);

    const trade = await Trade.create({
      userId,
      tokenMint: mint,
      amountIn: amountSol,
      lpInitial: lpData.liquidity,
      poolAddress: lpData.poolAddress,
      tpPct,
      slPct,
      buyTx,
    });

    startLpWatcher(trade._id);

    res.json({ msg: "Buy successful", tradeId: trade._id, tx: buyTx });
  } catch (err) {
    res.json({ error: err.message });
  }
};
