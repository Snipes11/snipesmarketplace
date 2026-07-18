import Trade from "../models/Trade.js";
import { fetchLpData } from "../services/raydium.js";
import { sellToken } from "../services/jupiter.js";

export const startLpWatcher = (tradeId) => {
  const interval = setInterval(async () => {
    const trade = await Trade.findById(tradeId);
    if (!trade || trade.status === "CLOSED") {
      return clearInterval(interval);
    }

    const lpInfo = await fetchLpData(trade.tokenMint);
    if (!lpInfo) return;

    const lpNow = lpInfo.liquidity;
    const lpInitial = trade.lpInitial;

    const change = ((lpNow - lpInitial) / lpInitial) * 100;

    console.log(
      `Trade ${tradeId} LP Change: ${change.toFixed(2)}% (TP=${trade.tpPct} SL=${trade.slPct})`
    );

    // TAKE PROFIT
    if (change >= trade.tpPct) {
      const tx = await sellToken(trade.tokenMint, 1);
      trade.status = "CLOSED";
      trade.sellTx = tx;
      await trade.save();
      return clearInterval(interval);
    }

    // STOP LOSS
    if (change <= -trade.slPct) {
      const tx = await sellToken(trade.tokenMint, 1);
      trade.status = "CLOSED";
      trade.sellTx = tx;
      await trade.save();
      return clearInterval(interval);
    }
  }, 15000); // scans every 15 seconds
};
