import mongoose from "mongoose";

const userSchema = new mongoose.Schema({
  username: String,
  walletAddress: String,
  telegramId: String,
  discordId: String,
  plan: { type: String, default: "FREE" },
  apiKey: String,
  tpPct: { type: Number, default: 20 }, // Take profit percentage
  slPct: { type: Number, default: 10 }, // Stop loss percentage
  createdAt: { type: Date, default: Date.now },
});

export default mongoose.model("User", userSchema);
