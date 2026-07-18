export default function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { playerPower, enemyPower, strategy } = req.body || {};

  if (typeof playerPower !== 'number' || typeof enemyPower !== 'number') {
    return res.status(400).json({ error: 'Invalid power values' });
  }

  let chance = playerPower - enemyPower;

  if (strategy === "aggressive") chance += 5;
  if (strategy === "defensive") chance -= 3;

  const win = Math.random() * 100 < 50 + chance;

  res.status(200).json({
    result: win ? "win" : "lose",
    xpGained: win ? 20 : 5
  });
}
