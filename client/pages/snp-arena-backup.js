"use client";
import { useState, useEffect, useCallback } from "react";
import { useWallet } from "@solana/wallet-adapter-react";
import Sidebar from "../components/Sidebar";
import Topbar from "../components/Topbar";
import styles from "../styles/SNPArena.module.css";
import SNPArenaManager, { 
  formatBattleStatus, 
  calculatePrizePool, 
  MIN_STAKE_AMOUNT, 
  SNP_DECIMALS 
} from "../utils/snpArenaManager";
import programManager, { initializePrograms, getSnpArenaProgram, getConnection, validatePrograms } from "../utils/programManager";
import audioManager from "../utils/audioManager";

export default function SNPArena() {
  const { publicKey, signTransaction, connected } = useWallet();
  
  // State
  const [collapsed, setCollapsed] = useState(false);
  const [activeTab, setActiveTab] = useState('battles'); // 'battles', 'create', 'leaderboard', 'profile'
  
  // Arena manager
  const [arenaManager, setArenaManager] = useState(null);
  const [programsStatus, setProgramsStatus] = useState({ initialized: false, programs: {} });
  
  // Player state
  const [playerStats, setPlayerStats] = useState(null);
  const [isRegistered, setIsRegistered] = useState(false);
  const [registering, setRegistering] = useState(false);
  
  // Battle state
  const [activeBattles, setActiveBattles] = useState([]);
  const [loadingBattles, setLoadingBattles] = useState(false);
  const [creatingBattle, setCreatingBattle] = useState(false);
  const [joiningBattle, setJoiningBattle] = useState(null);
  
  // Create battle form
  const [stakeAmount, setStakeAmount] = useState(75);
  const [battleType, setBattleType] = useState('standard');
  
  // Game state
  const [currentGame, setCurrentGame] = useState(null);
  const [gameState, setGameState] = useState(null);
  const [waitingForMove, setWaitingForMove] = useState(false);
  
  // Leaderboard
  const [leaderboard, setLeaderboard] = useState({ count: 0, entries: [] });
  const [loadingLeaderboard, setLoadingLeaderboard] = useState(false);
  
  // Notifications
  const [notification, setNotification] = useState(null);

  // Initialize arena manager with program manager
  useEffect(() => {
    if (connected && publicKey && signTransaction) {
      const initializeArena = async () => {
        try {
          console.log('🔄 Initializing programs...');
          
          // Initialize programs through program manager
          const wallet = { publicKey, signTransaction };
          const initResult = await initializePrograms(wallet);
          
          console.log('Program initialization result:', initResult);
          setProgramsStatus(initResult);
          
          if (initResult.success && initResult.programs.snpArena) {
            // Get the initialized program
            const snpProgram = getSnpArenaProgram();
            const connection = getConnection();
            
            // Create arena manager with the initialized program
            const manager = new SNPArenaManager(connection, wallet, snpProgram);
            setArenaManager(manager);
            
            console.log('✅ Arena manager initialized with deployed program');
            
            // Validate program deployment
            const validation = await validatePrograms();
            console.log('Program validation results:', validation);
            
          } else {
            // Fallback: Initialize without program for development
            console.warn('⚠️ Initializing arena manager without program (development mode)');
            const connection = getConnection();
            const manager = new SNPArenaManager(connection, wallet, null);
            setArenaManager(manager);
          }
          
        } catch (error) {
          console.error('❌ Error initializing arena:', error);
          
          // Emergency fallback
          try {
            const connection = getConnection();
            const wallet = { publicKey, signTransaction };
            const manager = new SNPArenaManager(connection, wallet, null);
            setArenaManager(manager);
            console.log('💡 Emergency fallback: Arena manager initialized without program');
          } catch (fallbackError) {
            console.error('💥 Complete initialization failure:', fallbackError);
          }
        }
      };
      
      initializeArena();
    } else {
      // Clean up when wallet disconnected
      setArenaManager(null);
      setProgramsStatus({ initialized: false, programs: {} });
    }
  }, [connected, publicKey, signTransaction]);

  // Load player data
  useEffect(() => {
    if (arenaManager && publicKey) {
      loadPlayerData();
    }
  }, [arenaManager, publicKey]);

  // Load battles and leaderboard
  useEffect(() => {
    if (arenaManager) {
      loadActiveBattles();
      loadLeaderboard();
    }
  }, [arenaManager]);

  const loadPlayerData = useCallback(async () => {
    if (!arenaManager || !publicKey) return;
    
    try {
      const stats = await arenaManager.getPlayerStats(publicKey);
      if (stats) {
        setPlayerStats(stats);
        setIsRegistered(true);
      } else {
        setIsRegistered(false);
      }
    } catch (error) {
      console.error('Error loading player data:', error);
      setIsRegistered(false);
    }
  }, [arenaManager, publicKey]);

  const loadActiveBattles = useCallback(async () => {
    if (!arenaManager) return;
    
    setLoadingBattles(true);
    try {
      const battles = await arenaManager.getActiveBattles();
      setActiveBattles(battles);
    } catch (error) {
      console.error('Error loading battles:', error);
      showNotification('Error loading battles', 'error');
    } finally {
      setLoadingBattles(false);
    }
  }, [arenaManager]);

  const loadLeaderboard = useCallback(async () => {
    if (!arenaManager) return;
    
    setLoadingLeaderboard(true);
    try {
      const board = await arenaManager.getLeaderboard();
      setLeaderboard(board);
    } catch (error) {
      console.error('Error loading leaderboard:', error);
    } finally {
      setLoadingLeaderboard(false);
    }
  }, [arenaManager]);

  const registerPlayer = async () => {
    if (!arenaManager) return;
    
    setRegistering(true);
    try {
      await audioManager.playSound('ui_click');
      const result = await arenaManager.registerPlayer();
      
      if (result.alreadyRegistered) {
        showNotification('Player already registered!', 'info');
      } else {
        showNotification('Player registered successfully!', 'success');
        await audioManager.playSound('level_up');
      }
      
      await loadPlayerData();
    } catch (error) {
      console.error('Error registering player:', error);
      showNotification('Failed to register player', 'error');
      await audioManager.playSound('error');
    } finally {
      setRegistering(false);
    }
  };

  const createBattle = async () => {
    if (!arenaManager || !isRegistered) return;
    
    if (stakeAmount < MIN_STAKE_AMOUNT / Math.pow(10, SNP_DECIMALS)) {
      showNotification(`Minimum stake is ${MIN_STAKE_AMOUNT / Math.pow(10, SNP_DECIMALS)} SNP`, 'error');
      return;
    }
    
    setCreatingBattle(true);
    try {
      await audioManager.playSound('ui_click');
      const stakeWei = arenaManager.parseTokenAmount(stakeAmount);
      const result = await arenaManager.createBattle(stakeWei);
      
      showNotification(`Battle created! ID: ${result.battleId.substr(0, 8)}...`, 'success');
      await audioManager.playSound('battle_start');
      
      await loadActiveBattles();
      setActiveTab('battles');
    } catch (error) {
      console.error('Error creating battle:', error);
      showNotification(error.message || 'Failed to create battle', 'error');
      await audioManager.playSound('error');
    } finally {
      setCreatingBattle(false);
    }
  };

  const joinBattle = async (battlePublicKey, minStake) => {
    if (!arenaManager || !isRegistered) return;
    
    setJoiningBattle(battlePublicKey.toString());
    try {
      await audioManager.playSound('ui_click');
      const result = await arenaManager.joinBattle(battlePublicKey, minStake);
      
      showNotification('Joined battle! Starting game...', 'success');
      await audioManager.playSound('battle_start');
      
      // Initialize game session with backend
      await initializeGameSession(result.battleState, publicKey);
      
      await loadActiveBattles();
    } catch (error) {
      console.error('Error joining battle:', error);
      showNotification(error.message || 'Failed to join battle', 'error');
      await audioManager.playSound('error');
    } finally {
      setJoiningBattle(null);
    }
  };

  const initializeGameSession = async (battleStateKey, playerKey) => {
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_ORACLE_URL}/api/game/initialize`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          battleId: battleStateKey.toString(),
          player1: playerKey.toString(), // You'll need proper player identification
          player2: playerKey.toString(),
          stake1: stakeAmount,
          stake2: stakeAmount
        })
      });
      
      const data = await response.json();
      if (data.success) {
        setCurrentGame(data.battleId);
        setGameState(data.gameState);
        setActiveTab('game');
      }
    } catch (error) {
      console.error('Error initializing game session:', error);
    }
  };

  const makeGameMove = async (moveType) => {
    if (!currentGame || waitingForMove) return;
    
    setWaitingForMove(true);
    try {
      await audioManager.playSound('ui_click');
      
      const response = await fetch(`${process.env.NEXT_PUBLIC_ORACLE_URL}/api/game/move`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          battleId: currentGame,
          player: publicKey.toString(),
          moveType
        })
      });
      
      const data = await response.json();
      if (data.success) {
        setGameState(data.gameState);
        
        if (data.gameCompleted) {
          showNotification(`Game completed! Winner: ${data.result.winner}`, 'success');
          await audioManager.playSound(data.result.winner === publicKey.toString() ? 'victory' : 'defeat');
          
          // End battle on blockchain
          setTimeout(() => {
            endBattleOnChain(data.oracleSignature);
          }, 2000);
        } else {
          await audioManager.playSound('battle_hit');
        }
      }
    } catch (error) {
      console.error('Error making move:', error);
      await audioManager.playSound('error');
    } finally {
      setWaitingForMove(false);
    }
  };

  const endBattleOnChain = async (oracleSignature) => {
    if (!arenaManager || !oracleSignature) return;
    
    try {
      // This would require the oracle signature data
      // Implementation depends on your oracle signature format
      showNotification('Processing battle results on blockchain...', 'info');
      
      await loadPlayerData();
      await loadActiveBattles();
      await loadLeaderboard();
      
      setCurrentGame(null);
      setGameState(null);
      setActiveTab('battles');
    } catch (error) {
      console.error('Error ending battle on chain:', error);
    }
  };

  const showNotification = (message, type = 'info') => {
    setNotification({ message, type });
    setTimeout(() => setNotification(null), 5000);
  };

  const formatTokenDisplay = (amount) => {
    return arenaManager ? arenaManager.formatTokenAmount(amount) : '0';
  };

  if (!connected) {
    return (
      <div className={styles.container}>
        <Sidebar collapsed={collapsed} setCollapsed={setCollapsed} />
        <div className={`${styles.mainContent} ${collapsed ? styles.collapsed : ""}`}>
          <Topbar />
          <div className={styles.connectPrompt}>
            <h1>SNP Arena</h1>
            <p>Please connect your wallet to access the battle arena</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <Sidebar collapsed={collapsed} setCollapsed={setCollapsed} />
      <div className={`${styles.mainContent} ${collapsed ? styles.collapsed : ""}`}>
        <Topbar />
        
        {/* Notification */}
        {notification && (
          <div className={`${styles.notification} ${styles[notification.type]}`}>
            {notification.message}
          </div>
        )}

        {/* Header */}
        <div className={styles.header}>
          <h1>SNP Arena</h1>
          <div className={styles.headerStats}>
            {playerStats && (
              <>
                <div className={styles.stat}>
                  <span className={styles.statLabel}>Level</span>
                  <span className={styles.statValue}>{playerStats.level}</span>
                </div>
                <div className={styles.stat}>
                  <span className={styles.statLabel}>Wins</span>
                  <span className={styles.statValue}>{playerStats.wins}</span>
                </div>
                <div className={styles.stat}>
                  <span className={styles.statLabel}>Win Rate</span>
                  <span className={styles.statValue}>{playerStats.winRate}%</span>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Registration prompt */}
        {!isRegistered && (
          <div className={styles.registrationPrompt}>
            <h2>Welcome to SNP Arena!</h2>
            <p>Register as a player to start battling and earning rewards</p>
            <button 
              onClick={registerPlayer}
              disabled={registering}
              className={styles.registerButton}
            >
              {registering ? 'Registering...' : 'Register Player'}
            </button>
          </div>
        )}

        {/* Navigation */}
        {isRegistered && (
          <div className={styles.navigation}>
            <button 
              className={`${styles.navButton} ${activeTab === 'battles' ? styles.active : ''}`}
              onClick={() => setActiveTab('battles')}
            >
              Active Battles
            </button>
            <button 
              className={`${styles.navButton} ${activeTab === 'create' ? styles.active : ''}`}
              onClick={() => setActiveTab('create')}
            >
              Create Battle
            </button>
            <button 
              className={`${styles.navButton} ${activeTab === 'leaderboard' ? styles.active : ''}`}
              onClick={() => setActiveTab('leaderboard')}
            >
              Leaderboard
            </button>
            <button 
              className={`${styles.navButton} ${activeTab === 'profile' ? styles.active : ''}`}
              onClick={() => setActiveTab('profile')}
            >
              Profile
            </button>
          </div>
        )}

        {/* Content */}
        {isRegistered && (
          <div className={styles.content}>
            {/* Active Battles Tab */}
            {activeTab === 'battles' && (
              <div className={styles.battlesTab}>
                <div className={styles.tabHeader}>
                  <h2>Active Battles</h2>
                  <button 
                    onClick={loadActiveBattles}
                    disabled={loadingBattles}
                    className={styles.refreshButton}
                  >
                    {loadingBattles ? 'Loading...' : 'Refresh'}
                  </button>
                </div>
                
                <div className={styles.battlesList}>
                  {activeBattles.length === 0 ? (
                    <div className={styles.noBattles}>
                      <p>No active battles available</p>
                      <button 
                        onClick={() => setActiveTab('create')}
                        className={styles.createFirstBattle}
                      >
                        Create First Battle
                      </button>
                    </div>
                  ) : (
                    activeBattles.map((battle) => (
                      <div key={battle.publicKey.toString()} className={styles.battleCard}>
                        <div className={styles.battleInfo}>
                          <div className={styles.battleId}>
                            Battle #{battle.publicKey.toString().substr(0, 8)}...
                          </div>
                          <div className={styles.battleDetails}>
                            <div className={styles.detail}>
                              <span>Stake:</span>
                              <span>{formatTokenDisplay(battle.minStake)} SNP</span>
                            </div>
                            <div className={styles.detail}>
                              <span>Prize Pool:</span>
                              <span>{formatTokenDisplay(battle.totalPrize)} SNP</span>
                            </div>
                            <div className={styles.detail}>
                              <span>Status:</span>
                              <span>{formatBattleStatus(battle.status)}</span>
                            </div>
                          </div>
                        </div>
                        <button
                          onClick={() => joinBattle(battle.publicKey, battle.minStake)}
                          disabled={joiningBattle === battle.publicKey.toString()}
                          className={styles.joinButton}
                        >
                          {joiningBattle === battle.publicKey.toString() ? 'Joining...' : 'Join Battle'}
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* Create Battle Tab */}
            {activeTab === 'create' && (
              <div className={styles.createTab}>
                <h2>Create New Battle</h2>
                <div className={styles.createForm}>
                  <div className={styles.formGroup}>
                    <label>Stake Amount (SNP)</label>
                    <input
                      type="number"
                      min={MIN_STAKE_AMOUNT / Math.pow(10, SNP_DECIMALS)}
                      value={stakeAmount}
                      onChange={(e) => setStakeAmount(Number(e.target.value))}
                      className={styles.stakeInput}
                    />
                    <span className={styles.inputHint}>
                      Minimum: {MIN_STAKE_AMOUNT / Math.pow(10, SNP_DECIMALS)} SNP
                    </span>
                  </div>
                  
                  <div className={styles.formGroup}>
                    <label>Battle Type</label>
                    <select
                      value={battleType}
                      onChange={(e) => setBattleType(e.target.value)}
                      className={styles.battleTypeSelect}
                    >
                      <option value="standard">Standard Battle</option>
                      <option value="ranked">Ranked Battle</option>
                      <option value="tournament">Tournament</option>
                    </select>
                  </div>

                  <div className={styles.battlePreview}>
                    <h3>Battle Preview</h3>
                    <div className={styles.previewItem}>
                      <span>Your Stake:</span>
                      <span>{stakeAmount} SNP</span>
                    </div>
                    <div className={styles.previewItem}>
                      <span>Entry Fee:</span>
                      <span>5 SNP</span>
                    </div>
                    <div className={styles.previewItem}>
                      <span>Total Cost:</span>
                      <span>{stakeAmount + 5} SNP</span>
                    </div>
                    <div className={styles.previewItem}>
                      <span>Potential Prize:</span>
                      <span>{(stakeAmount * 2) + 10} SNP</span>
                    </div>
                  </div>

                  <button
                    onClick={createBattle}
                    disabled={creatingBattle}
                    className={styles.createButton}
                  >
                    {creatingBattle ? 'Creating Battle...' : 'Create Battle'}
                  </button>
                </div>
              </div>
            )}

            {/* Leaderboard Tab */}
            {activeTab === 'leaderboard' && (
              <div className={styles.leaderboardTab}>
                <div className={styles.tabHeader}>
                  <h2>Leaderboard</h2>
                  <button 
                    onClick={loadLeaderboard}
                    disabled={loadingLeaderboard}
                    className={styles.refreshButton}
                  >
                    {loadingLeaderboard ? 'Loading...' : 'Refresh'}
                  </button>
                </div>

                <div className={styles.leaderboardList}>
                  {leaderboard.entries.map((entry) => (
                    <div 
                      key={entry.player.toString()} 
                      className={`${styles.leaderboardEntry} ${
                        entry.player.toString() === publicKey?.toString() ? styles.currentPlayer : ''
                      }`}
                    >
                      <div className={styles.rank}>#{entry.rank}</div>
                      <div className={styles.playerInfo}>
                        <div className={styles.playerAddress}>
                          {entry.player.toString().substr(0, 8)}...
                        </div>
                        <div className={styles.playerStats}>
                          Level {entry.level} • {entry.experience} EXP
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Profile Tab */}
            {activeTab === 'profile' && playerStats && (
              <div className={styles.profileTab}>
                <h2>Player Profile</h2>
                <div className={styles.playerCard}>
                  <div className={styles.playerHeader}>
                    <div className={styles.playerAddress}>
                      {publicKey.toString()}
                    </div>
                    <div className={styles.playerLevel}>
                      Level {playerStats.level}
                    </div>
                  </div>
                  
                  <div className={styles.playerStats}>
                    <div className={styles.statGroup}>
                      <div className={styles.statItem}>
                        <span className={styles.statLabel}>Total Battles</span>
                        <span className={styles.statValue}>{playerStats.wins + playerStats.losses}</span>
                      </div>
                      <div className={styles.statItem}>
                        <span className={styles.statLabel}>Wins</span>
                        <span className={styles.statValue}>{playerStats.wins}</span>
                      </div>
                      <div className={styles.statItem}>
                        <span className={styles.statLabel}>Losses</span>
                        <span className={styles.statValue}>{playerStats.losses}</span>
                      </div>
                      <div className={styles.statItem}>
                        <span className={styles.statLabel}>Win Rate</span>
                        <span className={styles.statValue}>{playerStats.winRate}%</span>
                      </div>
                      <div className={styles.statItem}>
                        <span className={styles.statLabel}>Experience</span>
                        <span className={styles.statValue}>{playerStats.experience}</span>
                      </div>
                      <div className={styles.statItem}>
                        <span className={styles.statLabel}>Win Streak</span>
                        <span className={styles.statValue}>{playerStats.winStreak}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Game Interface */}
            {activeTab === 'game' && gameState && (
              <div className={styles.gameTab}>
                <h2>Battle in Progress</h2>
                <div className={styles.gameInterface}>
                  <div className={styles.gameStatus}>
                    <div className={styles.roundInfo}>
                      Round {gameState.round} / {gameState.maxRounds}
                    </div>
                    <div className={styles.turnInfo}>
                      {gameState.currentTurn === publicKey?.toString() ? 'Your Turn' : 'Opponent Turn'}
                    </div>
                  </div>

                  <div className={styles.playersHealth}>
                    <div className={styles.player}>
                      <div className={styles.playerLabel}>You</div>
                      <div className={styles.healthBar}>
                        <div 
                          className={styles.healthFill}
                          style={{ width: `${gameState.player1.health}%` }}
                        ></div>
                        <span>{gameState.player1.health}/100</span>
                      </div>
                      <div className={styles.energyBar}>
                        <div 
                          className={styles.energyFill}
                          style={{ width: `${(gameState.player1.energy / 50) * 100}%` }}
                        ></div>
                        <span>{gameState.player1.energy}/50</span>
                      </div>
                    </div>

                    <div className={styles.player}>
                      <div className={styles.playerLabel}>Opponent</div>
                      <div className={styles.healthBar}>
                        <div 
                          className={styles.healthFill}
                          style={{ width: `${gameState.player2.health}%` }}
                        ></div>
                        <span>{gameState.player2.health}/100</span>
                      </div>
                      <div className={styles.energyBar}>
                        <div 
                          className={styles.energyFill}
                          style={{ width: `${(gameState.player2.energy / 50) * 100}%` }}
                        ></div>
                        <span>{gameState.player2.energy}/50</span>
                      </div>
                    </div>
                  </div>

                  <div className={styles.gameActions}>
                    <button
                      onClick={() => makeGameMove('attack')}
                      disabled={waitingForMove || gameState.player1.energy < 10}
                      className={styles.actionButton}
                    >
                      Attack (10 Energy)
                    </button>
                    <button
                      onClick={() => makeGameMove('heavy_attack')}
                      disabled={waitingForMove || gameState.player1.energy < 20}
                      className={styles.actionButton}
                    >
                      Heavy Attack (20 Energy)
                    </button>
                    <button
                      onClick={() => makeGameMove('defend')}
                      disabled={waitingForMove || gameState.player1.energy < 5}
                      className={styles.actionButton}
                    >
                      Defend (5 Energy)
                    </button>
                    <button
                      onClick={() => makeGameMove('special')}
                      disabled={waitingForMove || gameState.player1.special < 50}
                      className={styles.actionButton}
                    >
                      Special ({gameState.player1.special}/100)
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}