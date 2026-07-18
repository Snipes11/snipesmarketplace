// routes/creator.js
const express = require('express');
const router = express.Router();
const Listing = require('../models/Listing');

// GET /api/creator/:wallet -> list items created by seller
router.get('/:wallet', async (req, res) => {
  try {
    const wallet = req.params.wallet;
    const items = await Listing.find({ seller: wallet }).sort({ createdAt: -1 }).lean();
    // earnings/royalties require blockchain queries (we can compute from stored sales)
    res.json({ success: true, items });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;