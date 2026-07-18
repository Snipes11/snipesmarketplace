// backend/pages/api/activity.js
// Real-time, paginated, production-grade activity API for marketplace
import dbConnect from '../../lib/db';
import mongoose from 'mongoose';

// Example Activity schema (adjust fields as needed)
const activitySchema = new mongoose.Schema({
  type: String, // 'inscription', 'listing', 'sale', etc.
  signature: String,
  from: String,
  to: String,
  timestamp: Date,
  blockTime: Number,
  accounts: [String],
  meta: mongoose.Schema.Types.Mixed // for extra decoded info
}, { collection: 'activities' });

const Activity = mongoose.models.Activity || mongoose.model('Activity', activitySchema);

export default async function handler(req, res) {
  await dbConnect();
  try {
    // Pagination and filters
    const page = parseInt(req.query.page) || 1;
    const limit = Math.min(parseInt(req.query.limit) || 20, 100);
    const skip = (page - 1) * limit;
    const type = req.query.type;
    const time = req.query.time; // e.g. '24h', '7d', etc.

    // Build query
    const query = {};
    if (type && type !== 'all') query.type = type;
    if (time && time !== 'all') {
      const now = new Date();
      let since;
      if (time === '1h') since = new Date(now - 60 * 60 * 1000);
      else if (time === '24h') since = new Date(now - 24 * 60 * 60 * 1000);
      else if (time === '7d') since = new Date(now - 7 * 24 * 60 * 60 * 1000);
      else if (time === '30d') since = new Date(now - 30 * 24 * 60 * 60 * 1000);
      if (since) query.timestamp = { $gte: since };
    }

    // Query MongoDB
    const activities = await Activity.find(query)
      .sort({ timestamp: -1 })
      .skip(skip)
      .limit(limit)
      .lean();

    res.status(200).json(activities);
  } catch (err) {
    console.error('Activity API error:', err);
    res.status(500).json({ error: 'Failed to fetch activities' });
  }
}
