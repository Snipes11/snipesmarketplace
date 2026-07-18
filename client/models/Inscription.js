import mongoose from 'mongoose';

const InscriptionSchema = new mongoose.Schema({
  // Solana-specific inscription data
  inscriptionId: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  ownerAddress: {
    type: String,
    required: true,
    index: true
  },
  inscriptionNumber: {
    type: Number,
    required: true,
    index: true
  },
  
  // Content data
  contentType: {
    type: String,
    required: true,
    enum: ['text/plain', 'text/html', 'image/png', 'image/jpeg', 'image/gif', 'image/svg+xml', 'application/json', 'text/javascript', 'text/css']
  },
  contentLength: {
    type: Number,
    required: true
  },
  contentHash: {
    type: String,
    required: true,
    index: true
  },
  content: {
    type: String, // Base64 encoded content or IPFS hash
    required: true
  },
  
  // Marketplace data
  isListed: {
    type: Boolean,
    default: false,
    index: true
  },
  price: {
    type: Number,
    min: 0
  },
  currency: {
    type: String,
    enum: ['SOL', 'USDC'],
    default: 'SOL'
  },
  listedAt: {
    type: Date
  },
  
  // Metadata
  title: {
    type: String,
    maxlength: 100
  },
  description: {
    type: String,
    maxlength: 500
  },
  tags: [{
    type: String,
    maxlength: 50
  }],
  
  // Transaction data
  mintTransaction: {
    type: String,
    required: true
  },
  blockHeight: {
    type: Number,
    required: true
  },
  blockTime: {
    type: Date,
    required: true
  },
  
  // Marketplace fees and royalties
  royaltyPercentage: {
    type: Number,
    min: 0,
    max: 50,
    default: 0
  },
  royaltyRecipient: {
    type: String // Solana address
  },
  
  // Stats
  views: {
    type: Number,
    default: 0
  },
  likes: {
    type: Number,
    default: 0
  },
  
  // Verification
  verified: {
    type: Boolean,
    default: false
  },
  verifiedBy: {
    type: String
  },
  
  // Activity tracking
  lastTransferAt: {
    type: Date
  },
  transferCount: {
    type: Number,
    default: 0
  },
  
  // Indexing metadata
  indexed: {
    type: Boolean,
    default: false
  },
  indexedAt: {
    type: Date
  },
  errorCount: {
    type: Number,
    default: 0
  },
  lastError: {
    type: String
  }
}, {
  timestamps: true
});

// Indexes for efficient querying
InscriptionSchema.index({ isListed: 1, price: 1 });
InscriptionSchema.index({ contentType: 1, isListed: 1 });
InscriptionSchema.index({ inscriptionNumber: 1 });
InscriptionSchema.index({ blockTime: -1 });
InscriptionSchema.index({ ownerAddress: 1, isListed: 1 });
InscriptionSchema.index({ tags: 1 });
InscriptionSchema.index({ verified: 1, isListed: 1 });

// Virtual for getting readable content
InscriptionSchema.virtual('readableContent').get(function() {
  if (!this.content) return null;
  
  try {
    // If content is base64 encoded
    if (this.content.startsWith('data:')) {
      return this.content;
    }
    
    // For text content, decode base64
    if (this.contentType.startsWith('text/')) {
      return Buffer.from(this.content, 'base64').toString('utf-8');
    }
    
    // For JSON content
    if (this.contentType === 'application/json') {
      const decoded = Buffer.from(this.content, 'base64').toString('utf-8');
      return JSON.parse(decoded);
    }
    
    // For other types, return as data URL
    return `data:${this.contentType};base64,${this.content}`;
  } catch (error) {
    console.error('Error processing inscription content:', error);
    return null;
  }
});

// Instance methods
InscriptionSchema.methods.listForSale = function(price, currency = 'SOL') {
  this.isListed = true;
  this.price = price;
  this.currency = currency;
  this.listedAt = new Date();
  return this.save();
};

InscriptionSchema.methods.unlist = function() {
  this.isListed = false;
  this.price = undefined;
  this.listedAt = undefined;
  return this.save();
};

InscriptionSchema.methods.transfer = function(newOwner) {
  this.ownerAddress = newOwner;
  this.lastTransferAt = new Date();
  this.transferCount += 1;
  this.isListed = false; // Auto-unlist on transfer
  this.price = undefined;
  this.listedAt = undefined;
  return this.save();
};

// Static methods
InscriptionSchema.statics.findByOwner = function(ownerAddress, includeUnlisted = true) {
  const query = { ownerAddress };
  if (!includeUnlisted) {
    query.isListed = true;
  }
  return this.find(query).sort({ inscriptionNumber: -1 });
};

InscriptionSchema.statics.findMarketplace = function(filters = {}) {
  const query = { isListed: true };
  
  if (filters.contentType) {
    query.contentType = filters.contentType;
  }
  
  if (filters.minPrice) {
    query.price = { $gte: filters.minPrice };
  }
  
  if (filters.maxPrice) {
    query.price = query.price ? { ...query.price, $lte: filters.maxPrice } : { $lte: filters.maxPrice };
  }
  
  if (filters.tags && filters.tags.length > 0) {
    query.tags = { $in: filters.tags };
  }
  
  if (filters.verified !== undefined) {
    query.verified = filters.verified;
  }
  
  let sortOption = { inscriptionNumber: -1 }; // Default: newest first
  
  if (filters.sortBy === 'price-low') {
    sortOption = { price: 1 };
  } else if (filters.sortBy === 'price-high') {
    sortOption = { price: -1 };
  } else if (filters.sortBy === 'oldest') {
    sortOption = { inscriptionNumber: 1 };
  }
  
  return this.find(query).sort(sortOption);
};

export default mongoose.models.Inscription || mongoose.model('Inscription', InscriptionSchema);