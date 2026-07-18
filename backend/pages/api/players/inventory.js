export default function handler(req, res) {
  if (req.method === 'GET') {
	// Return empty inventory for now
	res.status(200).json({ inventory: [] });
  } else {
	res.setHeader('Allow', ['GET']);
	res.status(405).end(`Method ${req.method} Not Allowed`);
  }
}
