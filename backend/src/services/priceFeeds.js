const axios = require('axios');

/**
 * Get token price from DexScreener
 */
async function getDexScreenerPrice(mintAddress) {
  try {
    const response = await axios.get(`https://api.dexscreener.com/latest/dex/tokens/${mintAddress}`);
    
    if (!response.data?.pairs || response.data.pairs.length === 0) {
      return null;
    }

    // Get the pair with highest liquidity
    const bestPair = response.data.pairs.reduce((best, current) => {
      return (current.liquidity?.usd || 0) > (best.liquidity?.usd || 0) ? current : best;
    });

    return {
      price: parseFloat(bestPair.priceUsd),
      priceNative: parseFloat(bestPair.priceNative),
      liquidity: bestPair.liquidity?.usd || 0,
      marketCap: bestPair.fdv || 0,
      volume24h: bestPair.volume?.h24 || 0,
      priceChange24h: bestPair.priceChange?.h24 || 0,
      pairAddress: bestPair.pairAddress,
      dexId: bestPair.dexId,
      createdAt: bestPair.pairCreatedAt
    };
  } catch (error) {
    console.error('DexScreener API error:', error.message);
    return null;
  }
}

/**
 * Get token price from Jupiter
 */
async function getJupiterPrice(mintAddress, inputMint = 'So11111111111111111111111111111111111111112') {
  try {
    const response = await axios.get('https://price.jup.ag/v4/price', {
      params: {
        ids: mintAddress,
        vsToken: inputMint
      }
    });

    if (!response.data?.data?.[mintAddress]) {
      return null;
    }

    const data = response.data.data[mintAddress];
    return {
      price: data.price,
      mintSymbol: data.mintSymbol,
      vsToken: data.vsToken,
      vsTokenSymbol: data.vsTokenSymbol
    };
  } catch (error) {
    console.error('Jupiter API error:', error.message);
    return null;
  }
}

/**
 * Get token data from Pump.fun
 */
async function getPumpFunToken(mintAddress) {
  try {
    const response = await axios.get(`https://frontend-api.pump.fun/coins/${mintAddress}`);
    
    if (!response.data) {
      return null;
    }

    const data = response.data;
    return {
      mint: data.mint,
      name: data.name,
      symbol: data.symbol,
      description: data.description,
      image: data.image_uri,
      creator: data.creator,
      createdAt: data.created_timestamp,
      marketCap: data.usd_market_cap,
      virtualSolReserves: data.virtual_sol_reserves,
      virtualTokenReserves: data.virtual_token_reserves,
      totalSupply: data.total_supply,
      complete: data.complete,
      bondingCurve: data.bonding_curve,
      associatedBondingCurve: data.associated_bonding_curve
    };
  } catch (error) {
    console.error('Pump.fun API error:', error.message);
    return null;
  }
}

/**
 * Get new tokens from Pump.fun
 */
async function getPumpFunNewTokens(limit = 50) {
  try {
    const response = await axios.get('https://frontend-api.pump.fun/coins/latest', {
      params: { limit }
    });
    
    if (!response.data) {
      return [];
    }

    return response.data.map(token => ({
      mint: token.mint,
      name: token.name,
      symbol: token.symbol,
      creator: token.creator,
      createdAt: token.created_timestamp,
      marketCap: token.usd_market_cap,
      complete: token.complete,
      bondingCurve: token.bonding_curve
    }));
  } catch (error) {
    console.error('Pump.fun latest tokens error:', error.message);
    return [];
  }
}

/**
 * Get comprehensive token data from all sources
 */
async function getTokenData(mintAddress) {
  try {
    const [dexData, jupiterData, pumpData] = await Promise.all([
      getDexScreenerPrice(mintAddress),
      getJupiterPrice(mintAddress),
      getPumpFunToken(mintAddress)
    ]);

    return {
      mint: mintAddress,
      dexScreener: dexData,
      jupiter: jupiterData,
      pumpFun: pumpData,
      timestamp: Date.now()
    };
  } catch (error) {
    console.error('Error fetching token data:', error.message);
    return null;
  }
}

/**
 * Calculate token age in hours
 */
function getTokenAgeHours(createdTimestamp) {
  if (!createdTimestamp) return null;
  const now = Date.now();
  const created = typeof createdTimestamp === 'number' ? createdTimestamp : new Date(createdTimestamp).getTime();
  return (now - created) / (1000 * 60 * 60);
}

/**
 * Check for volume spike (potential buy signal)
 */
async function hasVolumeSpike(mintAddress, spikeMultiplier = 3) {
  try {
    const data = await getDexScreenerPrice(mintAddress);
    if (!data) return false;

    // Volume spike detection: current 5m volume >> average
    // Simplified: check if 24h volume is significant relative to liquidity
    const volumeToLiquidityRatio = data.volume24h / data.liquidity;
    
    // Healthy ratio is > 1 (volume exceeds liquidity)
    // Spike if ratio > 3 (3x liquidity in 24h)
    return volumeToLiquidityRatio >= spikeMultiplier;
  } catch (error) {
    return false;
  }
}

/**
 * Check volume/liquidity health
 */
async function checkVolumeHealth(mintAddress) {
  try {
    const data = await getDexScreenerPrice(mintAddress);
    if (!data) return { healthy: false, ratio: 0 };

    const ratio = data.volume24h / data.liquidity;

    return {
      healthy: ratio >= 0.5, // At least 50% of liquidity traded in 24h
      ratio: ratio,
      volume24h: data.volume24h,
      liquidity: data.liquidity,
      assessment: ratio >= 2 ? 'very_active' : ratio >= 1 ? 'active' : ratio >= 0.5 ? 'moderate' : 'low'
    };
  } catch (error) {
    return { healthy: false, ratio: 0, error: error.message };
  }
}

module.exports = {
  getDexScreenerPrice,
  getJupiterPrice,
  getPumpFunToken,
  getPumpFunNewTokens,
  getTokenData,
  getTokenAgeHours,
  hasVolumeSpike,
  checkVolumeHealth
};
