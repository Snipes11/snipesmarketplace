//nft.js
import express from "express";
import { Connection, clusterApiUrl, PublicKey } from "@solana/web3.js";
import dotenv from "dotenv";

dotenv.config();
const router = express.Router();

// Use your RPC from .env OR fallback to devnet
const RPC_URL = process.env.RPC_URL || clusterApiUrl("devnet");
const connection = new Connection(RPC_URL, "confirmed");

// Example route: get NFTs owned by a wallet
router.get("/", async (req, res) => {
  try {
    const wallet = req.query.wallet || "YourDevnetWalletPublicKeyHere";

    // Just returns balance for now (simple test)
    const balance = await connection.getBalance(new PublicKey(wallet));
    res.json({ wallet, balance });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: error.message });
  }
});

export default router;