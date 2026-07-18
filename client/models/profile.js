// models/Profile.js
import mongoose from 'mongoose';

const ProfileSchema = new mongoose.Schema({
  walletAddress: { type: String, required: true, unique: true },
  username: { type: String, default: '' },
  bio: { type: String, default: '' },
  url: { type: String, default: '' },
  avatarPath: { type: String, default: '' },
  coverPath: { type: String, default: '' },
  createdAt: { type: Date, default: Date.now }
});

export default mongoose.models.Profile || mongoose.model('Profile', ProfileSchema);
