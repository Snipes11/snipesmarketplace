import mongoose from 'mongoose';

const NFTListingSchema = new mongoose.Schema({
  mintAddress: { type: String, required: true, unique: true },
  image: String,
  name: String,
  description: String,
  price: Number,
  owner: String,
  category: { type: String, default: 'art' },
  verified: { type: Boolean, default: false },
  traits: [{
    trait_type: String,
    value: String
  }],
  royalty: { type: Number, default: 0 },
  collection: String,
  listed: { type: Boolean, default: true }
}, { timestamps: true });

export default mongoose.models.NFTListing || mongoose.model('NFTListing', NFTListingSchema);