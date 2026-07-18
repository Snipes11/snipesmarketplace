export default function handler(req, res) {
  if (req.method === 'GET') {
	// Return player statistics
	res.status(200).json({ 
	  success: true,
	  data: {
		totalPlayers: 0,
		activeToday: 0,
		totalGames: 0
	  }
	});
  } else {
	res.setHeader('Allow', ['GET']);
	res.status(405).end(`Method ${req.method} Not Allowed`);
  }
}
