// Cron job that runs every 1 hour on server
export default function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ message: 'Method not allowed' });
  }
  
  return res.status(200).json({ message: "Offline battles processed" });
}
