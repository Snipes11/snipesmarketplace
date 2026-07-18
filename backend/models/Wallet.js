const mongoose = require('mongoose');
const crypto = require('crypto');

const walletSchema = new mongoose.Schema({
  userId: { type: String, required: true },
  label: { type: String, required: true },
  publicKey: { type: String, required: true, unique: true },
  encryptedPrivateKey: { type: String, required: true },
  rpcUrl: { type: String, default: 'https://api.mainnet-beta.solana.com' },
  isMainRpc: { type: Boolean, default: false },
  balance: { type: Number, default: 0 },
  createdAt: { type: Date, default: Date.now },
});

// Encrypt private key before saving
walletSchema.methods.setPrivateKey = function(privateKey) {
  const algorithm = 'aes-256-cbc';
  const encryptionKey = process.env.ENCRYPTION_KEY || 'your-32-character-secret-key!!';
  // Ensure key is exactly 32 bytes
  const key = crypto.createHash('sha256').update(encryptionKey).digest();
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv(algorithm, key, iv);
  let encrypted = cipher.update(privateKey, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  this.encryptedPrivateKey = iv.toString('hex') + ':' + encrypted;
};

// Decrypt private key
walletSchema.methods.getPrivateKey = function() {
  const algorithm = 'aes-256-cbc';
  const encryptionKey = process.env.ENCRYPTION_KEY || 'your-32-character-secret-key!!';
  // Ensure key is exactly 32 bytes
  const key = crypto.createHash('sha256').update(encryptionKey).digest();
  const parts = this.encryptedPrivateKey.split(':');
  const iv = Buffer.from(parts[0], 'hex');
  const encryptedText = parts[1];
  const decipher = crypto.createDecipheriv(algorithm, key, iv);
  let decrypted = decipher.update(encryptedText, 'hex', 'utf8');
  decrypted += decipher.final('utf8');
  return decrypted;
};

module.exports = mongoose.model('Wallet', walletSchema);
