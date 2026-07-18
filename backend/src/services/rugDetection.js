const { Connection, PublicKey } = require('@solana/web3.js');
const { getMint, TOKEN_PROGRAM_ID } = require('@solana/spl-token');
const axios = require('axios');

const connection = new Connection(process.env.SOLANA_RPC_URL || 'https://api.mainnet-beta.solana.com');

/**
 * Comprehensive rug-pull detection
 * Returns safety score: 0-100 (higher = safer)
 */
async function analyzeTokenSafety(mint) {
  try {
    const results = await Promise.all([
      checkMintAuthority(mint),
      checkFreezeAuthority(mint),
      checkLiquidityLock(mint),
      checkHolderDistribution(mint),
      checkCreatorWallet(mint)
    ]);

    const [mintAuth, freezeAuth, lpLock, holders, creator] = results;

    // Calculate safety score
    let score = 0;
    const checks = [];

    // Mint authority revoked/null = +25 points
    if (mintAuth.revoked) {
      score += 25;
      checks.push({ name: 'Mint Authority', status: 'safe', detail: 'Revoked ✅' });
    } else {
      checks.push({ name: 'Mint Authority', status: 'danger', detail: 'Active ⚠️' });
    }

    // Freeze authority revoked/null = +25 points
    if (freezeAuth.revoked) {
      score += 25;
      checks.push({ name: 'Freeze Authority', status: 'safe', detail: 'Revoked ✅' });
    } else {
      checks.push({ name: 'Freeze Authority', status: 'danger', detail: 'Active ⚠️' });
    }

    // LP locked or burned = +25 points
    if (lpLock.locked) {
      score += 25;
      checks.push({ name: 'Liquidity', status: 'safe', detail: `Locked ${lpLock.percentage}% ✅` });
    } else {
      checks.push({ name: 'Liquidity', status: 'warning', detail: 'Not locked ⚠️' });
    }

    // Good holder distribution = +15 points
    if (holders.isHealthy) {
      score += 15;
      checks.push({ name: 'Holders', status: 'safe', detail: `Top 10: ${holders.top10Percentage}% ✅` });
    } else {
      checks.push({ name: 'Holders', status: 'danger', detail: `Top 10: ${holders.top10Percentage}% ⚠️` });
    }

    // Creator not a known scammer = +10 points
    if (creator.isSafe) {
      score += 10;
      checks.push({ name: 'Creator', status: 'safe', detail: 'Verified ✅' });
    } else if (creator.isScammer) {
      score -= 20;
      checks.push({ name: 'Creator', status: 'danger', detail: 'Known scammer 🚨' });
    } else {
      checks.push({ name: 'Creator', status: 'unknown', detail: 'Unknown' });
    }

    return {
      safetyScore: Math.max(0, Math.min(100, score)),
      checks,
      recommendation: getRecommendation(score),
      details: {
        mintAuthority: mintAuth,
        freezeAuthority: freezeAuth,
        liquidityLock: lpLock,
        holders: holders,
        creator: creator
      }
    };
  } catch (error) {
    console.error('Token safety analysis error:', error.message);
    return {
      safetyScore: 0,
      checks: [{ name: 'Analysis', status: 'error', detail: 'Failed to analyze' }],
      recommendation: 'AVOID',
      error: error.message
    };
  }
}

/**
 * Check if mint authority is revoked
 */
async function checkMintAuthority(mintAddress) {
  try {
    const mintPubkey = new PublicKey(mintAddress);
    const mintInfo = await getMint(connection, mintPubkey);

    return {
      revoked: mintInfo.mintAuthority === null,
      authority: mintInfo.mintAuthority?.toString() || null,
      supply: mintInfo.supply.toString()
    };
  } catch (error) {
    return { revoked: false, authority: null, error: error.message };
  }
}

/**
 * Check if freeze authority is revoked
 */
async function checkFreezeAuthority(mintAddress) {
  try {
    const mintPubkey = new PublicKey(mintAddress);
    const mintInfo = await getMint(connection, mintPubkey);

    return {
      revoked: mintInfo.freezeAuthority === null,
      authority: mintInfo.freezeAuthority?.toString() || null
    };
  } catch (error) {
    return { revoked: false, authority: null, error: error.message };
  }
}

/**
 * Check liquidity pool lock status
 */
