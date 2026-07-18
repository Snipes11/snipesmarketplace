// pages/arena.js
import { useEffect, useState } from "react";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { PublicKey, SystemProgram } from "@solana/web3.js";
import { getAssociatedTokenAddress, getAccount, TOKEN_PROGRAM_ID } from "@solana/spl-token";
import Layout from "../components/Layout";
import styles from "../styles/SNPArena.module.css";
import {
  initAnchorProvider,
  fetchAllBattles,
  createBattleOnChain,
  joinBattleOnChain,
  purchaseStoreItem
} from "../utils/anchorClient";

// SNP Token Mint Address
const SNP_TOKEN_MINT = new PublicKey("5V2jMjAjqFSfRfrTr1e56GKcZNsMs3Pf8FzG5k2eaM88");

// Backend API utility functions
const MARKETPLACE_API = process.env.NODE_ENV === 'production' ? '/api' : 'http://localhost:5000/api';
const GAMING_API = process.env.NODE_ENV === 'production' ? '/api' : 'http://localhost:3001/api';
const API_BASE = MARKETPLACE_API; // Default to marketplace API for player stats and leaderboard

const apiCall = async (endpoint, options = {}) => {
  try {
    // Route to correct server based on endpoint
    let baseUrl = MARKETPLACE_API; // Default to marketplace server (port 5000)
    // Gaming endpoints go to SNP Arena server (port 3001)
    if (endpoint.startsWith('/game/') || endpoint.includes('/battle/')) {
      baseUrl = GAMING_API;
    }
    const response = await fetch(baseUrl + endpoint, {
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {})
      },
      ...options
    });
    return await response.json();
  } catch (error) {
    console.error('API call failed:', error);
    return { success: false, error: error.message };
  }
};

