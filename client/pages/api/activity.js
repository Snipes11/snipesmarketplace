// pages/api/activity.js
// Forwards activity requests to the backend Helius indexer API

export default async function handler(req, res) {
  try {
    // Forward query params for pagination, filters, etc.
    const params = new URLSearchParams(req.query).toString();
    // Point to your backend API (adjust port/path as needed)
    const backendUrl = `http://localhost:5000/api/activity${params ? `?${params}` : ''}`;
    const response = await fetch(backendUrl);
    if (!response.ok) {
      return res.status(response.status).json({ error: 'Backend error' });
    }
    const data = await response.json();
    res.status(200).json(data);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch activity from backend' });
  }
}
