import { dbConnect } from "../lib/mongodb";
import Player from "../models/Player";

export default async function handler(req, res) {
  try {
    await dbConnect();

    const { wallet, strategy } = req.body;

    if (!wallet || !strategy) {
      return res.status(400).json({ error: "Wallet and strategy are required" });
    }

    const player = await Player.findOne({ wallet });

    if (!player) {
      return res.status(404).json({ error: "Player not found" });
    }

    player.strategy = strategy;

    await player.save();

    res.status(200).json({ player });
  } catch (error) {
    res.status(500).json({ error: "Internal server error" });
  }
}
