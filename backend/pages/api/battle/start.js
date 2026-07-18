export default function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ message: 'Method not allowed' });
  }

  const { player, enemy } = req.body;

  // return simple stats (UI uses this)
  res.status(200).json({
    message: "Battle started",
    player,
    enemy
  });
}