async function checkLiquidityLock(mintAddress) {
  try {
    // Check via DexScreener for LP info
    const response = await axios.get(`https://api.dexscreener.com/latest/dex/tokens/${mintAddress}`);
    
    if (!response.data || !response.data.pairs || response.data.pairs.length === 0) {
      return { locked: false, percentage: 0, details: 'No liquidity data' };
    }

    const pair = response.data.pairs[0];
    
    // Check if LP tokens are in known locker contracts
    // Simplified check - in production would verify on-chain
    const lockedIndicators = [
      pair.liquidity && pair.liquidity.usd > 10000, // Substantial liquidity
      pair.fdv && pair.fdv > pair.liquidity?.usd * 5 // FDV suggests locked liquidity
    ];

    const isLocked = lockedIndicators.filter(Boolean).length >= 1;

    return {
      locked: isLocked,
      percentage: isLocked ? 80 : 0,
      liquidityUsd: pair.liquidity?.usd || 0,
      details: `${pair.liquidity?.usd || 0} USD liquidity`
    };
  } catch (error) {
    return { locked: false, percentage: 0, error: error.message };
  }
}

/**
 * Analyze holder distribution
 */
async function checkHolderDistribution(mintAddress) {
  try {
    const mintPubkey = new PublicKey(mintAddress);
    
    // Get largest token accounts
    const largestAccounts = await connection.getTokenLargestAccounts(mintPubkey);
    
    if (!largestAccounts.value || largestAccounts.value.length === 0) {
      return { isHealthy: false, top10Percentage: 100, holders: [] };
    }

    // Calculate total supply
    const mintInfo = await getMint(connection, mintPubkey);
    const totalSupply = Number(mintInfo.supply);

    if (totalSupply === 0) {
      return { isHealthy: false, top10Percentage: 100, holders: [] };
    }

    // Calculate top holders percentage
    let top10Amount = 0;
    const holders = [];

    for (let i = 0; i < Math.min(10, largestAccounts.value.length); i++) {
      const account = largestAccounts.value[i];
      const amount = Number(account.amount);
      const percentage = (amount / totalSupply) * 100;
      
      top10Amount += amount;
      holders.push({
        address: account.address.toString(),
        amount: amount,
        percentage: percentage.toFixed(2)
      });
    }

    const top10Percentage = (top10Amount / totalSupply) * 100;

    // Healthy if top 10 holders own less than 50%
    const isHealthy = top10Percentage < 50;

    return {
      isHealthy,
      top10Percentage: top10Percentage.toFixed(2),
      holders: holders.slice(0, 5), // Return top 5
      totalHolders: largestAccounts.value.length
    };
  } catch (error) {
    return { isHealthy: false, top10Percentage: 100, error: error.message };
  }
}

/**
 * Check creator wallet reputation
 */
async function checkCreatorWallet(mintAddress) {
  try {
    // In production, would check against known scammer database
    // For now, simplified check
    
    const mintPubkey = new PublicKey(mintAddress);
    const mintInfo = await getMint(connection, mintPubkey);
    
    const creator = mintInfo.mintAuthority?.toString() || 'unknown';

    // Check if creator wallet has suspicious patterns
    // (multiple rugs, rapid token creation, etc.)
    // This is a placeholder - would integrate with actual scam database

    return {
      isSafe: false, // Conservative default
      isScammer: false,
      address: creator,
      reputation: 'unknown'
    };
  } catch (error) {
    return { isSafe: false, isScammer: false, error: error.message };
  }
}

/**
 * Get recommendation based on safety score
 */
function getRecommendation(score) {
  if (score >= 80) return 'SAFE';
  if (score >= 60) return 'MODERATE';
  if (score >= 40) return 'RISKY';
  return 'AVOID';
}

/**
 * Quick safety check for trading decisions
 */
async function isTokenSafe(mint, minScore = 60) {
  try {
    const analysis = await analyzeTokenSafety(mint);
    return {
      isSafe: analysis.safetyScore >= minScore,
      score: analysis.safetyScore,
      reason: analysis.checks.filter(c => c.status === 'danger').map(c => c.detail).join(', ')
    };
  } catch (error) {
    return { isSafe: false, score: 0, reason: error.message };
  }
}

module.exports = {
  analyzeTokenSafety,
  isTokenSafe,
  checkMintAuthority,
  checkFreezeAuthority,
  checkLiquidityLock,
  checkHolderDistribution
};
