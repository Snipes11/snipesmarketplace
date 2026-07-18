const mongoose = require('mongoose');

const NFTListingSchema = new mongoose.Schema({
  mintAddress: { type: String, required: true, unique: true },
  image: String,
  name: String,
  description: String,
  price: Number,
  owner: String,
}, { timestamps: true });

module.exports = mongoose.models.NFTListing || mongoose.model('NFTListing', NFTListingSchema);