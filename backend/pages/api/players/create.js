import { dbConnect } from "../../../lib/mongodb";
import Player from "../models/Player";

export default async function handler(req, res) {
  await dbConnect();

  const { wallet } = req.body;

  let player = await Player.findOne({ wallet });

  if (!player) {
    player = await Player.create({ wallet });
  }

  res.status(200).json({ player });
}
