import { dbConnect } from "../../lib/mongodb";
import Player from "../models/Player";

export default async function handler(req, res) {
  await dbConnect();

  const leaderboard = await Player.find().sort({ xp: -1 }).limit(50);

  res.status(200).json({ leaderboard });
}
