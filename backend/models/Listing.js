// models/Listing.js
const mongoose = require('mongoose');

const TraitSchema = new mongoose.Schema({
  trait_type: String,
  value: String,
});

const ListingSchema = new mongoose.Schema({
  seller: { type: String, required: true },         // seller wallet address
  priceSol: { type: Number, default: 0 },           // price in SOL
  metadataUri: { type: String, required: true },    // IPFS/Arweave/Bundlr metadata URI
  imageUrl: { type: String },                       // convenience
  name: { type: String },
  description: { type: String },
  traits: [TraitSchema],
  createdAt: { type: Date, default: Date.now },
  minted: { type: Boolean, default: false },        // whether minted on chain
  mintTx: { type: String },                         // tx signature if minted
});

module.exports = mongoose.model('Listing', ListingSchema);