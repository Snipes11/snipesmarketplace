import mongoose from "mongoose";

const tradeSchema = new mongoose.Schema({
  userId: String,
  walletAddress: { type: String, index: true },
  tokenMint: String,
  amountIn: Number,
  lpInitial: Number,
  poolAddress: String,
  buyTx: String,
  sellTx: String,
  status: { type: String, default: "OPEN" },
  tpPct: Number,
  slPct: Number,
  createdAt: { type: Date, default: Date.now },
});

export default mongoose.model("Trade", tradeSchema);
