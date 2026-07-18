"use client";
import { useState, useEffect } from "react";
import { useWallet } from "@solana/wallet-adapter-react";
import Sidebar from "../components/Sidebar";
import styles from "../styles/BattleArena.module.css";
import { fetchUserNFTs, calculateBattlePower, simulateBattle } from "../utils/nftUtils";
import audioManager from "../utils/audioManager";

export default function BattleArena() {
  const { publicKey, signTransaction } = useWallet();
  
  // State
  const [collapsed, setCollapsed] = useState(false);
  const [activeTab, setActiveTab] = useState('collection'); // 'collection', 'arena', 'battles'
  
  // NFT Collection state
  const [userNFTs, setUserNFTs] = useState([]);
  const [loadingNFTs, setLoadingNFTs] = useState(false);
  const [selectedNFT, setSelectedNFT] = useState(null);
  const [filterRarity, setFilterRarity] = useState('all');
  const [sortBy, setSortBy] = useState('power'); // 'power', 'name', 'rarity'
  
  // Character state (legacy - now using NFTs)
  const [characters, setCharacters] = useState([]);
  const [selectedCharacter, setSelectedCharacter] = useState(null);
  const [loadingCharacters, setLoadingCharacters] = useState(false);
  
  // Battle state
  const [battles, setBattles] = useState([]);
  const [activeBattle, setActiveBattle] = useState(null);
  const [battleInProgress, setBattleInProgress] = useState(false);
  const [battleResult, setBattleResult] = useState(null);
  const [arenaLevel, setArenaLevel] = useState(1);
  
  // Arena stats
  const [arenaStats, setArenaStats] = useState([]);
  
  // Audio settings
  const [audioSettings, setAudioSettings] = useState(audioManager.getSettings());
  const [showAudioSettings, setShowAudioSettings] = useState(false);
  
  // Modals
  const [showCreateCharacter, setShowCreateCharacter] = useState(false);
  const [showBattleModal, setShowBattleModal] = useState(false);
  const [showNFTDetails, setShowNFTDetails] = useState(false);
  
  // Form state
  const [nftAddress, setNftAddress] = useState('');
  const [characterName, setCharacterName] = useState('');
  const [creating, setCreating] = useState(false);

  // Load user data on wallet connection
  useEffect(() => {
    if (publicKey) {
      initializeAudio();
      loadUserNFTs();
      loadCharacters();
      loadBattles();
    }
  }, [publicKey]);

  // Initialize audio system
  const initializeAudio = async () => {
    try {
      await audioManager.preloadSounds();
      audioManager.playMusic('menu-theme');
      console.log('Audio system initialized');
    } catch (error) {
      console.warn('Audio initialization failed:', error);
    }
  };

  // Load user's NFT collection
  const loadUserNFTs = async () => {
    if (!publicKey) return;
    
    setLoadingNFTs(true);
    try {
      audioManager.playSound('button-click');
      const nfts = await fetchUserNFTs(publicKey.toString());
      setUserNFTs(nfts);
      
      // Auto-select the most powerful NFT
      if (nfts.length > 0 && !selectedNFT) {
        const mostPowerful = nfts.reduce((prev, current) => 
          calculateBattlePower(current) > calculateBattlePower(prev) ? current : prev
        );
        setSelectedNFT(mostPowerful);
        audioManager.playSound('character-select');
      }
      
      console.log(`Loaded ${nfts.length} battle-ready NFTs`);
    } catch (error) {
      console.error('Error loading user NFTs:', error);
    } finally {
      setLoadingNFTs(false);
    }
  };

  const loadCharacters = async () => {
    if (!publicKey) return;
    
    setLoadingCharacters(true);
    try {
      const response = await fetch(`/api/character?walletAddress=${publicKey.toString()}`);
      const data = await response.json();
      
      if (data.success) {
        setCharacters(data.characters);
        if (!selectedCharacter && data.characters.length > 0) {
          setSelectedCharacter(data.characters[0]);
        }
      }
    } catch (error) {
      console.error('Error loading characters:', error);
    } finally {
      setLoadingCharacters(false);
    }
  };

  const loadBattles = async () => {
    if (!publicKey) return;
    
    try {
      const response = await fetch('/api/battle?page=1&limit=10');
      const data = await response.json();
      
      if (data.success) {
        setBattles(data.battles);
        setArenaStats(data.arenaStats);
      }
    } catch (error) {
      console.error('Error loading battles:', error);
    }
  };

  const createCharacter = async () => {
    if (!publicKey || !nftAddress || !characterName) return;
    
    setCreating(true);
    try {
      const response = await fetch('/api/character', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nftAddress,
          walletAddress: publicKey.toString(),
          name: characterName
        })
      });
      
      const data = await response.json();
      
      if (data.success) {
        setShowCreateCharacter(false);
        setNftAddress('');
        setCharacterName('');
        loadCharacters();
      } else {
        alert(data.error);
      }
    } catch (error) {
      console.error('Error creating character:', error);
      alert('Failed to create character');
    } finally {
      setCreating(false);
    }
  };

  const startArenaBattle = async () => {
    if (!selectedNFT) {
      audioManager.playSound('button-click');
      alert('Please select an NFT fighter first!');
      return;
    }
    
    setBattleInProgress(true);
    audioManager.playSound('battle-start');
    audioManager.stopMusic();
    audioManager.playMusic('battle-theme');
    
    try {
      // Generate a random opponent NFT (in a real app, this would be matchmaking)
      const opponents = userNFTs.filter(nft => nft.id !== selectedNFT.id);
      let opponent;
      
      if (opponents.length > 0) {
        // Use another user NFT as opponent
        opponent = opponents[Math.floor(Math.random() * opponents.length)];
      } else {
        // Generate AI opponent if no other NFTs
        opponent = generateAIOpponent(arenaLevel);
      }
      
      // Simulate the battle
      const battleOutcome = simulateBattle(selectedNFT, opponent);
      
      // Play battle sequence with sounds
      await playBattleSequence(selectedNFT, opponent, battleOutcome);
      
      // Show battle result
      setBattleResult(battleOutcome);
      setActiveBattle({
        id: Date.now(),
        attacker: selectedNFT,
        defender: opponent,
        result: battleOutcome,
        timestamp: new Date()
      });
      setShowBattleModal(true);
      
      // Update NFT stats (experience, wins/losses)
      updateNFTStats(selectedNFT, battleOutcome.winner.id === selectedNFT.id);
      
    } catch (error) {
      console.error('Error starting battle:', error);
      audioManager.playSound('defeat-sound');
      alert('Battle failed to start');
    } finally {
      setBattleInProgress(false);
    }
  };

  // Filter and sort NFTs for display
  const getFilteredNFTs = () => {
    let filtered = [...userNFTs];
    
    // Filter by rarity
    if (filterRarity !== 'all') {
      filtered = filtered.filter(nft => nft.rarity.toLowerCase() === filterRarity.toLowerCase());
    }
    
    // Sort NFTs
    filtered.sort((a, b) => {
      switch (sortBy) {
        case 'power':
          return calculateBattlePower(b) - calculateBattlePower(a);
        case 'name':
          return a.name.localeCompare(b.name);
        case 'rarity':
          const rarityOrder = { 'Common': 1, 'Uncommon': 2, 'Rare': 3, 'Epic': 4, 'Legendary': 5 };
          return (rarityOrder[b.rarity] || 0) - (rarityOrder[a.rarity] || 0);
        case 'level':
          return (b.level || 1) - (a.level || 1);
        default:
          return 0;
      }
    });
    
    return filtered;
  };

  // Handle NFT selection with sound
  const selectNFT = (nft) => {
    audioManager.playSound('character-select');
    setSelectedNFT(nft);
  };

  // Handle tab changes with sound
  const changeTab = (tab) => {
    audioManager.playSound('button-click');
    setActiveTab(tab);
  };

  // Audio settings handlers
  const toggleAudio = () => {
    audioManager.toggleAudio();
    setAudioSettings(audioManager.getSettings());
    audioManager.playSound('button-click');
  };

  const updateMasterVolume = (volume) => {
    audioManager.setMasterVolume(volume);
    setAudioSettings(audioManager.getSettings());
  };

  const updateMusicVolume = (volume) => {
    audioManager.setMusicVolume(volume);
    setAudioSettings(audioManager.getSettings());
  };

  const updateSFXVolume = (volume) => {
    audioManager.setSFXVolume(volume);
    setAudioSettings(audioManager.getSettings());
  };

  // Play battle sequence with sound effects
  const playBattleSequence = async (nft1, nft2, outcome) => {
    return new Promise((resolve) => {
      const sequence = [
        () => audioManager.playSound('countdown'),
        () => {
          audioManager.playNFTBattleSound(nft1, 'attack');
          setTimeout(() => audioManager.playSound('impact'), 200);
        },
        () => {
          audioManager.playNFTBattleSound(nft2, 'attack');
          setTimeout(() => audioManager.playSound('impact'), 200);
        },
        () => {
          // Final decisive action
          audioManager.playNFTBattleSound(outcome.winner, 'special');
          setTimeout(() => audioManager.playSound('critical-hit'), 300);
        },
        () => {
          // Victory/defeat sounds
          if (outcome.winner.id === nft1.id) {
            audioManager.playSound('victory-fanfare');
            audioManager.playSound('crowd-cheer');
          } else {
            audioManager.playSound('defeat-sound');
            audioManager.playSound('crowd-boo');
          }
          
          audioManager.stopMusic();
          setTimeout(() => audioManager.playMusic('victory-theme'), 1000);
          resolve();
        }
      ];

      // Execute sequence with delays
      sequence.forEach((action, index) => {
        setTimeout(action, index * 800);
      });

      // Resolve after all actions complete
      setTimeout(resolve, sequence.length * 800 + 1000);
    });
  };

  // Generate AI opponent based on arena level
  const generateAIOpponent = (level) => {
    const aiOpponent = {
      id: `ai-opponent-${Date.now()}`,
      name: `Arena Champion Lv.${level}`,
      image: '/assets/ai-opponent.png',
      collection: 'Arena Champions',
      attributes: [],
      battleStats: {
        attack: 40 + (level * 5),
        defense: 45 + (level * 4),
        speed: 50 + (level * 3),
        health: 80 + (level * 8),
        magic: 35 + (level * 4),
        luck: 50 + (level * 2)
      },
      rarity: level > 5 ? 'Epic' : level > 3 ? 'Rare' : 'Uncommon',
      level: level,
      experience: level * 100,
      wins: level * 3,
      losses: Math.floor(level * 0.5),
      isAI: true
    };
    
    return aiOpponent;
  };

  // Update NFT battle statistics
  const updateNFTStats = (nft, won) => {
    const updatedNFTs = userNFTs.map(n => {
      if (n.id === nft.id) {
        return {
          ...n,
          experience: n.experience + (won ? 15 : 5),
          wins: n.wins + (won ? 1 : 0),
          losses: n.losses + (won ? 0 : 1),
          level: Math.floor((n.experience + (won ? 15 : 5)) / 100) + 1,
          lastBattle: new Date()
        };
      }
      return n;
    });
    
    setUserNFTs(updatedNFTs);
    
    if (won) {
      audioManager.playSound('level-up');
      audioManager.playSound('coins-earned');
    }
  };

  const executeBattleRounds = async (battleId) => {
    try {
      while (true) {
        const response = await fetch('/api/battle/execute', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            battleId,
            walletAddress: publicKey.toString()
          })
        });
        
        const data = await response.json();
        
        if (data.success) {
          setActiveBattle(data.battle);
          
          if (data.battle.completed) {
            // Battle finished - reload character data
            setTimeout(() => {
              loadCharacters();
              loadBattles();
            }, 2000);
            break;
          }
          
          // Wait before next round
          await new Promise(resolve => setTimeout(resolve, 2000));
        } else {
          break;
        }
      }
    } catch (error) {
      console.error('Error executing battle:', error);
    }
  };

  const restCharacter = async (characterId) => {
    try {
      const response = await fetch('/api/character', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          characterId,
          walletAddress: publicKey.toString(),
          action: 'rest',
          data: {}
        })
      });
      
      const data = await response.json();
      if (data.success) {
        loadCharacters();
      }
    } catch (error) {
      console.error('Error resting character:', error);
    }
  };

  return (
    <div className={styles.container}>
      <Sidebar collapsed={collapsed} setCollapsed={setCollapsed} />
      
      <div className={styles.content}>
          {/* Header */}
          <div className={styles.header}>
            <h1>Battle Arena</h1>
            <p>Train your NFT characters and compete in epic battles</p>
          </div>

          {!publicKey ? (
            <div className={styles.connectWallet}>
              <h2>Connect Your Wallet</h2>
              <p>Connect your wallet to access the Battle Arena</p>
            </div>
          ) : (
            <div>
              {/* Navigation Tabs */}
              <div className={styles.tabs}>
                <button 
                  className={`${styles.tab} ${activeTab === 'collection' ? styles.active : ''}`}
                  onClick={() => changeTab('collection')}
                  onMouseEnter={() => audioManager.playSound('button-hover')}
                >
                  🎨 NFT Collection
                </button>
                <button 
                  className={`${styles.tab} ${activeTab === 'arena' ? styles.active : ''}`}
                  onClick={() => changeTab('arena')}
                  onMouseEnter={() => audioManager.playSound('button-hover')}
                >
                  ⚔️ Battle Arena
                </button>
                <button 
                  className={`${styles.tab} ${activeTab === 'battles' ? styles.active : ''}`}
                  onClick={() => changeTab('battles')}
                  onMouseEnter={() => audioManager.playSound('button-hover')}
                >
                  📜 Battle History
                </button>
                <button 
                  className={`${styles.tab} ${showAudioSettings ? styles.active : ''}`}
                  onClick={() => setShowAudioSettings(!showAudioSettings)}
                  onMouseEnter={() => audioManager.playSound('button-hover')}
                >
                  🔊 Audio Settings
                </button>
              </div>

              {/* Audio Settings Panel */}
              {showAudioSettings && (
                <div className={styles.audioSettings}>
                  <h3>🎵 Audio Settings</h3>
                  <div className={styles.settingRow}>
                    <label>Audio Enabled:</label>
                    <button 
                      className={`${styles.toggleButton} ${audioSettings.isEnabled ? styles.enabled : ''}`}
                      onClick={toggleAudio}
                    >
                      {audioSettings.isEnabled ? '🔊 ON' : '🔇 OFF'}
                    </button>
                  </div>
                  <div className={styles.settingRow}>
                    <label>Master Volume:</label>
                    <input 
                      type="range" 
                      min="0" 
                      max="1" 
                      step="0.1" 
                      value={audioSettings.masterVolume}
                      onChange={(e) => updateMasterVolume(parseFloat(e.target.value))}
                    />
                    <span>{Math.round(audioSettings.masterVolume * 100)}%</span>
                  </div>
                  <div className={styles.settingRow}>
                    <label>Music Volume:</label>
                    <input 
                      type="range" 
                      min="0" 
                      max="1" 
                      step="0.1" 
                      value={audioSettings.musicVolume}
                      onChange={(e) => updateMusicVolume(parseFloat(e.target.value))}
                    />
                    <span>{Math.round(audioSettings.musicVolume * 100)}%</span>
                  </div>
                  <div className={styles.settingRow}>
                    <label>SFX Volume:</label>
                    <input 
                      type="range" 
                      min="0" 
                      max="1" 
                      step="0.1" 
                      value={audioSettings.sfxVolume}
                      onChange={(e) => updateSFXVolume(parseFloat(e.target.value))}
                    />
                    <span>{Math.round(audioSettings.sfxVolume * 100)}%</span>
                  </div>
                </div>
              )}

              {/* NFT Collection Tab */}
              {activeTab === 'collection' && (
                <div className={styles.collectionSection}>
                  <div className={styles.sectionHeader}>
                    <h2>🎨 Your NFT Battle Collection</h2>
                    <div className={styles.collectionStats}>
                      <span>Total NFTs: {userNFTs.length}</span>
                      <span>Battle Ready: {userNFTs.filter(nft => nft.isReady).length}</span>
                      {selectedNFT && <span>Selected: {selectedNFT.name}</span>}
                    </div>
                  </div>

                  {/* Filters and Sorting */}
                  <div className={styles.filterBar}>
                    <div className={styles.filterGroup}>
                      <label>Filter by Rarity:</label>
                      <select 
                        value={filterRarity} 
                        onChange={(e) => setFilterRarity(e.target.value)}
                        onMouseEnter={() => audioManager.playSound('button-hover')}
                      >
                        <option value="all">All Rarities</option>
                        <option value="common">Common</option>
                        <option value="uncommon">Uncommon</option>
                        <option value="rare">Rare</option>
                        <option value="epic">Epic</option>
                        <option value="legendary">Legendary</option>
                      </select>
                    </div>
                    <div className={styles.filterGroup}>
                      <label>Sort by:</label>
                      <select 
                        value={sortBy} 
                        onChange={(e) => setSortBy(e.target.value)}
                        onMouseEnter={() => audioManager.playSound('button-hover')}
                      >
                        <option value="power">Battle Power</option>
                        <option value="name">Name</option>
                        <option value="rarity">Rarity</option>
                        <option value="level">Level</option>
                      </select>
                    </div>
                    <button 
                      className={styles.refreshButton}
                      onClick={loadUserNFTs}
                      disabled={loadingNFTs}
                      onMouseEnter={() => audioManager.playSound('button-hover')}
                    >
                      {loadingNFTs ? '🔄 Loading...' : '🔄 Refresh'}
                    </button>
                  </div>

                  {loadingNFTs ? (
                    <div className={styles.loading}>
                      <div className={styles.loadingSpinner}></div>
                      <p>Loading your NFT collection...</p>
                    </div>
                  ) : userNFTs.length === 0 ? (
                    <div className={styles.emptyState}>
                      <div className={styles.emptyIcon}>🎮</div>
                      <h3>No Battle-Ready NFTs Found</h3>
                      <p>We couldn't find any NFTs in your wallet that can be used for battles.</p>
                      <p>Make sure you have NFTs with metadata in your connected wallet.</p>
                      <button 
                        className={styles.primaryButton}
                        onClick={loadUserNFTs}
                        onMouseEnter={() => audioManager.playSound('button-hover')}
                      >
                        🔄 Refresh Collection
                      </button>
                    </div>
                  ) : (
                    <div className={styles.nftGrid}>
                      {getFilteredNFTs().map(nft => (
                        <div 
                          key={nft.id} 
                          className={`${styles.nftCard} ${selectedNFT?.id === nft.id ? styles.selected : ''}`}
                          onClick={() => selectNFT(nft)}
                        >
                          <div className={styles.nftImageContainer}>
                            <img 
                              src={nft.image || '/assets/nft-placeholder.png'} 
                              alt={nft.name}
                              className={styles.nftImage}
                              onError={(e) => {
                                e.target.src = '/assets/nft-placeholder.png';
                              }}
                            />
                            <div className={`${styles.rarityBadge} ${styles[nft.rarity?.toLowerCase()]}`}>
                              {nft.rarity}
                            </div>
                            {selectedNFT?.id === nft.id && (
                              <div className={styles.selectedOverlay}>
                                <span>⚔️ SELECTED</span>
                              </div>
                            )}
                          </div>
                          
                          <div className={styles.nftInfo}>
                            <h4 className={styles.nftName}>{nft.name}</h4>
                            <p className={styles.nftCollection}>{nft.collection}</p>
                            
                            <div className={styles.battleStats}>
                              <div className={styles.powerScore}>
                                Power: {calculateBattlePower(nft)}
                              </div>
                              <div className={styles.levelInfo}>
                                Lv.{nft.level || 1} ({nft.experience || 0} XP)
                              </div>
                            </div>
                            
                            <div className={styles.winLossRecord}>
                              <span className={styles.wins}>🏆 {nft.wins || 0}</span>
                              <span className={styles.losses}>💀 {nft.losses || 0}</span>
                            </div>
                            
                            <div className={styles.statsPreview}>
                              <div className={styles.statBar}>
                                <span>ATK</span>
                                <div className={styles.statBarFill} style={{width: `${nft.battleStats?.attack || 50}%`}}></div>
                                <span>{nft.battleStats?.attack || 50}</span>
                              </div>
                              <div className={styles.statBar}>
                                <span>DEF</span>
                                <div className={styles.statBarFill} style={{width: `${nft.battleStats?.defense || 50}%`}}></div>
                                <span>{nft.battleStats?.defense || 50}</span>
                              </div>
                              <div className={styles.statBar}>
                                <span>SPD</span>
                                <div className={styles.statBarFill} style={{width: `${nft.battleStats?.speed || 50}%`}}></div>
                                <span>{nft.battleStats?.speed || 50}</span>
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Arena Tab */}
              {activeTab === 'arena' && (
                <div className={styles.arenaSection}>
                  <div className={styles.arenaHeader}>
                    <h2>⚔️ Battle Arena</h2>
                    <p>Challenge AI opponents or simulate battles with your NFT collection</p>
                  </div>

                  {selectedNFT ? (
                    <div className={styles.arenaControls}>
                      <div className={styles.selectedFighter}>
                        <div className={styles.fighterCard}>
                          <img 
                            src={selectedNFT.image || '/assets/nft-placeholder.png'} 
                            alt={selectedNFT.name}
                            className={styles.fighterImage}
                          />
                          <div className={styles.fighterInfo}>
                            <h3>{selectedNFT.name}</h3>
                            <p className={styles.fighterCollection}>{selectedNFT.collection}</p>
                            <div className={styles.fighterStats}>
                              <div className={styles.powerDisplay}>
                                Battle Power: {calculateBattlePower(selectedNFT)}
                              </div>
                              <div className={styles.levelDisplay}>
                                Level {selectedNFT.level || 1} ({selectedNFT.experience || 0} XP)
                              </div>
                              <div className={styles.recordDisplay}>
                                Record: {selectedNFT.wins || 0}W - {selectedNFT.losses || 0}L
                              </div>
                            </div>
                            
                            <div className={styles.detailedStats}>
                              <div className={styles.statRow}>
                                <span>Attack:</span>
                                <div className={styles.statBar}>
                                  <div 
                                    className={styles.statFill} 
                                    style={{width: `${selectedNFT.battleStats?.attack || 50}%`}}
                                  ></div>
                                </div>
                                <span>{selectedNFT.battleStats?.attack || 50}</span>
                              </div>
                              <div className={styles.statRow}>
                                <span>Defense:</span>
                                <div className={styles.statBar}>
                                  <div 
                                    className={styles.statFill} 
                                    style={{width: `${selectedNFT.battleStats?.defense || 50}%`}}
                                  ></div>
                                </div>
                                <span>{selectedNFT.battleStats?.defense || 50}</span>
                              </div>
                              <div className={styles.statRow}>
                                <span>Speed:</span>
                                <div className={styles.statBar}>
                                  <div 
                                    className={styles.statFill} 
                                    style={{width: `${selectedNFT.battleStats?.speed || 50}%`}}
                                  ></div>
                                </div>
                                <span>{selectedNFT.battleStats?.speed || 50}</span>
                              </div>
                              <div className={styles.statRow}>
                                <span>Health:</span>
                                <div className={styles.statBar}>
                                  <div 
                                    className={styles.statFill} 
                                    style={{width: `${selectedNFT.battleStats?.health || 100}%`}}
                                  ></div>
                                </div>
                                <span>{selectedNFT.battleStats?.health || 100}</span>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className={styles.battleOptions}>
                        <div className={styles.arenaLevelSelector}>
                          <label>🏟️ Arena Level:</label>
                          <select 
                            value={arenaLevel} 
                            onChange={(e) => setArenaLevel(parseInt(e.target.value))}
                            onMouseEnter={() => audioManager.playSound('button-hover')}
                          >
                            {[1,2,3,4,5,6,7,8,9,10].map(level => (
                              <option key={level} value={level}>
                                Level {level} - {level <= 3 ? '🟢 Easy' : level <= 6 ? '🟡 Medium' : level <= 8 ? '🟠 Hard' : '🔴 Expert'}
                              </option>
                            ))}
                          </select>
                          <div className={styles.levelDescription}>
                            {arenaLevel <= 3 && "Perfect for beginners. Low risk, steady rewards."}
                            {arenaLevel > 3 && arenaLevel <= 6 && "Balanced challenge. Good XP and token rewards."}
                            {arenaLevel > 6 && arenaLevel <= 8 && "High difficulty. Great rewards for skilled fighters."}
                            {arenaLevel > 8 && "Expert level. Maximum rewards for the best fighters."}
                          </div>
                        </div>

                        <div className={styles.rewardPreview}>
                          <h4>🏆 Potential Rewards:</h4>
                          <div className={styles.rewards}>
                            <span>🪙 Tokens: {arenaLevel * 2}-{arenaLevel * 5}</span>
                            <span>⭐ XP: {arenaLevel * 10}-{arenaLevel * 25}</span>
                            <span>🏅 Ranking Points: {arenaLevel * 5}</span>
                          </div>
                        </div>

                        <button 
                          className={styles.battleButton}
                          onClick={startArenaBattle}
                          disabled={!selectedNFT.isReady || battleInProgress}
                          onMouseEnter={() => audioManager.playSound('button-hover')}
                        >
                          {battleInProgress ? '⚔️ Battle in Progress...' : '🥊 START BATTLE'}
                        </button>

                        {!selectedNFT.isReady && (
                          <div className={styles.cooldownNotice}>
                            ⏰ Your fighter is resting. Try again later or select another NFT.
                          </div>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className={styles.noNFTSelected}>
                      <div className={styles.selectPrompt}>
                        <h3>🎯 Select Your Fighter</h3>
                        <p>Choose an NFT from your collection to enter the battle arena</p>
                        <button 
                          className={styles.goToCollectionButton}
                          onClick={() => changeTab('collection')}
                          onMouseEnter={() => audioManager.playSound('button-hover')}
                        >
                          📱 Go to Collection
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Battle Modal */}
              {showBattleModal && activeBattle && battleResult && (
                <div className={styles.modalOverlay} onClick={() => setShowBattleModal(false)}>
                  <div className={styles.battleModal} onClick={(e) => e.stopPropagation()}>
                    <div className={styles.modalHeader}>
                      <h2>⚔️ Battle Results</h2>
                      <button 
                        className={styles.closeButton}
                        onClick={() => setShowBattleModal(false)}
                      >
                        ✕
                      </button>
                    </div>
                    
                    <div className={styles.battleSummary}>
                      <div className={styles.fighters}>
                        <div className={styles.fighter}>
                          <img 
                            src={battleResult.winner.image || '/assets/nft-placeholder.png'} 
                            alt={battleResult.winner.name}
                          />
                          <div className={styles.fighterName}>{battleResult.winner.name}</div>
                          <div className={styles.fighterStatus}>🏆 WINNER</div>
                        </div>
                        
                        <div className={styles.battleVs}>VS</div>
                        
                        <div className={styles.fighter}>
                          <img 
                            src={battleResult.loser.image || '/assets/nft-placeholder.png'} 
                            alt={battleResult.loser.name}
                          />
                          <div className={styles.fighterName}>{battleResult.loser.name}</div>
                          <div className={styles.fighterStatus}>💀 DEFEATED</div>
                        </div>
                      </div>
                      
                      <div className={styles.battleDetails}>
                        <div className={styles.battleStat}>
                          <span>Battle Duration:</span>
                          <span>{battleResult.battleDuration} seconds</span>
                        </div>
                        <div className={styles.battleStat}>
                          <span>Power Difference:</span>
                          <span>{Math.round(battleResult.powerDifference)}</span>
                        </div>
                        <div className={styles.battleStat}>
                          <span>Experience Gained:</span>
                          <span>+{battleResult.experienceGained} XP</span>
                        </div>
                        <div className={styles.battleStat}>
                          <span>Tokens Earned:</span>
                          <span>+{battleResult.tokensEarned} SNIPES</span>
                        </div>
                      </div>
                      
                      <div className={styles.battleLog}>
                        <h4>🎬 Battle Replay</h4>
                        <div className={styles.logEntries}>
                          {battleResult.battleLog.map((entry, index) => (
                            <div key={index} className={styles.logEntry}>
                              {entry}
                            </div>
                          ))}
                        </div>
                      </div>
                      
                      <div className={styles.modalActions}>
                        <button 
                          className={styles.primaryButton}
                          onClick={() => {
                            setShowBattleModal(false);
                            audioManager.playSound('button-click');
                          }}
                        >
                          🎉 Awesome!
                        </button>
                        <button 
                          className={styles.secondaryButton}
                          onClick={() => {
                            setShowBattleModal(false);
                            startArenaBattle();
                          }}
                          disabled={battleInProgress}
                        >
                          ⚔️ Battle Again
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

                  {/* Arena Statistics */}
                  <div className={styles.arenaStatsSection}>
                    <h3>Arena Statistics</h3>
                    <div className={styles.arenaStatsGrid}>
                      {arenaStats.map(stat => (
                        <div key={stat._id} className={styles.arenaStat}>
                          <h4>Level {stat._id}</h4>
                          <div>Battles: {stat.totalBattles}</div>
                          <div>Avg Duration: {Math.floor(stat.averageDuration)}s</div>
                          <div>Total Rewards: {stat.totalRewards} tokens</div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Battle History Tab */}
              {activeTab === 'battles' && (
                <div className={styles.battlesSection}>
                  <h2>Battle History</h2>
                  
                  {battles.length === 0 ? (
                    <div className={styles.emptyState}>
                      <p>No battles found. Start your first arena battle!</p>
                    </div>
                  ) : (
                    <div className={styles.battlesList}>
                      {battles.map(battle => (
                        <div key={battle.battleId} className={styles.battleCard}>
                          <div className={styles.battleHeader}>
                            <span className={styles.battleType}>
                              {battle.battleType.toUpperCase()}
                            </span>
                            <span className={styles.battleStatus}>
                              {battle.status}
                            </span>
                            <span className={styles.battleDate}>
                              {new Date(battle.createdAt).toLocaleDateString()}
                            </span>
                          </div>
                          
                          <div className={styles.battleParticipants}>
                            {battle.participants.map((participant, index) => (
                              <div key={index} className={styles.participant}>
                                <span className={styles.participantName}>
                                  {participant.characterId}
                                </span>
                                {participant.isWinner && (
                                  <span className={styles.winner}>WINNER</span>
                                )}
                                <span className={styles.damage}>
                                  {participant.damageDealt} DMG
                                </span>
                              </div>
                            ))}
                          </div>
                          
                          {battle.duration && (
                            <div className={styles.battleDuration}>
                              Duration: {battle.duration}s
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )

          {/* Create Character Modal */}
        {showCreateCharacter && (
          <div className={styles.modal}>
            <div className={styles.modalContent}>
              <div className={styles.modalHeader}>
                <h2>Create Character</h2>
                <button 
                  className={styles.closeButton}
                  onClick={() => setShowCreateCharacter(false)}
                >
                  ×
                </button>
              </div>
              
              <div className={styles.modalBody}>
                <div className={styles.formGroup}>
                  <label>NFT Address:</label>
                  <input
                    type="text"
                    value={nftAddress}
                    onChange={(e) => setNftAddress(e.target.value)}
                    placeholder="Enter your NFT mint address"
                    className={styles.input}
                  />
                </div>
                
                <div className={styles.formGroup}>
                  <label>Character Name:</label>
                  <input
                    type="text"
                    value={characterName}
                    onChange={(e) => setCharacterName(e.target.value)}
                    placeholder="Enter character name"
                    className={styles.input}
                    maxLength={50}
                  />
                </div>
              </div>
              
              <div className={styles.modalFooter}>
                <button 
                  className={styles.secondaryButton}
                  onClick={() => setShowCreateCharacter(false)}
                >
                  Cancel
                </button>
                <button 
                  className={styles.primaryButton}
                  onClick={createCharacter}
                  disabled={creating || !nftAddress || !characterName}
                >
                  {creating ? 'Creating...' : 'Create Character'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Battle Modal */}
        {showBattleModal && activeBattle && (
          <div className={styles.modal}>
            <div className={styles.modalContent}>
              <div className={styles.modalHeader}>
                <h2>Battle in Progress</h2>
                <button 
                  className={styles.closeButton}
                  onClick={() => setShowBattleModal(false)}
                >
                  ×
                </button>
              </div>
              
              <div className={styles.modalBody}>
                <div className={styles.battleStatus}>
                  <h3>Round {activeBattle.currentRound}</h3>
                  <p>Status: {activeBattle.status}</p>
                </div>
                
                <div className={styles.battleParticipants}>
                  {activeBattle.participants.map((participant, index) => (
                    <div key={index} className={styles.battleParticipant}>
                      <h4>{participant.characterId}</h4>
                      <div className={styles.participantHealth}>
                        HP: {participant.finalHealth || participant.initialStats.health}
                      </div>
                      <div className={styles.participantDamage}>
                        Damage Dealt: {participant.damageDealt}
                      </div>
                      {participant.isWinner && (
                        <div className={styles.winnerBadge}>WINNER!</div>
                      )}
                    </div>
                  ))}
                </div>
                
                {activeBattle.battleLog && (
                  <div className={styles.battleLog}>
                    <h4>Battle Log:</h4>
                    <div className={styles.logEntries}>
                      {activeBattle.battleLog.slice(-5).map((log, index) => (
                        <div key={index} className={styles.logEntry}>
                          {log.effect}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                
                {activeBattle.completed && (
                  <div className={styles.battleResults}>
                    <h3>Battle Complete!</h3>
                    {activeBattle.winner && (
                      <p>Winner: {activeBattle.winner}</p>
                    )}
                    <button 
                      className={styles.primaryButton}
                      onClick={() => {
                        setShowBattleModal(false);
                        setActiveBattle(null);
                      }}
                    >
                      Close
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
    </div>
  );
}