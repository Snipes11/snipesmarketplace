// backend/models/Collection.js
const mongoose = require('mongoose');

const ItemSchema = new mongoose.Schema({
  mintAddress: { type: String, required: true },
  name: String,
  image: String,
  price: Number,        // price in SOL (optional)
  metadataUri: String,
});

const CollectionSchema = new mongoose.Schema({
  slug: { type: String, required: true, unique: true }, // e.g. "crypto-coven"
  name: String,
  creator: String,
  description: String,
  bannerImage: String,
  logoImage: String,
  verified: { type: Boolean, default: false },
  stats: {
    floor: { type: Number, default: 0 },
    items: { type: Number, default: 0 },
    volume: { type: Number, default: 0 },
  },
  items: [ItemSchema],
}, { timestamps: true });

module.exports = mongoose.model('Collection', CollectionSchema);