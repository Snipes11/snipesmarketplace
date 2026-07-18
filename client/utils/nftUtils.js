// utils/nftUtils.js
import { Connection, PublicKey } from '@solana/web3.js';
import { Metaplex } from '@metaplex-foundation/js';

const HELIUS_API_KEY = process.env.NEXT_PUBLIC_HELIUS_API_KEY;
const connection = new Connection(`https://mainnet.helius-rpc.com/?api-key=${HELIUS_API_KEY}`);
const metaplex = Metaplex.make(connection);

/**
 * Fetch user's NFT collection with metadata for battle arena
 */
export async function fetchUserNFTs(walletAddress) {
  try {
    if (!walletAddress) return [];

    // Use Helius DAS API to get user's NFTs
    const response = await fetch(`https://mainnet.helius-rpc.com/?api-key=${HELIUS_API_KEY}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 'nft-collection',
        method: 'getAssetsByOwner',
        params: {
          ownerAddress: walletAddress,
          page: 1,
          limit: 1000,
          displayOptions: {
            showFungible: false,
            showNativeBalance: false
          }
        }
      })
    });

    const data = await response.json();
    
    if (!data.result?.items) {
      return [];
    }

    // Filter and process NFTs for battle arena use
    const battleReadyNFTs = data.result.items
      .filter(nft => nft.interface === 'V1_NFT' && nft.content?.metadata)
      .map(nft => processBattleNFT(nft))
      .filter(nft => nft !== null);

    return battleReadyNFTs;
  } catch (error) {
    console.error('Error fetching user NFTs:', error);
    return [];
  }
}

/**
 * Process an NFT for battle arena use
 */
function processBattleNFT(nft) {
  try {
    const metadata = nft.content?.metadata;
    if (!metadata) return null;

    // Extract battle stats from NFT attributes/traits
    const attributes = metadata.attributes || [];
    const battleStats = extractBattleStats(attributes);

    return {
      id: nft.id,
      mintAddress: nft.id,
      name: metadata.name || 'Unknown NFT',
      description: metadata.description || '',
      image: nft.content?.links?.image || nft.content?.files?.[0]?.uri,
      collection: nft.grouping?.[0]?.group_value || 'Unknown Collection',
      attributes: attributes,
      battleStats: battleStats,
      rarity: calculateRarity(attributes),
      level: 1, // Starting level
      experience: 0,
      wins: 0,
      losses: 0,
      isReady: true,
      lastBattle: null
    };
  } catch (error) {
    console.error('Error processing NFT for battle:', error);
    return null;
  }
}

/**
 * Extract battle stats from NFT attributes
 */
function extractBattleStats(attributes) {
  const stats = {
    attack: 50,
    defense: 50,
    speed: 50,
    health: 100,
    magic: 50,
    luck: 50
  };

  // Map common attribute names to battle stats
  const statMappings = {
    'strength': 'attack',
    'attack': 'attack',
    'power': 'attack',
    'defense': 'defense',
    'def': 'defense',
    'armor': 'defense',
    'speed': 'speed',
    'agility': 'speed',
    'health': 'health',
    'hp': 'health',
    'vitality': 'health',
    'magic': 'magic',
    'mana': 'magic',
    'intelligence': 'magic',
    'luck': 'luck',
    'fortune': 'luck'
  };

  // Process each attribute
  attributes.forEach(attr => {
    const traitType = attr.trait_type?.toLowerCase();
    const value = parseFloat(attr.value);

    if (traitType && !isNaN(value) && statMappings[traitType]) {
      const statName = statMappings[traitType];
      // Normalize values to reasonable ranges (10-100)
      stats[statName] = Math.max(10, Math.min(100, value > 10 ? value : value * 10));
    }
  });

  // Add some randomization based on collection/rarity
  Object.keys(stats).forEach(stat => {
    const variance = Math.random() * 20 - 10; // ±10 points
    stats[stat] = Math.max(10, Math.min(100, Math.round(stats[stat] + variance)));
  });

  return stats;
}

/**
 * Calculate NFT rarity score
 */
function calculateRarity(attributes) {
  if (!attributes || attributes.length === 0) return 'Common';

  // Simple rarity calculation based on attribute count and uniqueness
  const score = attributes.length * 10 + Math.random() * 50;

  if (score >= 80) return 'Legendary';
  if (score >= 60) return 'Epic';
  if (score >= 40) return 'Rare';
  if (score >= 20) return 'Uncommon';
  return 'Common';
}

/**
 * Get battle power score for matchmaking
 */
export function calculateBattlePower(nft) {
  if (!nft.battleStats) return 0;
  
  const { attack, defense, speed, health, magic, luck } = nft.battleStats;
  const levelBonus = (nft.level || 1) * 5;
  const rarityBonus = getRarityBonus(nft.rarity);
  
  return Math.round((attack + defense + speed + health + magic + luck) / 6 + levelBonus + rarityBonus);
}

function getRarityBonus(rarity) {
  const bonuses = {
    'Common': 0,
    'Uncommon': 5,
    'Rare': 10,
    'Epic': 20,
    'Legendary': 35
  };
  return bonuses[rarity] || 0;
}

/**
 * Generate battle sound effects based on NFT attributes
 */
export function getNFTBattleSounds(nft) {
  const attributes = nft.attributes || [];
  const sounds = {
    attack: 'sword-slash',
    hit: 'impact',
    defend: 'shield-block',
    special: 'magic-cast',
    victory: 'victory-fanfare',
    defeat: 'defeat-sound'
  };

  // Customize sounds based on NFT traits
  attributes.forEach(attr => {
    const trait = attr.trait_type?.toLowerCase();
    const value = attr.value?.toLowerCase();

    if (trait?.includes('weapon') || trait?.includes('class')) {
      if (value?.includes('sword') || value?.includes('blade')) {
        sounds.attack = 'sword-clash';
      } else if (value?.includes('bow') || value?.includes('archer')) {
        sounds.attack = 'arrow-shot';
      } else if (value?.includes('magic') || value?.includes('wizard')) {
        sounds.attack = 'spell-cast';
        sounds.special = 'lightning-bolt';
      } else if (value?.includes('fire') || value?.includes('flame')) {
        sounds.attack = 'fire-blast';
        sounds.special = 'explosion';
      }
    }
  });

  return sounds;
}

/**
 * Simulate battle outcome based on NFT stats
 */
export function simulateBattle(nft1, nft2) {
  const power1 = calculateBattlePower(nft1);
  const power2 = calculateBattlePower(nft2);
  
  // Add some randomness to battles
  const random1 = Math.random() * 0.3 + 0.85; // 85-115% of power
  const random2 = Math.random() * 0.3 + 0.85;
  
  const finalPower1 = power1 * random1;
  const finalPower2 = power2 * random2;
  
  const winner = finalPower1 > finalPower2 ? nft1 : nft2;
  const loser = finalPower1 > finalPower2 ? nft2 : nft1;
  
  // Calculate battle details
  const powerDifference = Math.abs(finalPower1 - finalPower2);
  const battleDuration = Math.max(3, Math.round(10 - powerDifference / 10)); // 3-10 seconds
  
  return {
    winner,
    loser,
    battleDuration,
    powerDifference,
    experienceGained: Math.round(5 + powerDifference / 5),
    tokensEarned: Math.round(1 + powerDifference / 20),
    battleLog: generateBattleLog(nft1, nft2, winner, battleDuration)
  };
}

function generateBattleLog(nft1, nft2, winner, duration) {
  const loser = winner.id === nft1.id ? nft2 : nft1;
  
  return [
    `${nft1.name} enters the arena!`,
    `${nft2.name} accepts the challenge!`,
    `Battle begins with a clash of power!`,
    `${winner.name} gains the upper hand!`,
    `After ${duration} seconds of intense combat...`,
    `${winner.name} emerges victorious!`,
    `${loser.name} fought valiantly but was defeated.`
  ];
}

export default {
  fetchUserNFTs,
  calculateBattlePower,
  getNFTBattleSounds,
  simulateBattle
};