export default function SNPArena() {
    const wallet = useWallet();
    const { connection } = useConnection();
    // Add leaderboard state
    const [leaderboard, setLeaderboard] = useState({ count: 0, entries: [] });
    const [playerLoaded, setPlayerLoaded] = useState(false);
    const [playerStats, setPlayerStats] = useState({
      level: 1,
      experience: 0,
      nextLevelExp: 100,
      wins: 0,
      losses: 0,
      rank: 999,
      currency: 1000,
      gems: 50,
      name: 'Player',
      winRate: '0.0',
      battlesPlayed: 0,
      winStreak: 0,
      totalEarnings: 0,
      achievements: []
    });
    const [collapsed, setCollapsed] = useState(false);
    const [activeTab, setActiveTab] = useState('BATTLE');
    const [notif, setNotif] = useState("");
    const [view, setView] = useState('lobby');
    const [battles, setBattles] = useState([]);
    const [loading, setLoading] = useState(false);
    const [minStake] = useState(75); // 75 SNP minimum stake
    const [stake, setStake] = useState(75); // Current stake amount
    const [battleFee] = useState(10); // 10 SNP per battle
    const [program, setProgram] = useState(null);
    const [provider, setProvider] = useState(null);
    const [nftMint, setNftMint] = useState(null); // NFT mint for battle
    const [selectedStrategy, setSelectedStrategy] = useState('balanced'); // Battle strategy
    const [currentLoadout, setCurrentLoadout] = useState({}); // Active loadout
    const [savedLoadouts, setSavedLoadouts] = useState([{}, {}, {}]); // 3 loadout slots
    const [activeLoadoutSlot, setActiveLoadoutSlot] = useState(0); // 0, 1, or 2
    const [selectedStoreCategory, setSelectedStoreCategory] = useState('powerups'); // Store category
    const [autoBattleActive, setAutoBattleActive] = useState(false);
    const [autoBattleSettings, setAutoBattleSettings] = useState({ 
      maxBattles: 10, 
      strategy: 'balanced',
      difficulty: 'medium' 
    });
    const [playerInventory, setPlayerInventory] = useState({
      powerups: [],
      weapons: [],
      armor: [],
      boosters: [],
      cosmetics: [],
      consumables: []
    });
    const [snpBalance, setSnpBalance] = useState(0); // Actual SNP token balance from wallet

    // Store items data
    const storeItems = [
      // Powerups
      { id: 1, name: 'Attack Boost', type: 'powerup', price: 1, currency: 'SNP', description: '+10% Attack for next battle', icon: '⚔️' },
      { id: 2, name: 'Defense Shield', type: 'powerup', price: 1.5, currency: 'SNP', description: '+15% Defense for next battle', icon: '🛡️' },
      { id: 3, name: 'Speed Potion', type: 'powerup', price: 1.2, currency: 'SNP', description: '+20% Speed for next battle', icon: '⚡' },
      { id: 9, name: 'Critical Strike', type: 'powerup', price: 2, currency: 'SNP', description: '+25% Critical chance', icon: '💥' },
      { id: 10, name: 'Health Elixir', type: 'powerup', price: 1.8, currency: 'SNP', description: '+30% Max HP', icon: '❤️' },
      { id: 11, name: 'Fury Buff', type: 'powerup', price: 2.5, currency: 'SNP', description: '+35% Damage for 3 turns', icon: '🔥' },
      
      // Weapons
      { id: 19, name: 'Iron Sword', type: 'weapon', price: 2, currency: 'SNP', description: '+15 Attack power', icon: '⚔️', stats: { attack: 15 } },
      { id: 20, name: 'Lightning Spear', type: 'weapon', price: 3, currency: 'SNP', description: '+25 Attack + Speed', icon: '🔱', stats: { attack: 25, speed: 5 } },
      { id: 21, name: 'Dragon Blade', type: 'weapon', price: 4.5, currency: 'SNP', description: '+40 Attack + Fire dmg', icon: '🗡️', stats: { attack: 40 } },
      { id: 22, name: 'Shadow Dagger', type: 'weapon', price: 3.5, currency: 'SNP', description: '+30 Attack + Stealth', icon: '🔪', stats: { attack: 30, speed: 8 } },
      { id: 23, name: 'Holy Hammer', type: 'weapon', price: 4, currency: 'SNP', description: '+35 Attack + Heal', icon: '🔨', stats: { attack: 35, defense: 5 } },
      { id: 24, name: 'Void Staff', type: 'weapon', price: 5, currency: 'SNP', description: '+50 Magic power', icon: '🪄', stats: { attack: 50 } },
      
      // Armor
      { id: 25, name: 'Leather Vest', type: 'armor', price: 1.5, currency: 'SNP', description: '+10 Defense', icon: '🦺', stats: { defense: 10 } },
      { id: 26, name: 'Steel Plate', type: 'armor', price: 2.5, currency: 'SNP', description: '+20 Defense', icon: '🛡️', stats: { defense: 20 } },
      { id: 27, name: 'Dragon Scale', type: 'armor', price: 4, currency: 'SNP', description: '+35 Defense + Fire resist', icon: '🐲', stats: { defense: 35 } },
      { id: 28, name: 'Crystal Guard', type: 'armor', price: 3.5, currency: 'SNP', description: '+30 Defense + Magic resist', icon: '💠', stats: { defense: 30 } },
      { id: 29, name: 'Shadow Armor', type: 'armor', price: 4.5, currency: 'SNP', description: '+40 Defense + Evasion', icon: '🌑', stats: { defense: 40, speed: 5 } },
      { id: 30, name: 'Titan Plate', type: 'armor', price: 5, currency: 'SNP', description: '+50 Defense + HP boost', icon: '⚙️', stats: { defense: 50 } },
      
      // Boosts
      { id: 4, name: 'XP Multiplier', type: 'boost', price: 2, currency: 'SNP', description: '2x XP for 1 hour', icon: '📈', stats: { power: 5 } },
      { id: 5, name: 'Currency Booster', type: 'boost', price: 2.5, currency: 'SNP', description: '1.5x SNP earnings for 1 hour', icon: '💰', stats: { power: 8 } },
      { id: 12, name: 'Mega XP Booster', type: 'boost', price: 3.5, currency: 'SNP', description: '3x XP for 30 minutes', icon: '🚀', stats: { power: 12 } },
      { id: 13, name: 'Lucky Charm', type: 'boost', price: 3, currency: 'SNP', description: '2x Drop rate for 1 hour', icon: '🍀', stats: { power: 10 } },
      { id: 14, name: 'Victory Streak', type: 'boost', price: 4, currency: 'SNP', description: '+50% rewards on win streak', icon: '🏆', stats: { power: 15 } },
      { id: 15, name: 'Gem Generator', type: 'boost', price: 4.5, currency: 'SNP', description: 'Earn 1 gem per battle', icon: '💎', stats: { power: 18 } },
      
      // Cosmetics
      { id: 6, name: 'Golden Crown', type: 'cosmetic', price: 5, currency: 'SNP', description: 'Legendary headgear', icon: '👑', stats: { attack: 8, defense: 5 } },
      { id: 7, name: 'Dragon Wings', type: 'cosmetic', price: 4.5, currency: 'SNP', description: 'Epic back item', icon: '🐉', stats: { speed: 10, attack: 3 } },
      { id: 8, name: 'Cyber Armor', type: 'cosmetic', price: 3.5, currency: 'SNP', description: 'Futuristic armor set', icon: '🤖', stats: { defense: 8, speed: 2 } },
      { id: 16, name: 'Shadow Cloak', type: 'cosmetic', price: 4, currency: 'SNP', description: 'Mysterious dark cape', icon: '🦇', stats: { speed: 8, defense: 3 } },
      { id: 17, name: 'Phoenix Aura', type: 'cosmetic', price: 4.8, currency: 'SNP', description: 'Flaming aura effect', icon: '🔥', stats: { attack: 10, speed: 5 } },
      { id: 18, name: 'Ice Crown', type: 'cosmetic', price: 3.8, currency: 'SNP', description: 'Frozen royal headpiece', icon: '❄️', stats: { defense: 10, attack: 2 } }
    ];

    // Leaderboard state must be declared before useEffect that uses it
    const [leaderboardType, setLeaderboardType] = useState('experience');
    const [leaderboardTimeframe, setLeaderboardTimeframe] = useState('all');
  // ...existing code...
  const createBattle = async () => {
    if (!wallet.connected) {
      setNotif('Wallet not connected');
      return;
    }

    if (!program) {
      setNotif('Program not loaded yet, please wait...');
      return;
    }

    if (parseFloat(stake) < minStake) {
      setNotif(`Minimum stake is ${minStake} SNP`);
      return;
    }

    if (playerStats.currency < parseFloat(stake) + battleFee) {
      setNotif(`Need ${parseFloat(stake) + battleFee} SNP (${stake} stake + ${battleFee} fee). You have ${playerStats.currency.toFixed(2)} SNP`);
      return;
    }

    setLoading(true);
    try {
      // Use existing createBattleOnChain function
      await createBattleOnChain(
        program,
        provider,
        parseFloat(stake),
        nftMint || null
      );
      
      // Refresh balance after transaction
      await fetchSnpBalance();
      
      setNotif('Battle created successfully!');
      setView('lobby'); // Go back to lobby
      refreshBattles();
    } catch (error) {
      console.error('Battle creation failed:', error);
      setNotif(`Failed to create battle: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  // Join Battle with Strategy
  const joinBattle = async (battle) => {
    if (!wallet.connected || !program) return;

    if (playerStats.currency < battleFee) {
      setNotif(`Need ${battleFee} SNP for battle fee`);
      return;
    }

    setLoading(true);
    try {
      // Use existing joinBattleOnChain function  
      await joinBattleOnChain(
        program,
        provider,
        battle.pubkey,
        parseFloat(stake)
      );
      
      setPlayerStats(prev => ({
        ...prev,
        currency: prev.currency - battleFee,
        battlesPlayed: prev.battlesPlayed + 1
      }));
      
      setNotif('Joined battle with ' + selectedStrategy + ' strategy!');
      refreshBattles();
    } catch (error) {
      console.error('Join battle failed:', error);
      setNotif('Failed to join battle');
    } finally {
      setLoading(false);
    }
  };

  // Auto-Battle System
  const startAutoBattle = async () => {
    if (!wallet.connected || !program) {
      setNotif('Please connect wallet first!');
      return;
    }
    
    try {
      setLoading(true);
      setAutoBattleActive(true);
      setNotif('Starting auto-battle on blockchain...');
      
      const totalCost = autoBattleSettings.maxBattles * battleFee;
      
      // Check balance
      if (playerStats.currency < totalCost) {
        setNotif(`Insufficient funds! Need ${totalCost} SNP`);
        setAutoBattleActive(false);
        setLoading(false);
        return;
      }
      
      // Get player stats PDA
      const [playerStatsPDA] = await PublicKey.findProgramAddress(
        [Buffer.from('player_stats'), wallet.publicKey.toBuffer()],
        program.programId
      );
      
      // Check if player_stats account exists, if not create it first
      try {
        await program.account.playerStats.fetch(playerStatsPDA);
      } catch (error) {
        setNotif('Initializing player stats account...');
        // Account doesn't exist, initialize it
        // Try both camelCase and snake_case for compatibility
        const initMethod = program.methods.initPlayerStats || program.methods.init_player_stats;
        const initTx = await initMethod()
          .accounts({
            player: wallet.publicKey,
            playerStats: playerStatsPDA,
            systemProgram: SystemProgram.programId
          })
          .rpc();
        
        await connection.confirmTransaction(initTx, 'confirmed');
        setNotif('Player stats initialized! Starting auto-battle...');
      }
      
      // Convert strategy to Anchor enum format (object with lowercase variant name)
      const strategyMap = {
        aggressive: { aggressive: {} },
        defensive: { defensive: {} },
        balanced: { balanced: {} }
      };
      const strategyEnum = strategyMap[autoBattleSettings.strategy || 'balanced'];
      
      // Convert difficulty to number (1 = easy, 2 = medium, 3 = hard)
      const difficultyMap = { easy: 1, medium: 2, hard: 3 };
      const difficulty = difficultyMap[autoBattleSettings.difficulty] || 2;
      
      // Get token accounts
      const playerTokenAccount = await getAssociatedTokenAddress(
        SNP_TOKEN_MINT,
        wallet.publicKey
      );
      
      const adminWallet = new PublicKey('FQR4mZbcqUeZKqHmvj5wsHhCQNeFuKomjh4vtSmJGvdH');
      const adminTokenAccount = await getAssociatedTokenAddress(
        SNP_TOKEN_MINT,
        adminWallet
      );
      
      // Call batch_auto_battle instruction
      const tx = await program.methods
        .batchAutoBattle(
          autoBattleSettings.maxBattles,
          strategyEnum,
          difficulty
        )
        .accounts({
          player: wallet.publicKey,
          playerStats: playerStatsPDA,
          playerToken: playerTokenAccount,
          adminToken: adminTokenAccount,
          tokenProgram: TOKEN_PROGRAM_ID,
          owner: wallet.publicKey
        })
        .rpc();
      
      setNotif('Auto-battle transaction sent! Waiting for confirmation...');
      
      // Wait for confirmation
      await connection.confirmTransaction(tx, 'confirmed');
      
      // Refresh player stats from blockchain
      const statsAccount = await program.account.playerStats.fetch(playerStatsPDA);
      setPlayerStats(prev => ({
        ...prev,
        level: statsAccount.level,
        experience: Number(statsAccount.exp),
        wins: statsAccount.wins,
        losses: statsAccount.losses,
        winStreak: statsAccount.winStreak,
        battlesPlayed: statsAccount.wins + statsAccount.losses
      }));
      
      setNotif(`✅ Auto-battle completed! ${autoBattleSettings.maxBattles} battles on-chain`);
      
    } catch (error) {
      console.error('Auto-battle error:', error);
      setNotif(`Auto-battle failed: ${error.message}`);
    } finally {
      setAutoBattleActive(false);
      setLoading(false);
    }
  };

  const stopAutoBattle = () => {
    setAutoBattleActive(false);
    setNotif('Auto-battle stopped! (Current transaction will complete)');
  };

  // XP and Level System
  const checkLevelUp = () => {
    const currentLevel = playerStats.level;
    const currentXP = playerStats.experience;
    const xpForNextLevel = currentLevel * 100;
    
    if (currentXP >= xpForNextLevel) {
      const newLevel = currentLevel + 1;
      const bonusGems = newLevel * 5;
      
      setPlayerStats(prev => ({
        ...prev,
        level: newLevel,
        gems: prev.gems + bonusGems,
        nextLevelExp: newLevel * 100
      }));
      
      setNotif(`LEVEL UP! Welcome to Level ${newLevel}! +${bonusGems} Gems bonus!`);
    }
  };

  // Purchase Store Item
  const purchaseItem = async (item) => {
    const cost = item.price;
    const currency = item.currency || 'SNP'; // Default to SNP
    
    if (!wallet.connected) {
      setNotif('Connect wallet to purchase items');
      return;
    }

    if (currency === 'SNP' && snpBalance < cost) {
      setNotif(`Insufficient SNP. Need ${cost} SNP, you have ${snpBalance.toFixed(2)} SNP`);
      return;
    }
    
    if (currency === 'Gems' && playerStats.gems < cost) {
      setNotif(`Insufficient Gems. Need ${cost} Gems`);
      return;
    }
    
    setLoading(true);
    try {
      if (currency === 'SNP') {
        // Real blockchain transaction for SNP purchases
        console.log('💳 Processing SNP payment...');
        await purchaseStoreItem(connection, wallet, cost);
        
        // Refresh balance after transaction
        await fetchSnpBalance();
        
        setNotif(`✅ Purchased ${item.name} for ${cost} SNP!`);
      } else {
        // Gems are in-game currency (no blockchain transaction)
        setPlayerStats(prev => ({ ...prev, gems: prev.gems - cost }));
        setNotif(`Purchased ${item.name} for ${cost} Gems!`);
      }
      
      // Add to inventory
      const inventoryKey = getInventoryKey(item.type);
      const newInventory = {
        ...playerInventory,
        [inventoryKey]: [...playerInventory[inventoryKey], { ...item, id: Date.now() }]
      };
      setPlayerInventory(newInventory);
      
      // Save to localStorage
      if (wallet.publicKey) {
        localStorage.setItem(
          `snp_arena_inventory_${wallet.publicKey.toString()}`,
          JSON.stringify(newInventory)
        );
      }
      
      setTimeout(() => setNotif(''), 3000);
    } catch (error) {
      console.error('Purchase failed:', error);
      setNotif(`❌ Purchase failed: ${error.message}`);
      setTimeout(() => setNotif(''), 5000);
    } finally {
      setLoading(false);
    }
  };

  // Equip Item to Loadout
  const getInventoryKey = (type) => {
    switch (type) {
      case 'powerup': return 'powerups';
      case 'weapon': return 'weapons';
      case 'armor': return 'armor';
      case 'boost': return 'boosters';
      case 'booster': return 'boosters';
      case 'cosmetic': return 'cosmetics';
      case 'consumable': return 'consumables';
      default: return 'powerups';
    }
  };

  const equipItem = (item, slot) => {
    setCurrentLoadout(prev => ({ ...prev, [slot || item.type]: item }));
    setNotif(`Equipped ${item.name} to ${slot || item.type} slot!`);
  };

  const unequipItem = (slot) => {
    setCurrentLoadout(prev => ({ ...prev, [slot]: null }));
    setNotif(`Unequipped ${slot} item`);
  };

  // Strategy System
  const updateStrategy = (newStrategy) => {
    setSelectedStrategy(newStrategy);
    setNotif(`Strategy changed to ${newStrategy}`);
  };

  const saveLoadout = (slot) => {
    const loadoutToSave = slot !== undefined ? slot : activeLoadoutSlot;
    const newSavedLoadouts = [...savedLoadouts];
    newSavedLoadouts[loadoutToSave] = { ...currentLoadout };
    setSavedLoadouts(newSavedLoadouts);
    localStorage.setItem(
      `snp_arena_loadouts_${wallet.publicKey?.toString()}`,
      JSON.stringify(newSavedLoadouts)
    );
    setNotif(`Loadout ${loadoutToSave + 1} saved successfully!`);
  };

  const loadSavedLoadout = (slot) => {
    const loadoutToLoad = slot !== undefined ? slot : activeLoadoutSlot;
    if (savedLoadouts[loadoutToLoad] && Object.keys(savedLoadouts[loadoutToLoad]).length > 0) {
      setCurrentLoadout(savedLoadouts[loadoutToLoad]);
      setActiveLoadoutSlot(loadoutToLoad);
      setNotif(`Loadout ${loadoutToLoad + 1} loaded!`);
    } else {
      setNotif(`Loadout ${loadoutToLoad + 1} is empty!`);
    }
  };

  const switchLoadout = (slot) => {
    setActiveLoadoutSlot(slot);
    if (savedLoadouts[slot] && Object.keys(savedLoadouts[slot]).length > 0) {
      setCurrentLoadout(savedLoadouts[slot]);
      setNotif(`Switched to Loadout ${slot + 1}`);
    } else {
      setNotif(`Loadout ${slot + 1} is empty`);
    }
  };

  // Fetch SNP token balance from wallet
  const fetchSnpBalance = async () => {
    if (!wallet.publicKey || !connection) return;
    
    try {
      // Get associated token account for SNP token
      const tokenAccount = await getAssociatedTokenAddress(
        SNP_TOKEN_MINT,
        wallet.publicKey
      );
      
      // Get account info
      const accountInfo = await getAccount(connection, tokenAccount);
      const balance = Number(accountInfo.amount) / 1000000; // Convert from lamports (6 decimals)
      
      console.log("💰 SNP Balance:", balance);
      setSnpBalance(balance);
      
      // Update player stats currency with actual balance
      setPlayerStats(prev => ({
        ...prev,
        currency: balance
      }));
    } catch (error) {
      console.error('Error fetching SNP balance:', error);
      // Token account might not exist yet
      setSnpBalance(0);
    }
  };

  // Load player stats from backend
  const loadPlayerStats = async () => {
    if (!wallet.publicKey) return;
    
    try {
      const response = await fetch(`${API_BASE}/leaderboard/player/${wallet.publicKey.toString()}`);
      if (response.ok) {
        const data = await response.json();
        if (data) {
          setPlayerStats(prev => ({
            ...prev,
            wins: data.wins || 0,
            losses: data.losses || 0,
            totalBattles: data.totalBattles || 0,
            winStreak: data.winStreak || 0,
            rank: data.rank || 'Rookie'
          }));
        }
      }
    } catch (error) {
      console.error('Error loading player stats:', error);
    }
  };

  // Load leaderboard from backend
  const loadLeaderboard = async () => {
    try {
      const response = await fetch(`${API_BASE}/leaderboard?type=${leaderboardType}&timeframe=${leaderboardTimeframe}`);
      if (response.ok) {
        const data = await response.json();
        setLeaderboard({
          count: data.count || data.leaderboard?.length || 0,
          entries: data.leaderboard || []
        });
      }
    } catch (error) {
      console.error('Error loading leaderboard:', error);
    }
  };

  // Refresh battles from backend
  const refreshBattles = async () => {
    if (!wallet.publicKey) return;
    
    try {
      const response = await fetch(`${API_BASE}/battles/${wallet.publicKey.toString()}`);
      if (response.ok) {
        const data = await response.json();
        // Update battle history if endpoint returns data
      }
    } catch (error) {
      console.error('Error loading battles:', error);
    }
  };

  // Training System
  const startTraining = (type) => {
    setLoading(true);
    
    setTimeout(() => {
      const xpGained = {
        'combat': 10,
        'strategy': 8,
        'skills': 12
      }[type] || 10;
      
      setPlayerStats(prev => ({
        ...prev,
        experience: prev.experience + xpGained
      }));
      
      setNotif(`${type} training complete! +${xpGained} XP`);
      checkLevelUp();
      setLoading(false);
    }, 1500);
  };
  // Helper functions for battle simulation
  const generateAIOpponent = (difficulty) => {
    const baseStats = {
      easy: { attack: 10, defense: 8, speed: 6 },
      medium: { attack: 15, defense: 12, speed: 10 },
      hard: { attack: 20, defense: 16, speed: 14 }
    };
    return baseStats[difficulty] || baseStats.medium;
  };

  const simulateBattle = (player, opponent, strategy) => {
    const playerStats = calculateBattlePower(player, strategy);
    const opponentPower = opponent.attack + opponent.defense + opponent.speed;
    
    // Speed determines who attacks first
    let playerHP = 100 + (playerStats.defense * 2);
    let opponentHP = 100 + (opponent.defense * 2);
    
    // Battle simulation with crits and dodges - skill-based, not rigged
    for (let round = 0; round < 10; round++) {
      // Determine turn order based on speed (faster goes first)
      const playerGoesFirst = playerStats.speed >= opponent.speed;
      
      if (playerGoesFirst || round % 2 === 0) {
        // Player's turn
        let damage = playerStats.attack;
        
        // Critical hit calculation (based on your crit chance)
        if (Math.random() * 100 < playerStats.critChance) {
          damage *= 1.5;
        }
        
        // Dodge calculation (opponent's dodge chance)
        const opponentDodgeChance = opponent.dodgeChance || 5; // Base 5% dodge
        if (Math.random() * 100 > opponentDodgeChance) {
          opponentHP -= damage;
        }
        
        if (opponentHP <= 0) return true; // Player wins!
      }
      
      if (!playerGoesFirst || round % 2 === 1) {
        // Opponent's turn
        let damage = opponent.attack || 10;
        
        // Opponent crit (base 5% chance)
        if (Math.random() * 100 < 5) {
          damage *= 1.3;
        }
        
        // Player dodge calculation (your dodge chance)
        if (Math.random() * 100 > playerStats.dodgeChance) {
          playerHP -= damage;
        }
        
        if (playerHP <= 0) return false; // Player loses
      }
    }
    
    // If battle goes full 10 rounds, compare remaining HP (fair tiebreaker)
    if (playerHP === opponentHP) {
      // If tied, higher total power wins (skill-based)
      return playerStats.totalPower > opponentPower;
    }
    return playerHP > opponentHP;
  };

  const calculateBattlePower = (stats, strategy) => {
    let basePower = stats.level * 10;
    let attack = stats.level * 5;
    let defense = stats.level * 3;
    let speed = stats.level * 2;
    
    // Add equipment bonuses
    if (currentLoadout.weapon?.stats) {
      if (currentLoadout.weapon.stats.attack) attack += currentLoadout.weapon.stats.attack;
      if (currentLoadout.weapon.stats.speed) speed += currentLoadout.weapon.stats.speed;
      if (currentLoadout.weapon.stats.defense) defense += currentLoadout.weapon.stats.defense;
    }
    if (currentLoadout.armor?.stats) {
      if (currentLoadout.armor.stats.defense) defense += currentLoadout.armor.stats.defense;
      if (currentLoadout.armor.stats.speed) speed += currentLoadout.armor.stats.speed;
    }
    if (currentLoadout.powerup?.stats) {
      if (currentLoadout.powerup.stats.attack) attack += currentLoadout.powerup.stats.attack;
      if (currentLoadout.powerup.stats.defense) defense += currentLoadout.powerup.stats.defense;
      if (currentLoadout.powerup.stats.speed) speed += currentLoadout.powerup.stats.speed;
    }
    if (currentLoadout.boost?.stats) {
      Object.values(currentLoadout.boost.stats).forEach(value => basePower += value);
    }
    if (currentLoadout.cosmetic?.stats) {
      if (currentLoadout.cosmetic.stats.attack) attack += currentLoadout.cosmetic.stats.attack;
      if (currentLoadout.cosmetic.stats.defense) defense += currentLoadout.cosmetic.stats.defense;
      if (currentLoadout.cosmetic.stats.speed) speed += currentLoadout.cosmetic.stats.speed;
    }
    
    // Apply strategy multipliers with detailed stats
    let finalPower = basePower;
    let strategyBonus = {
      attack: 0,
      defense: 0,
      speed: 0,
      critChance: 0,
      dodgeChance: 0
    };
    
    switch (strategy) {
      case 'aggressive':
        // High risk, high reward - +30% attack, -20% defense, +15% crit
        strategyBonus.attack = attack * 0.3;
        strategyBonus.defense = -defense * 0.2;
        strategyBonus.critChance = 15;
        finalPower = basePower * 1.25;
        break;
        
      case 'defensive':
        // Tank build - +40% defense, -10% attack, +20% damage reduction
        strategyBonus.defense = defense * 0.4;
        strategyBonus.attack = -attack * 0.1;
        strategyBonus.dodgeChance = 20;
        finalPower = basePower * 1.15;
        break;
        
      case 'balanced':
        // All-rounder - +15% all stats, consistent damage
        strategyBonus.attack = attack * 0.15;
        strategyBonus.defense = defense * 0.15;
        strategyBonus.speed = speed * 0.15;
        strategyBonus.critChance = 10;
        strategyBonus.dodgeChance = 10;
        finalPower = basePower * 1.2;
        break;
        
      case 'speedster':
        // Hit fast and first - +40% speed, +25% crit, -15% defense
        strategyBonus.speed = speed * 0.4;
        strategyBonus.critChance = 25;
        strategyBonus.defense = -defense * 0.15;
        finalPower = basePower * 1.18;
        break;
        
      case 'berserker':
        // Glass cannon - +50% attack, -30% defense, +20% crit
        strategyBonus.attack = attack * 0.5;
        strategyBonus.defense = -defense * 0.3;
        strategyBonus.critChance = 20;
        finalPower = basePower * 1.3;
        break;
        
      case 'counter':
        // Tactical counter - +30% defense, +35% dodge, counterattack on dodge
        strategyBonus.defense = defense * 0.3;
        strategyBonus.dodgeChance = 35;
        finalPower = basePower * 1.12;
        break;
        
      default:
        finalPower = basePower;
    }
    
    return {
      totalPower: Math.floor(finalPower + strategyBonus.attack + strategyBonus.defense),
      attack: Math.floor(attack + strategyBonus.attack),
      defense: Math.floor(defense + strategyBonus.defense),
      speed: Math.floor(speed + strategyBonus.speed),
      critChance: strategyBonus.critChance,
      dodgeChance: strategyBonus.dodgeChance,
      strategy: strategy
    };
  };



  // Quick Match System
  const startQuickMatch = async () => {
    if (!wallet.connected) {
      setNotif('Connect wallet to start quick match');
      return;
    }

    if (playerStats.currency < battleFee) {
      setNotif(`Insufficient SNP. Need ${battleFee} SNP for battle fee`);
      return;
    }

    setLoading(true);
    setNotif('Finding opponent...');
    
    // Simulate matchmaking delay
    setTimeout(() => {
      const aiOpponent = generateAIOpponent('medium');
      const battleResult = simulateBattle(playerStats, aiOpponent, selectedStrategy);
      
      if (battleResult) {
        const xpGained = 20 + Math.floor(Math.random() * 15);
        const tokensEarned = 25 + Math.floor(Math.random() * 20);
        
        setPlayerStats(prev => ({
          ...prev,
          wins: prev.wins + 1,
          experience: prev.experience + xpGained,
          currency: prev.currency + tokensEarned - battleFee,
          winStreak: prev.winStreak + 1,
          battlesPlayed: prev.battlesPlayed + 1
        }));
        
        setNotif(`VICTORY! +${xpGained} XP, +${tokensEarned} SNP`);
      } else {
        const xpGained = 8;
        
        setPlayerStats(prev => ({
          ...prev,
          losses: prev.losses + 1,
          experience: prev.experience + xpGained,
          currency: prev.currency - battleFee,
          winStreak: 0,
          battlesPlayed: prev.battlesPlayed + 1
        }));
        
        setNotif(`DEFEAT! +${xpGained} XP`);
      }
      
      checkLevelUp();
      setLoading(false);
    }, 2000);
  };

  // Initialize anchor program when wallet ready
  useEffect(() => {
    if (!wallet || !wallet.publicKey || !connection) return;
    
    const initProgram = async () => {
      try {
        console.log("🔄 Initializing SNP Arena program...");
        const result = await initAnchorProvider(wallet, connection);
        if (result && result.program) {
          setProgram(result.program);
          setProvider(result.provider);
          setPlayerLoaded(true);
          console.log("✅ Program loaded successfully");
        } else {
          console.warn("⚠️ Program initialization returned null");
        }
      } catch (error) {
        console.error("❌ Error initializing program:", error);
      }
    };
    
    initProgram();
  }, [wallet, connection]);

  // Fetch SNP balance when wallet connects
  useEffect(() => {
    if (wallet.connected && wallet.publicKey) {
      console.log("✅ Wallet connected:", wallet.publicKey.toString());
      fetchSnpBalance();
      // Refresh balance every 10 seconds
      const interval = setInterval(fetchSnpBalance, 10000);
      return () => clearInterval(interval);
    } else {
      console.log("⚠️ Wallet not connected");
      setSnpBalance(0);
    }
  }, [wallet.connected, wallet.publicKey, connection]);

  // Load backend data when wallet connects
  useEffect(() => {
    if (wallet.connected && wallet.publicKey) {
      loadPlayerStats();
      loadLeaderboard();
      loadSavedLoadout();
      refreshBattles();
      
      // Load saved inventory from localStorage
      const savedInventory = localStorage.getItem(`snp_arena_inventory_${wallet.publicKey.toString()}`);
      if (savedInventory) {
        try {
          setPlayerInventory(JSON.parse(savedInventory));
        } catch (e) {
          console.error('Failed to load inventory:', e);
        }
      }
      
      // Load saved profile from localStorage
      const savedProfile = localStorage.getItem(`snp_arena_profile_${wallet.publicKey.toString()}`);
      if (savedProfile) {
        try {
          const profile = JSON.parse(savedProfile);
          setPlayerStats(prev => ({
            ...prev,
            name: profile.name || prev.name,
            avatar: profile.avatar || '👤'
          }));
        } catch (e) {
          console.error('Failed to load profile:', e);
        }
      }
    }
  }, [wallet.connected, wallet.publicKey]);

  // Reload leaderboard when filters change
  useEffect(() => {
    if (wallet.connected) {
      loadLeaderboard();
    }
  }, [leaderboardType, leaderboardTimeframe]);

  // Auto-save player stats periodically
  useEffect(() => {
    const interval = setInterval(() => {
      if (wallet.connected && playerLoaded) {
        // Auto-save player progress to backend
        savePlayerProgress();
      }
    }, 30000); // Save every 30 seconds

    return () => clearInterval(interval);
  }, [wallet.connected, playerLoaded]);

  // Check for level ups when XP changes
  useEffect(() => {
    checkLevelUp();
  }, [playerStats.experience]);

  // Auto-dismiss notifications after 4 seconds
  useEffect(() => {
    if (notif) {
      const timer = setTimeout(() => {
        setNotif('');
      }, 4000);
      return () => clearTimeout(timer);
    }
  }, [notif]);

  const savePlayerProgress = async () => {
    if (!wallet.connected) return;
    
    try {
      await apiCall(`/players/stats/${wallet.publicKey.toString()}`, {
        method: 'PUT',
        body: JSON.stringify({
          level: playerStats.level,
          experience: playerStats.experience,
          wins: playerStats.wins,
          losses: playerStats.losses,
          totalEarnings: playerStats.totalEarnings,
          battlesPlayed: playerStats.battlesPlayed,
          winStreak: playerStats.winStreak
        })
      });
    } catch (error) {
      console.error('Failed to save player progress:', error);
    }
  };


  // Complete gaming interface with internal tabs
  return (
    <Layout collapsed={collapsed} setCollapsed={setCollapsed}>
      <div className={styles.arenaContainer}>
        {/* Wallet Connection Check */}
        {!wallet.connected ? (
          <div className={styles.connectPrompt}>
            <h1>Welcome to SNP Arena</h1>
            <p>Please connect your wallet to start playing</p>
            <p style={{ marginTop: '1rem', fontSize: '0.9rem', opacity: 0.7 }}>Your SNP token balance will be displayed once connected</p>
          </div>
        ) : (
          <>
        {/* Main Header */}
        <div className={styles.header}>
          <h1 className={styles.gameTitle}>SNP Arena</h1>
          <div className={styles.playerHUD}>
            <div className={styles.playerLevel}>Level {playerStats.level}</div>
            <div className={styles.playerExp}>{playerStats.experience} XP</div>
            <div className={styles.playerWins}>{playerStats.wins}W - {playerStats.losses}L</div>
            <div className={styles.playerLevel} style={{ background: 'rgba(34, 197, 94, 0.1)', border: '1px solid rgba(34, 197, 94, 0.3)', color: '#22c55e' }}>
              {snpBalance.toFixed(2)} SNP
            </div>
          </div>
        </div>

          {/* Internal Tab Navigation */}
          <div className={styles.tabNavigation}>
            {['BATTLE', 'CHARACTER', 'STORE', 'INVENTORY', 'STRATEGY', 'OFFLINE', 'LEADERBOARD'].map(tab => (
              <button
                key={tab}
                className={`${styles.tabButton} ${activeTab === tab ? styles.activeTab : ''}`}
                onClick={() => setActiveTab(tab)}
              >
                {tab}
              </button>
            ))}
          </div>

          {/* Notifications */}
          {notif && <div className={styles.notification}>{notif}</div>}
          
          {/* Battle Creation Modal */}
          {view === 'create' && (
            <div className={styles.modalOverlay}>
              <div className={styles.createBattleModal}>
                <h2>Create New Battle</h2>
                
                <div className={styles.formGroup}>
                  <label>Stake Amount (SNP)</label>
                  <input 
                    type="number" 
                    value={stake} 
                    onChange={(e) => setStake(e.target.value)}
                    min={minStake}
                    className={styles.stakeInput}
                  />
                  <small>Minimum: {minStake} SNP + {battleFee} SNP battle fee</small>
                </div>
                
                <div className={styles.formGroup}>
                  <label>NFT Mint (optional)</label>
                  <input 
                    type="text" 
                    value={nftMint} 
                    onChange={(e) => setNftMint(e.target.value)}
                    placeholder="Paste NFT mint address"
                    className={styles.nftInput}
                  />
                </div>
                
                <div className={styles.battleSummary}>
                  <h3>Battle Summary</h3>
                  <div>Stake: {stake} SNP</div>
                  <div>Battle Fee: {battleFee} SNP</div>
                  <div>Total Cost: {parseFloat(stake) + battleFee} SNP</div>
                  <div>Your Balance: {playerStats.currency} SNP</div>
                </div>
                
                <div className={styles.modalActions}>
                  <button 
                    className={styles.createBtn}
                    onClick={createBattle}
                    disabled={loading || parseFloat(stake) < minStake || playerStats.currency < parseFloat(stake) + battleFee}
                  >
                    {loading ? 'Creating...' : 'Create Battle'}
                  </button>
                  <button 
                    className={styles.cancelBtn}
                    onClick={() => setView('lobby')}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Tab Content */}
          <div className={styles.tabContent}>
          {activeTab === 'BATTLE' && (
            <div className={styles.battleInterface}>
              <div className={styles.battleHeader}>
                <h2>Battle Arena</h2>
                <div className={styles.battleStats}>
                  <span>Active Battles: {battles.length}</span>
                  <span>Your Rank: #{playerStats.rank}</span>
                </div>
              </div>

              <div className={styles.battleActions}>
                <button 
                  className={styles.createBattleBtn} 
                  onClick={() => setView('create')}
                  disabled={loading}
                >
                  Create New Battle ({minStake} SNP min)
                </button>
                <button 
                  className={styles.quickMatchBtn}
                  onClick={startQuickMatch}
                  disabled={loading || playerStats.currency < battleFee}
                >
                  Quick Match ({battleFee} SNP fee)
                </button>
                <button className={styles.refreshBtn} onClick={() => refreshBattles()}>
                  Refresh Battles
                </button>
              </div>

              <div className={styles.activeBattles}>
                <h3>Available Battles</h3>
                <div className={styles.battlesGrid}>
                  {battles.length === 0 ? (
                    <div className={styles.emptyBattles}>No active battles</div>
                  ) : (
                    battles.map((battle) => (
                      <div key={battle.id} className={styles.battleCard}>
                        <div className={styles.battleCardHeader}>
                          <span className={styles.battleId}>#{battle.id}</span>
                          <span className={`${styles.battleStatus} ${styles[battle.status.toLowerCase()]}`}>
                            {battle.status}
                          </span>
                        </div>
                        <div className={styles.battleInfo}>
                          <div>Stake: {battle.stake} SNP</div>
                          <div>Level: {battle.minLevel}+</div>
                        </div>
                        <div className={styles.battleActions}>
                          <button 
                            className={styles.joinBattleBtn}
                            onClick={() => joinBattle(battle)}
                            disabled={loading || battle.status !== 'Waiting'}
                          >
                            Join Battle ({battle.fee} SNP fee)
                          </button>
                          <button className={styles.spectateBtn}>Spectate</button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'CHARACTER' && (
            <div className={styles.characterInterface}>
              <div className={styles.characterHeader}>
                <h2>Character Profile</h2>
              </div>
              
              <div className={styles.characterLayout}>
                <div className={styles.characterStats}>
                  <h3>Stats</h3>
                  <div className={styles.statsList}>
                    <div className={styles.statItem}>
                      <span>Level:</span>
                      <span>{playerStats.level}</span>
                    </div>
                    <div className={styles.statItem}>
                      <span>Experience:</span>
                      <span>{playerStats.experience}/{playerStats.nextLevelExp}</span>
                    </div>
                    <div className={styles.statItem}>
                      <span>Wins:</span>
                      <span>{playerStats.wins}</span>
                    </div>
                    <div className={styles.statItem}>
                      <span>Losses:</span>
                      <span>{playerStats.losses}</span>
                    </div>
                    <div className={styles.statItem}>
                      <span>Win Rate:</span>
                      <span>{((playerStats.wins / (playerStats.wins + playerStats.losses)) * 100).toFixed(1)}%</span>
                    </div>
                    <div className={styles.statItem}>
                      <span>Rank:</span>
                      <span>#{playerStats.rank}</span>
                    </div>
                  </div>
                </div>

                <div className={styles.characterCustomization}>
                  <h3>Customization</h3>
                  <div className={styles.customizationOptions}>
                    <div className={styles.avatarSection}>
                      <div className={styles.avatarPreview}>{playerStats.avatar || '👤'}</div>
                      <div className={styles.avatarGrid}>
                        {['👤', '🦸', '🧙', '🥷', '🤖', '👾', '👹', '🐉', '🦁', '🐺', '🦅', '🐯'].map(emoji => (
                          <button 
                            key={emoji}
                            className={`${styles.avatarOption} ${playerStats.avatar === emoji ? styles.selected : ''}`}
                            onClick={() => setPlayerStats(prev => ({...prev, avatar: emoji}))}
                          >
                            {emoji}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className={styles.nameSection}>
                      <input 
                        type="text" 
                        placeholder="Player Name" 
                        className={styles.nameInput}
                        value={playerStats.name}
                        onChange={(e) => setPlayerStats(prev => ({...prev, name: e.target.value}))}
                      />
                      <button 
                        className={styles.saveNameBtn}
                        onClick={async () => {
                          if (!wallet.connected) return;
                          
                          // Save to localStorage
                          localStorage.setItem(
                            `snp_arena_profile_${wallet.publicKey.toString()}`,
                            JSON.stringify({ name: playerStats.name, avatar: playerStats.avatar })
                          );
                          
                          // Save to backend
                          const response = await apiCall(`/players/stats/${wallet.publicKey.toString()}`, {
                            method: 'PUT',
                            body: JSON.stringify({ username: playerStats.name })
                          });
                          if (response.success) {
                            setNotif('✅ Profile updated!');
                            setTimeout(() => setNotif(''), 3000);
                          } else {
                            setNotif('✅ Profile saved locally!');
                            setTimeout(() => setNotif(''), 3000);
                          }
                        }}
                      >
                        Save
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'STORE' && (
            <div className={styles.storeInterface}>
              <div className={styles.storeHeader}>
                <h2>Arena Store</h2>
                <div className={styles.playerCurrency}>
                  <span className={styles.snpBalance}>SNP: {snpBalance.toFixed(2)}</span>
                  <span className={styles.gemsBalance}>Gems: {playerStats.gems}</span>
                </div>
              </div>

              <div className={styles.storeNavigation}>
                <div className={styles.storeCategories}>
                  {['powerups', 'weapons', 'armor', 'boosts', 'cosmetics'].map(category => (
                    <button 
                      key={category}
                      className={`${styles.categoryBtn} ${selectedStoreCategory === category ? styles.active : ''}`}
                      onClick={() => setSelectedStoreCategory(category)}
                    >
                      {category.charAt(0).toUpperCase() + category.slice(1)}
                    </button>
                  ))}
                </div>
                
                <div className={styles.inventoryToggle}>
                  <button 
                    className={styles.viewInventoryBtn}
                    onClick={() => setActiveTab('INVENTORY')}
                  >
                    View Inventory
                  </button>
                </div>
              </div>

              <div className={styles.storeGrid}>
                {storeItems
                  .filter(item => {
                    if (selectedStoreCategory === 'powerups') return item.type === 'powerup';
                    if (selectedStoreCategory === 'weapons') return item.type === 'weapon';
                    if (selectedStoreCategory === 'armor') return item.type === 'armor';
                    if (selectedStoreCategory === 'boosts') return item.type === 'boost';
                    if (selectedStoreCategory === 'cosmetics') return item.type === 'cosmetic';
                    return false;
                  })
                  .map((item) => (
                  <div key={item.id} className={styles.storeItem}>
                    <div className={`${styles.itemImage} ${styles[item.type]}`}></div>
                    <h4 className={styles.itemName}>{item.name}</h4>
                    <p className={styles.itemDescription}>{item.description}</p>
                    
                    {item.stats && (
                      <div className={styles.itemStats}>
                        {Object.entries(item.stats).map(([stat, value]) => (
                          <span key={stat} className={styles.statBonus}>
                            +{value} {stat.charAt(0).toUpperCase() + stat.slice(1)}
                          </span>
                        ))}
                      </div>
                    )}
                    
                    <div className={styles.itemPrice}>
                      {item.price} {item.currency}
                    </div>
                    
                    <button 
                      className={styles.buyBtn}
                      onClick={() => purchaseItem(item)}
                      disabled={
                        loading ||
                        (item.currency === 'SNP' && snpBalance < item.price) ||
                        (item.currency === 'Gems' && playerStats.gems < item.price)
                      }
                    >
                      {loading ? 'Processing...' :
                       (item.currency === 'SNP' && snpBalance < item.price) ||
                       (item.currency === 'Gems' && playerStats.gems < item.price)
                        ? 'Insufficient Funds' : `Purchase (${item.price} ${item.currency})`}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Inventory Tab */}
          {activeTab === 'INVENTORY' && (
            <div className={styles.inventoryInterface}>
              <div className={styles.inventoryHeader}>
                <h2>Inventory</h2>
                <button 
                  className={styles.backToStoreBtn}
                  onClick={() => setActiveTab('STORE')}
                >
                  Back to Store
                </button>
              </div>
              
              <div className={styles.inventoryGrid}>
                {Object.entries(playerInventory)
                  .filter(([category, items]) => items.length > 0) // Only show categories with items
                  .map(([category, items]) => (
                  <div key={category} className={styles.inventoryCategory}>
                    <h3 className={styles.categoryTitle}>
                      {category.charAt(0).toUpperCase() + category.slice(1)} 
                      <span className={styles.itemCount}>({items.length})</span>
                    </h3>
                    <div className={styles.categoryItems}>
                      {items.map((item) => (
                        <div key={item.id} className={styles.inventoryItem}>
                          <div className={styles.itemIcon}>{item.icon || '📦'}</div>
                          <div className={styles.itemDetails}>
                            <div className={styles.itemName}>{item.name}</div>
                            <div className={styles.itemDescription}>{item.description}</div>
                          </div>
                          <div className={styles.itemActions}>
                            {(item.type === 'weapon' || item.type === 'armor' || item.type === 'boost' || item.type === 'powerup') && (
                              <button 
                                className={styles.equipBtn}
                                onClick={() => equipItem(item, item.type)}
                                disabled={currentLoadout[item.type]?.id === item.id}
                              >
                                {currentLoadout[item.type]?.id === item.id ? '✓ Equipped' : 'Equip'}
                              </button>
                            )}
                            {(item.type === 'consumable' || item.type === 'booster' || item.type === 'cosmetic') && (
                              <button 
                                className={styles.useBtn}
                                onClick={() => {
                                  setNotif(`Used ${item.name}!`);
                                  // Remove from inventory after use
                                  setPlayerInventory(prev => ({
                                    ...prev,
                                    [category]: prev[category].filter(i => i.id !== item.id)
                                  }));
                                }}
                              >
                                Use
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
                {Object.values(playerInventory).every(items => items.length === 0) && (
                  <div className={styles.emptyInventory}>
                    <div className={styles.emptyIcon}>📦</div>
                    <h3>Your inventory is empty</h3>
                    <p>Purchase items from the store to get started!</p>
                    <button 
                      className={styles.goToStoreBtn}
                      onClick={() => setActiveTab('STORE')}
                    >
                      Go to Store
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'STRATEGY' && (
            <div className={styles.strategyInterface}>
              <div className={styles.strategyHeader}>
                <h2>Battle Strategy</h2>
                <div className={styles.battlePowerDisplay}>
                  Battle Power: {calculateBattlePower(playerStats, selectedStrategy).totalPower}
                </div>
              </div>

              <div className={styles.strategyLayout}>
                <div className={styles.loadoutSection}>
                  <div className={styles.loadoutHeader}>
                    <h3>Loadout Manager</h3>
                    <div className={styles.loadoutTabs}>
                      {[0, 1, 2].map(slot => (
                        <button
                          key={slot}
                          className={`${styles.loadoutTab} ${activeLoadoutSlot === slot ? styles.activeLoadoutTab : ''}`}
                          onClick={() => switchLoadout(slot)}
                        >
                          Loadout {slot + 1}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className={styles.loadoutSlots}>
                    <div className={styles.loadoutSlot}>
                      <div className={styles.slotHeader}>⚔️ Weapon</div>
                      <div className={styles.weaponSlot}>
                        {currentLoadout.weapon ? (
                          <div className={styles.equippedItem}>
                            <div className={styles.itemIcon}>{currentLoadout.weapon.icon || '⚔️'}</div>
                            <div className={styles.itemName}>{currentLoadout.weapon.name}</div>
                            <div className={styles.itemDescription}>{currentLoadout.weapon.description}</div>
                            <button 
                              className={styles.unequipBtn}
                              onClick={() => unequipItem('weapon')}
                            >
                              Unequip
                            </button>
                          </div>
                        ) : (
                          <div className={styles.emptySlot}>
                            <div>No Weapon</div>
                            <select 
                              className={styles.itemSelect}
                              onChange={(e) => {
                                const item = playerInventory.weapons.find(w => w.id === parseInt(e.target.value));
                                if (item) equipItem(item, 'weapon');
                              }}
                              value=""
                            >
                              <option value="">Select from inventory...</option>
                              {playerInventory.weapons.map(item => (
                                <option key={item.id} value={item.id}>{item.icon} {item.name}</option>
                              ))}
                            </select>
                          </div>
                        )}
                      </div>
                    </div>
                    
                    <div className={styles.loadoutSlot}>
                      <div className={styles.slotHeader}>🛡️ Armor</div>
                      <div className={styles.armorSlot}>
                        {currentLoadout.armor ? (
                          <div className={styles.equippedItem}>
                            <div className={styles.itemIcon}>{currentLoadout.armor.icon || '🛡️'}</div>
                            <div className={styles.itemName}>{currentLoadout.armor.name}</div>
                            <div className={styles.itemDescription}>{currentLoadout.armor.description}</div>
                            <button 
                              className={styles.unequipBtn}
                              onClick={() => unequipItem('armor')}
                            >
                              Unequip
                            </button>
                          </div>
                        ) : (
                          <div className={styles.emptySlot}>
                            <div>No Armor</div>
                            <select 
                              className={styles.itemSelect}
                              onChange={(e) => {
                                const item = playerInventory.armor.find(a => a.id === parseInt(e.target.value));
                                if (item) equipItem(item, 'armor');
                              }}
                              value=""
                            >
                              <option value="">Select from inventory...</option>
                              {playerInventory.armor.map(item => (
                                <option key={item.id} value={item.id}>{item.icon} {item.name}</option>
                              ))}
                            </select>
                          </div>
                        )}
                      </div>
                    </div>
                    
                    <div className={styles.loadoutSlot}>
                      <div className={styles.slotHeader}>⚡ Powerup</div>
                      <div className={styles.powerupSlot}>
                        {currentLoadout.powerup ? (
                          <div className={styles.equippedItem}>
                            <div className={styles.itemIcon}>{currentLoadout.powerup.icon || '⚡'}</div>
                            <div className={styles.itemName}>{currentLoadout.powerup.name}</div>
                            <div className={styles.itemDescription}>{currentLoadout.powerup.description}</div>
                            <button 
                              className={styles.unequipBtn}
                              onClick={() => unequipItem('powerup')}
                            >
                              Unequip
                            </button>
                          </div>
                        ) : (
                          <div className={styles.emptySlot}>
                            <div>No Powerup</div>
                            <select 
                              className={styles.itemSelect}
                              onChange={(e) => {
                                const item = playerInventory.powerups.find(p => p.id === parseInt(e.target.value));
                                if (item) equipItem(item, 'powerup');
                              }}
                              value=""
                            >
                              <option value="">Select from inventory...</option>
                              {playerInventory.powerups.map(item => (
                                <option key={item.id} value={item.id}>{item.icon} {item.name}</option>
                              ))}
                            </select>
                          </div>
                        )}
                      </div>
                    </div>
                    
                    <div className={styles.loadoutSlot}>
                      <div className={styles.slotHeader}>📈 Boost</div>
                      <div className={styles.boostSlot}>
                        {currentLoadout.boost ? (
                          <div className={styles.equippedItem}>
                            <div className={styles.itemIcon}>{currentLoadout.boost.icon || '📈'}</div>
                            <div className={styles.itemName}>{currentLoadout.boost.name}</div>
                            <div className={styles.itemDescription}>{currentLoadout.boost.description}</div>
                            <button 
                              className={styles.unequipBtn}
                              onClick={() => unequipItem('boost')}
                            >
                              Unequip
                            </button>
                          </div>
                        ) : (
                          <div className={styles.emptySlot}>
                            <div>No Boost</div>
                            <select 
                              className={styles.itemSelect}
                              onChange={(e) => {
                                const item = playerInventory.boosters.find(b => b.id === parseInt(e.target.value));
                                if (item) equipItem(item, 'boost');
                              }}
                              value=""
                            >
                              <option value="">Select from inventory...</option>
                              {playerInventory.boosters.map(item => (
                                <option key={item.id} value={item.id}>{item.icon} {item.name}</option>
                              ))}
                            </select>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className={styles.loadoutSlot}>
                      <div className={styles.slotHeader}>✨ Cosmetic</div>
                      <div className={styles.cosmeticSlot}>
                        {currentLoadout.cosmetic ? (
                          <div className={styles.equippedItem}>
                            <div className={styles.itemIcon}>{currentLoadout.cosmetic.icon || '✨'}</div>
                            <div className={styles.itemName}>{currentLoadout.cosmetic.name}</div>
                            <div className={styles.itemDescription}>{currentLoadout.cosmetic.description}</div>
                            <button 
                              className={styles.unequipBtn}
                              onClick={() => unequipItem('cosmetic')}
                            >
                              Unequip
                            </button>
                          </div>
                        ) : (
                          <div className={styles.emptySlot}>
                            <div>No Cosmetic</div>
                            <select 
                              className={styles.itemSelect}
                              onChange={(e) => {
                                const item = playerInventory.cosmetics.find(c => c.id === parseInt(e.target.value));
                                if (item) equipItem(item, 'cosmetic');
                              }}
                              value=""
                            >
                              <option value="">Select from inventory...</option>
                              {playerInventory.cosmetics.map(item => (
                                <option key={item.id} value={item.id}>{item.icon} {item.name}</option>
                              ))}
                            </select>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                  
                  <div className={styles.loadoutActions}>
                    <button className={styles.saveLoadoutBtn} onClick={() => saveLoadout()}>
                      💾 Save to Slot {activeLoadoutSlot + 1}
                    </button>
                    <button className={styles.clearLoadoutBtn} onClick={() => setCurrentLoadout({})}>
                      🗑️ Clear Loadout
                    </button>
                  </div>
                </div>

                <div className={styles.tacticsSection}>
                  <h3>Battle Tactics</h3>
                  <div className={styles.tacticsList}>
                    <div className={`${styles.tacticItem} ${selectedStrategy === 'aggressive' ? styles.selectedTactic : ''}`}>
                      <input 
                        type="radio" 
                        name="tactic" 
                        id="aggressive" 
                        checked={selectedStrategy === 'aggressive'}
                        onChange={() => updateStrategy('aggressive')}
                      />
                      <label htmlFor="aggressive">
                        <div className={styles.tacticHeader}>
                          <span className={styles.tacticName}>⚔️ Aggressive</span>
                          <span className={styles.powerMultiplier}>x1.25</span>
                        </div>
                        <span className={styles.tacticDescription}>High risk, high reward - Hit hard and fast</span>
                        <div className={styles.tacticStats}>
                          <span className={styles.statBonus}>+30% ATK</span>
                          <span className={styles.statPenalty}>-20% DEF</span>
                          <span className={styles.statBonus}>+15% Crit</span>
                        </div>
                      </label>
                    </div>

                    <div className={`${styles.tacticItem} ${selectedStrategy === 'defensive' ? styles.selectedTactic : ''}`}>
                      <input 
                        type="radio" 
                        name="tactic" 
                        id="defensive" 
                        checked={selectedStrategy === 'defensive'}
                        onChange={() => updateStrategy('defensive')}
                      />
                      <label htmlFor="defensive">
                        <div className={styles.tacticHeader}>
                          <span className={styles.tacticName}>🛡️ Defensive</span>
                          <span className={styles.powerMultiplier}>x1.15</span>
                        </div>
                        <span className={styles.tacticDescription}>Tank build - Survive and outlast opponents</span>
                        <div className={styles.tacticStats}>
                          <span className={styles.statPenalty}>-10% ATK</span>
                          <span className={styles.statBonus}>+40% DEF</span>
                          <span className={styles.statBonus}>+20% Dodge</span>
                        </div>
                      </label>
                    </div>

                    <div className={`${styles.tacticItem} ${selectedStrategy === 'balanced' ? styles.selectedTactic : ''}`}>
                      <input 
                        type="radio" 
                        name="tactic" 
                        id="balanced" 
                        checked={selectedStrategy === 'balanced'}
                        onChange={() => updateStrategy('balanced')}
                      />
                      <label htmlFor="balanced">
                        <div className={styles.tacticHeader}>
                          <span className={styles.tacticName}>⚖️ Balanced</span>
                          <span className={styles.powerMultiplier}>x1.20</span>
                        </div>
                        <span className={styles.tacticDescription}>All-rounder - Reliable and consistent</span>
                        <div className={styles.tacticStats}>
                          <span className={styles.statBonus}>+15% ATK</span>
                          <span className={styles.statBonus}>+15% DEF</span>
                          <span className={styles.statBonus}>+15% SPD</span>
                        </div>
                      </label>
                    </div>

                    <div className={`${styles.tacticItem} ${selectedStrategy === 'speedster' ? styles.selectedTactic : ''}`}>
                      <input 
                        type="radio" 
                        name="tactic" 
                        id="speedster" 
                        checked={selectedStrategy === 'speedster'}
                        onChange={() => updateStrategy('speedster')}
                      />
                      <label htmlFor="speedster">
                        <div className={styles.tacticHeader}>
                          <span className={styles.tacticName}>⚡ Speedster</span>
                          <span className={styles.powerMultiplier}>x1.18</span>
                        </div>
                        <span className={styles.tacticDescription}>Strike first - Attack before enemy can react</span>
                        <div className={styles.tacticStats}>
                          <span className={styles.statBonus}>+40% SPD</span>
                          <span className={styles.statBonus}>+25% Crit</span>
                          <span className={styles.statPenalty}>-15% DEF</span>
                        </div>
                      </label>
                    </div>

                    <div className={`${styles.tacticItem} ${selectedStrategy === 'berserker' ? styles.selectedTactic : ''}`}>
                      <input 
                        type="radio" 
                        name="tactic" 
                        id="berserker" 
                        checked={selectedStrategy === 'berserker'}
                        onChange={() => updateStrategy('berserker')}
                      />
                      <label htmlFor="berserker">
                        <div className={styles.tacticHeader}>
                          <span className={styles.tacticName}>🔥 Berserker</span>
                          <span className={styles.powerMultiplier}>x1.30</span>
                        </div>
                        <span className={styles.tacticDescription}>Glass cannon - Maximum damage, minimum defense</span>
                        <div className={styles.tacticStats}>
                          <span className={styles.statBonus}>+50% ATK</span>
                          <span className={styles.statPenalty}>-30% DEF</span>
                          <span className={styles.statBonus}>+20% Crit</span>
                        </div>
                      </label>
                    </div>

                    <div className={`${styles.tacticItem} ${selectedStrategy === 'counter' ? styles.selectedTactic : ''}`}>
                      <input 
                        type="radio" 
                        name="tactic" 
                        id="counter" 
                        checked={selectedStrategy === 'counter'}
                        onChange={() => updateStrategy('counter')}
                      />
                      <label htmlFor="counter">
                        <div className={styles.tacticHeader}>
                          <span className={styles.tacticName}>🎯 Counter</span>
                          <span className={styles.powerMultiplier}>x1.12</span>
                        </div>
                        <span className={styles.tacticDescription}>Tactical counter - Dodge and counterattack</span>
                        <div className={styles.tacticStats}>
                          <span className={styles.statBonus}>+30% DEF</span>
                          <span className={styles.statBonus}>+35% Dodge</span>
                          <span className={styles.statSpecial}>Counterattack</span>
                        </div>
                      </label>
                    </div>
                  </div>
                  
                  <div className={styles.strategyStats}>
                    <h4>📊 Current Battle Stats</h4>
                    <div className={styles.strategyBonus}>
                      {(() => {
                        const stats = calculateBattlePower(playerStats, selectedStrategy);
                        return (
                          <>
                            <div className={styles.statDisplay}>
                              <span className={styles.statLabel}>⚔️ Attack:</span>
                              <span className={styles.statValue}>{stats.attack}</span>
                            </div>
                            <div className={styles.statDisplay}>
                              <span className={styles.statLabel}>🛡️ Defense:</span>
                              <span className={styles.statValue}>{stats.defense}</span>
                            </div>
                            <div className={styles.statDisplay}>
                              <span className={styles.statLabel}>⚡ Speed:</span>
                              <span className={styles.statValue}>{stats.speed}</span>
                            </div>
                            <div className={styles.statDisplay}>
                              <span className={styles.statLabel}>💥 Crit Chance:</span>
                              <span className={styles.statValue}>{stats.critChance}%</span>
                            </div>
                            <div className={styles.statDisplay}>
                              <span className={styles.statLabel}>🎯 Dodge Chance:</span>
                              <span className={styles.statValue}>{stats.dodgeChance}%</span>
                            </div>
                            <div className={styles.statDisplay}>
                              <span className={styles.statLabel}>💪 Total Power:</span>
                              <span className={styles.statValue}>{stats.totalPower}</span>
                            </div>
                          </>
                        );
                      })()}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'OFFLINE' && (
            <div className={styles.offlineInterface}>
              <div className={styles.offlineHeader}>
                <h2>Offline Mode</h2>
                <div className={styles.offlineStatus}>
                  Status: {autoBattleActive ? 'AUTO-BATTLE ACTIVE' : 'Offline'}
                </div>
              </div>

              <div className={styles.offlineLayout}>
                <div className={styles.trainingSection}>
                  <h3>Training Modes</h3>
                  <button 
                    className={styles.trainingBtn}
                    onClick={() => startTraining('combat')}
                    disabled={loading}
                  >
                    Combat Training (+10 XP)
                  </button>
                  <button 
                    className={styles.trainingBtn}
                    onClick={() => startTraining('strategy')}
                    disabled={loading}
                  >
                    Strategy Practice (+8 XP)
                  </button>
                  <button 
                    className={styles.trainingBtn}
                    onClick={() => startTraining('skills')}
                    disabled={loading}
                  >
                    Skill Challenges (+12 XP)
                  </button>
                </div>

                <div className={styles.autoBattleSection}>
                  <h3>Auto-Battle System</h3>
                  
                  <div className={styles.autoBattleSettings}>
                    <div className={styles.settingGroup}>
                      <label>Max Battles:</label>
                      <select 
                        value={autoBattleSettings.maxBattles}
                        onChange={(e) => setAutoBattleSettings(prev => ({...prev, maxBattles: parseInt(e.target.value)}))}
                        disabled={autoBattleActive}
                      >
                        <option value={5}>5 Battles</option>
                        <option value={10}>10 Battles</option>
                        <option value={25}>25 Battles</option>
                        <option value={50}>50 Battles</option>
                      </select>
                    </div>
                    
                    <div className={styles.settingGroup}>
                      <label>Difficulty:</label>
                      <select 
                        value={autoBattleSettings.difficulty}
                        onChange={(e) => setAutoBattleSettings(prev => ({...prev, difficulty: e.target.value}))}
                        disabled={autoBattleActive}
                      >
                        <option value="easy">Easy AI</option>
                        <option value="medium">Medium AI</option>
                        <option value="hard">Hard AI</option>
                      </select>
                    </div>
                    
                    <div className={styles.settingGroup}>
                      <label>Strategy:</label>
                      <select 
                        value={autoBattleSettings.strategy}
                        onChange={(e) => setAutoBattleSettings(prev => ({...prev, strategy: e.target.value}))}
                        disabled={autoBattleActive}
                      >
                        <option value="aggressive">Aggressive</option>
                        <option value="defensive">Defensive</option>
                        <option value="balanced">Balanced</option>
                      </select>
                    </div>
                  </div>
                  
                  <div className={styles.autoBattleInfo}>
                    <div>Cost per battle: {battleFee} SNP</div>
                    <div>Total cost: {autoBattleSettings.maxBattles * battleFee} SNP</div>
                    <div>Your balance: {playerStats.currency} SNP</div>
                  </div>
                  
                  <div className={styles.autoBattleControls}>
                    {!autoBattleActive ? (
                      <button 
                        className={styles.startAutoBattleBtn}
                        onClick={startAutoBattle}
                        disabled={playerStats.currency < autoBattleSettings.maxBattles * battleFee}
                      >
                        Start Auto-Battle
                      </button>
                    ) : (
                      <button 
                        className={styles.stopAutoBattleBtn}
                        onClick={stopAutoBattle}
                      >
                        Stop Auto-Battle
                      </button>
                    )}
                  </div>
                </div>

                <div className={styles.simulationSection}>
                  <h3>Single AI Battles</h3>
                  <button 
                    className={styles.simulationBtn}
                    onClick={() => startQuickMatch()}
                    disabled={loading || playerStats.currency < battleFee}
                  >
                    vs Easy AI ({battleFee} SNP)
                  </button>
                  <button 
                    className={styles.simulationBtn}
                    onClick={() => startQuickMatch()}
                    disabled={loading || playerStats.currency < battleFee}
                  >
                    vs Medium AI ({battleFee} SNP)
                  </button>
                  <button 
                    className={styles.simulationBtn}
                    onClick={() => startQuickMatch()}
                    disabled={loading || playerStats.currency < battleFee}
                  >
                    vs Hard AI ({battleFee} SNP)
                  </button>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'LEADERBOARD' && (
            <div className={styles.leaderboardInterface}>
              <div className={styles.leaderboardHeader}>
                <h2>Global Leaderboard</h2>
                <div className={styles.leaderboardFilters}>
                  <button 
                    className={`${styles.filterBtn} ${leaderboardTimeframe === 'all' ? styles.active : ''}`}
                    onClick={() => setLeaderboardTimeframe('all')}
                  >
                    All Time
                  </button>
                  <button 
                    className={`${styles.filterBtn} ${leaderboardTimeframe === 'week' ? styles.active : ''}`}
                    onClick={() => setLeaderboardTimeframe('week')}
                  >
                    This Week
                  </button>
                  <button 
                    className={`${styles.filterBtn} ${leaderboardTimeframe === 'month' ? styles.active : ''}`}
                    onClick={() => setLeaderboardTimeframe('month')}
                  >
                    This Month
                  </button>
                </div>
                <div className={styles.leaderboardTypes}>
                  <select 
                    value={leaderboardType} 
                    onChange={(e) => setLeaderboardType(e.target.value)}
                    className={styles.typeSelect}
                  >
                    <option value="experience">By Experience</option>
                    <option value="wins">By Wins</option>
                    <option value="winStreak">By Win Streak</option>
                    <option value="level">By Level</option>
                  </select>
                </div>
              </div>

              <div className={styles.leaderboardTable}>
                <div className={styles.leaderboardHeader}>
                  <span>Rank</span>
                  <span>Player</span>
                  <span>Level</span>
                  <span>Wins</span>
                  <span>Win Rate</span>
                  <span>Points</span>
                </div>
                {(leaderboard.entries || []).map((player, index) => (
                  <div key={player.id || index} className={styles.leaderboardRow}>
                    <span className={styles.rank}>#{index + 1}</span>
                    <span className={styles.playerName}>{player.name || player.walletAddress?.slice(0, 8)}</span>
                    <span className={styles.level}>{player.level || 1}</span>
                    <span className={styles.wins}>{player.wins || 0}</span>
                    <span className={styles.winRate}>{player.winRate || '0.0'}%</span>
                    <span className={styles.points}>{player.points || player.totalEarnings || 0}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

        {/* Footer with game info */}
        </div> {/* Close tabContent */}
        <footer className={styles.gameFooter}>
          <div className={styles.gameVersion}>SNP Arena v2.1.0</div>
          <div className={styles.serverStatus}>Server: Online</div>
        </footer>
        </>
        )}
      </div>
    </Layout>
  );
}
