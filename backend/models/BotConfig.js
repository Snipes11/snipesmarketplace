const mongoose = require('mongoose');

const botConfigSchema = new mongoose.Schema({
  userId: { type: String, required: true, unique: true },
  walletAddress: { type: String, required: true },
  discordUserId: { type: String }, // Link to Discord account
  
  // Trading settings
  tradeSize: { type: Number, default: 20, min: 10, max: 40 }, // Percentage
  stopLoss: { type: Number, default: 16 }, // Percentage
  takeProfit: { type: Number, default: 14 }, // Percentage
  
  // Partial sell strategy
  partialSellEnabled: { type: Boolean, default: false },
  partialSells: [{
    percentage: { type: Number, default: 25 }, // % of position to sell
    profitTarget: { type: Number, default: 20 } // % profit to trigger
  }],
  
  // Trailing stop-loss
  trailingStopEnabled: { type: Boolean, default: false },
  trailingStopDistance: { type: Number, default: 10 }, // % below peak
  
  // Safety score requirement
  minSafetyScore: { type: Number, default: 60, min: 0, max: 100 },
  
  // Token filters
  minMarketCap: { type: Number, default: 0 },
  maxMarketCap: { type: Number, default: 1000000000 },
  minTokenAge: { type: Number, default: 0 }, // Hours
  maxTokenAge: { type: Number, default: 168 }, // 1 week
  
  // Advanced settings
  autoTrade: { type: Boolean, default: false },
  slippage: { type: Number, default: 1 }, // Percentage
  priorityFee: { type: Number, default: 0.0001 }, // SOL
  rugProtection: { type: Number, default: 20 }, // Percentage (0 = disabled)
  
  // Risk management
  maxDailyLoss: { type: Number, default: 0 }, // SOL (0 = unlimited)
  maxOpenPositions: { type: Number, default: 10 },
  cooldownMinutes: { type: Number, default: 5 },
  blacklist: [{ type: String }],
  whitelist: [{ type: String }],
  
  // Meteora settings
  meteoraEnabled: { type: Boolean, default: false },
  meteoraPoolId: String,
  
  // Notifications
  discordDM: { type: Boolean, default: true },
  telegramNotify: { type: Boolean, default: true },
  
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
});

botConfigSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

module.exports = mongoose.model('BotConfig', botConfigSchema);
