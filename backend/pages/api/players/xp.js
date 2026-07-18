import { dbConnect } from "../../../lib/mongodb";
import Player from "../models/Player";

export default async function handler(req, res) {
  await dbConnect();

  const { wallet, xpGained } = req.body;

  const player = await Player.findOne({ wallet });

  if (!player) {
    return res.status(404).json({ error: "Player not found" });
  }

  player.xp += xpGained;
  player.level = Math.floor(player.xp / 100) + 1;

  await player.save();

  res.status(200).json({ player });
}
