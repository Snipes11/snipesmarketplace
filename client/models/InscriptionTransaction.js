import mongoose from 'mongoose';

const InscriptionTransactionSchema = new mongoose.Schema({
  // Transaction identifiers
  signature: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  inscriptionId: {
    type: String,
    required: true,
    index: true
  },
  
  // Transaction type
  type: {
    type: String,
    required: true,
    enum: ['mint', 'transfer', 'sale', 'list', 'unlist'],
    index: true
  },
  
  // Parties involved
  fromAddress: {
    type: String,
    index: true
  },
  toAddress: {
    type: String,
    index: true
  },
  
  // Sale data (for type: 'sale')
  price: {
    type: Number,
    min: 0
  },
  currency: {
    type: String,
    enum: ['SOL', 'USDC'],
    default: 'SOL'
  },
  
  // Fee breakdown
  marketplaceFee: {
    amount: {
      type: Number,
      min: 0,
      default: 0
    },
    percentage: {
      type: Number,
      min: 0,
      max: 10,
      default: 2.5
    },
    recipient: {
      type: String // Marketplace wallet address
    }
  },
  
  royaltyFee: {
    amount: {
      type: Number,
      min: 0,
      default: 0
    },
    percentage: {
      type: Number,
      min: 0,
      max: 50,
      default: 0
    },
    recipient: {
      type: String // Creator/royalty recipient address
    }
  },
  
  totalFees: {
    type: Number,
    min: 0,
    default: 0
  },
  
  netAmount: {
    type: Number,
    min: 0,
    default: 0
  },
  
  // Blockchain data
  blockHeight: {
    type: Number,
    required: true
  },
  blockTime: {
    type: Date,
    required: true,
    index: true
  },
  
  // Status tracking
  status: {
    type: String,
    enum: ['pending', 'confirmed', 'failed'],
    default: 'pending',
    index: true
  },
  
  errorMessage: {
    type: String
  },
  
  // Additional metadata
  metadata: {
    type: mongoose.Schema.Types.Mixed
  }
}, {
  timestamps: true
});

// Indexes for efficient querying
InscriptionTransactionSchema.index({ inscriptionId: 1, blockTime: -1 });
InscriptionTransactionSchema.index({ type: 1, blockTime: -1 });
InscriptionTransactionSchema.index({ fromAddress: 1, blockTime: -1 });
InscriptionTransactionSchema.index({ toAddress: 1, blockTime: -1 });
InscriptionTransactionSchema.index({ status: 1, createdAt: 1 });

// Static methods for analytics
InscriptionTransactionSchema.statics.getVolumeStats = async function(timeframe = '24h') {
  const now = new Date();
  let startDate;
  
  switch (timeframe) {
    case '1h':
      startDate = new Date(now.getTime() - 60 * 60 * 1000);
      break;
    case '24h':
      startDate = new Date(now.getTime() - 24 * 60 * 60 * 1000);
      break;
    case '7d':
      startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      break;
    case '30d':
      startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
      break;
    default:
      startDate = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  }
  
  return this.aggregate([
    {
      $match: {
        type: 'sale',
        status: 'confirmed',
        blockTime: { $gte: startDate }
      }
    },
    {
      $group: {
        _id: null,
        totalVolume: { $sum: '$price' },
        totalSales: { $sum: 1 },
        avgPrice: { $avg: '$price' },
        totalFees: { $sum: '$totalFees' }
      }
    }
  ]);
};

InscriptionTransactionSchema.statics.getInscriptionHistory = function(inscriptionId) {
  return this.find({ inscriptionId })
    .sort({ blockTime: -1 })
    .limit(50);
};

InscriptionTransactionSchema.statics.getUserActivity = function(userAddress, limit = 20) {
  return this.find({
    $or: [
      { fromAddress: userAddress },
      { toAddress: userAddress }
    ]
  })
  .sort({ blockTime: -1 })
  .limit(limit);
};

export default mongoose.models.InscriptionTransaction || mongoose.model('InscriptionTransaction', InscriptionTransactionSchema);