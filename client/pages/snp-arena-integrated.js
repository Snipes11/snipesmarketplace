// pages/snp-arena-integrated.js
"use client";
import { useState, useEffect, useCallback } from "react";
import { useWallet, useConnection } from "@solana/wallet-adapter-react";
import { PublicKey } from "@solana/web3.js";
import Sidebar from "../components/Sidebar";
import styles from "../styles/SNPArena.module.css";
import ProgramService, { ENTRY_FEE, MIN_STAKE, DECIMALS } from "../utils/program-service";
import TransactionService from "../utils/transaction-service";

export default function SNPArena() {
  const { publicKey, connected } = useWallet();
  const { connection } = useConnection();
  
  // State
  const [collapsed, setCollapsed] = useState(false);
  const [activeTab, setActiveTab] = useState('battles');
  
  // Services
  const [programService, setProgramService] = useState(null);
  const [transactionService, setTransactionService] = useState(null);
  
  // Player state
  const [playerStats, setPlayerStats] = useState(null);
  const [isRegistered, setIsRegistered] = useState(false);
  const [registering, setRegistering] = useState(false);
  
  // Battle state
  const [activeBattles, setActiveBattles] = useState([]);
  const [loadingBattles, setLoadingBattles] = useState(false);
  const [creatingBattle, setCreatingBattle] = useState(false);
  const [joiningBattle, setJoiningBattle] = useState(null);
  
  // Form state
  const [stakeAmount, setStakeAmount] = useState(MIN_STAKE / DECIMALS);
  const [joinBattleId, setJoinBattleId] = useState('');
  const [joinStakeAmount, setJoinStakeAmount] = useState('');
  
  // Notifications
  const [notification, setNotification] = useState(null);
  const [error, setError] = useState(null);

  // Initialize services
  useEffect(() => {
    if (connected && publicKey) {
      const wallet = { 
        publicKey, 
        sendTransaction: async (transaction, connection, options) => {
          // This would be handled by the wallet adapter
          throw new Error('Implement sendTransaction in wallet integration');
        }
      };
      
      const ps = new ProgramService(connection, wallet);
      const ts = new TransactionService(connection, wallet);
      
      setProgramService(ps);
      setTransactionService(ts);
      
      loadInitialData(ps);
    }
  }, [connected, publicKey, connection]);

  // Load initial data
  const loadInitialData = async (ps) => {
    try {
      await Promise.all([
        loadPlayerStats(ps),
        loadBattles(ps)
      ]);
    } catch (error) {
      console.error('Error loading initial data:', error);
      setError('Failed to load arena data');
    }
  };

  // Load player stats
  const loadPlayerStats = async (ps = programService) => {
    if (!ps || !publicKey) return;
    
    try {
      const stats = await ps.getPlayerStats(publicKey);
      setPlayerStats(stats);
      setIsRegistered(!!stats);
    } catch (error) {
      console.log('Player not registered yet');
      setIsRegistered(false);
    }
  };

  // Load active battles
  const loadBattles = async (ps = programService) => {
    if (!ps) return;
    
    try {
      setLoadingBattles(true);
      const battles = await ps.getAllBattles();
      setActiveBattles(battles);
    } catch (error) {
      console.error('Error loading battles:', error);
      setError('Failed to load battles');
    } finally {
      setLoadingBattles(false);
    }
  };

  // Register player
  const handleRegisterPlayer = async () => {
    if (!programService || !transactionService) {
      setError('Services not initialized');
      return;
    }

    try {
      setRegistering(true);
      setError(null);
      
      const { instructions, signers } = await programService.registerPlayer();
      const result = await transactionService.executeTransaction(instructions, signers);
      
      setNotification(`Player registered successfully! Transaction: ${result.signature}`);
      await loadPlayerStats();
      
    } catch (error) {
      console.error('Error registering player:', error);
      setError(`Failed to register player: ${error.message}`);
    } finally {
      setRegistering(false);
    }
  };

  // Create battle
  const handleCreateBattle = async () => {
    if (!programService || !transactionService || !isRegistered) {
      setError('Please register as a player first');
      return;
    }

    try {
      setCreatingBattle(true);
      setError(null);
      
      const stakeInTokens = stakeAmount * DECIMALS;
      
      if (stakeInTokens < MIN_STAKE) {
        setError(`Minimum stake is ${MIN_STAKE / DECIMALS} SNP tokens`);
        return;
      }
      
      const { instructions, signers } = await programService.createBattle(stakeInTokens);
      const result = await transactionService.executeTransaction(instructions, signers);
      
      setNotification(`Battle created successfully! Transaction: ${result.signature}`);
      setStakeAmount(MIN_STAKE / DECIMALS);
      await loadBattles();
      
    } catch (error) {
      console.error('Error creating battle:', error);
      setError(`Failed to create battle: ${error.message}`);
    } finally {
      setCreatingBattle(false);
    }
  };

  // Join battle
  const handleJoinBattle = async (battleAddress, requiredStake) => {
    if (!programService || !transactionService || !isRegistered) {
      setError('Please register as a player first');
      return;
    }

    try {
      setJoiningBattle(battleAddress);
      setError(null);
      
      const stakeInTokens = requiredStake || (parseFloat(joinStakeAmount) * DECIMALS);
      
      const { instructions, signers } = await programService.joinBattle(
        new PublicKey(battleAddress),
        stakeInTokens
      );
      
      const result = await transactionService.executeTransaction(instructions, signers);
      
      setNotification(`Joined battle successfully! Transaction: ${result.signature}`);
      setJoinBattleId('');
      setJoinStakeAmount('');
      await loadBattles();
      
    } catch (error) {
      console.error('Error joining battle:', error);
      setError(`Failed to join battle: ${error.message}`);
    } finally {
      setJoiningBattle(null);
    }
  };

  // End battle
  const handleEndBattle = async (battleAddress, winner) => {
    if (!programService || !transactionService) {
      setError('Services not initialized');
      return;
    }

    try {
      setError(null);
      
      const { instructions, signers } = await programService.endBattle(
        new PublicKey(battleAddress),
        new PublicKey(winner)
      );
      
      const result = await transactionService.executeTransaction(instructions, signers);
      
      setNotification(`Battle ended successfully! Transaction: ${result.signature}`);
      await Promise.all([loadBattles(), loadPlayerStats()]);
      
    } catch (error) {
      console.error('Error ending battle:', error);
      setError(`Failed to end battle: ${error.message}`);
    }
  };

  const formatTokenAmount = (amount) => {
    return (amount / DECIMALS).toFixed(2);
  };

  const getBattleStatus = (battle) => {
    if (battle.account.status.waiting) return 'Waiting';
    if (battle.account.status.ongoing) return 'Ongoing';
    if (battle.account.status.ended) return 'Ended';
    return 'Unknown';
  };

  return (
    <div className={`${styles.shell} ${collapsed ? styles.collapsed : ''}`}>
      <Sidebar collapsed={collapsed} />
      <div className={styles.main}>
        {/* Topbar removed: now globally included in _app.js */}
        
        <div className={styles.content}>
          {/* Header */}
          <div className={styles.header}>
            <div className={styles.headerContent}>
              <h1>SNP Arena</h1>
              <p>Battle other players and stake SNP tokens to win rewards</p>
            </div>
          </div>

          {/* Notifications */}
          {error && (
            <div className={styles.errorAlert}>
              <strong>Error:</strong> {error}
              <button onClick={() => setError(null)} className={styles.closeAlert}>×</button>
            </div>
          )}

          {notification && (
            <div className={styles.successAlert}>
              <strong>Success:</strong> {notification}
              <button onClick={() => setNotification(null)} className={styles.closeAlert}>×</button>
            </div>
          )}

          {/* Tab Navigation */}
          <div className={styles.tabs}>
            <button
              className={`${styles.tab} ${activeTab === 'battles' ? styles.active : ''}`}
              onClick={() => setActiveTab('battles')}
            >
              Active Battles
            </button>
            <button
              className={`${styles.tab} ${activeTab === 'create' ? styles.active : ''}`}
              onClick={() => setActiveTab('create')}
            >
              Create Battle
            </button>
            <button
              className={`${styles.tab} ${activeTab === 'profile' ? styles.active : ''}`}
              onClick={() => setActiveTab('profile')}
            >
              Profile
            </button>
          </div>

          {/* Tab Content */}
          <div className={styles.tabContent}>
            {/* Profile Tab */}
            {activeTab === 'profile' && (
              <div className={styles.profileSection}>
                {!isRegistered ? (
                  <div className={styles.registerPrompt}>
                    <h3>Join the Arena</h3>
                    <p>Register as a player to start battling and earning rewards</p>
                    <button 
                      onClick={handleRegisterPlayer}
                      className={styles.primaryButton}
                      disabled={registering || !connected}
                    >
                      {registering ? 'Registering...' : 'Register Player'}
                    </button>
                  </div>
                ) : (
                  <div className={styles.playerStats}>
                    <h3>Player Statistics</h3>
                    <div className={styles.statsGrid}>
                      <div className={styles.statItem}>
                        <span className={styles.statLabel}>Level</span>
                        <span className={styles.statValue}>{playerStats.level}</span>
                      </div>
                      <div className={styles.statItem}>
                        <span className={styles.statLabel}>Experience</span>
                        <span className={styles.statValue}>{playerStats.exp.toString()}</span>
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
                        <span className={styles.statLabel}>Win Streak</span>
                        <span className={styles.statValue}>{playerStats.winStreak}</span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Create Battle Tab */}
            {activeTab === 'create' && (
              <div className={styles.createSection}>
                {!isRegistered ? (
                  <div className={styles.requireRegistration}>
                    <p>Please register as a player first to create battles.</p>
                    <button onClick={() => setActiveTab('profile')} className={styles.secondaryButton}>
                      Go to Profile
                    </button>
                  </div>
                ) : (
                  <div className={styles.createForm}>
                    <h3>Create New Battle</h3>
                    <div className={styles.formGroup}>
                      <label>Stake Amount (SNP)</label>
                      <input
                        type="number"
                        value={stakeAmount}
                        onChange={(e) => setStakeAmount(parseFloat(e.target.value))}
                        min={MIN_STAKE / DECIMALS}
                        step="0.000001"
                        className={styles.input}
                      />
                      <small>Minimum: {MIN_STAKE / DECIMALS} SNP | Entry fee: {ENTRY_FEE / DECIMALS} SNP</small>
                    </div>
                    <button
                      onClick={handleCreateBattle}
                      className={styles.primaryButton}
                      disabled={creatingBattle}
                    >
                      {creatingBattle ? 'Creating...' : `Create Battle (${ENTRY_FEE / DECIMALS} SNP fee)`}
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Battles Tab */}
            {activeTab === 'battles' && (
              <div className={styles.battlesSection}>
                <div className={styles.sectionHeader}>
                  <h3>Active Battles</h3>
                  <button onClick={() => loadBattles()} className={styles.secondaryButton} disabled={loadingBattles}>
                    {loadingBattles ? 'Loading...' : 'Refresh'}
                  </button>
                </div>

                {/* Quick Join Form */}
                {isRegistered && (
                  <div className={styles.quickJoinForm}>
                    <h4>Quick Join Battle</h4>
                    <div className={styles.formRow}>
                      <input
                        type="text"
                        placeholder="Battle ID"
                        value={joinBattleId}
                        onChange={(e) => setJoinBattleId(e.target.value)}
                        className={styles.input}
                      />
                      <input
                        type="number"
                        placeholder="Your stake amount"
                        value={joinStakeAmount}
                        onChange={(e) => setJoinStakeAmount(e.target.value)}
                        className={styles.input}
                      />
                      <button
                        onClick={() => handleJoinBattle(joinBattleId)}
                        className={styles.primaryButton}
                        disabled={!joinBattleId || !joinStakeAmount || joiningBattle}
                      >
                        {joiningBattle === joinBattleId ? 'Joining...' : 'Join'}
                      </button>
                    </div>
                  </div>
                )}

                <div className={styles.battlesGrid}>
                  {activeBattles.length === 0 ? (
                    <div className={styles.emptyState}>
                      <h4>No Active Battles</h4>
                      <p>Be the first to create a battle!</p>
                    </div>
                  ) : (
                    activeBattles.map((battle, index) => (
                      <div key={battle.publicKey.toString()} className={styles.battleCard}>
                        <div className={styles.battleHeader}>
                          <h4>Battle #{index + 1}</h4>
                          <span className={`${styles.status} ${styles[getBattleStatus(battle).toLowerCase()]}`}>
                            {getBattleStatus(battle)}
                          </span>
                        </div>
                        
                        <div className={styles.battleInfo}>
                          <div className={styles.infoRow}>
                            <span>Battle ID:</span>
                            <span className={styles.mono}>{battle.publicKey.toString().slice(0, 8)}...</span>
                          </div>
                          <div className={styles.infoRow}>
                            <span>Player 1:</span>
                            <span className={styles.mono}>{battle.account.player1.toString().slice(0, 8)}...</span>
                          </div>
                          <div className={styles.infoRow}>
                            <span>Player 1 Stake:</span>
                            <span>{formatTokenAmount(battle.account.player1Stake)} SNP</span>
                          </div>
                          
                          {!battle.account.player2.equals(PublicKey.default) && (
                            <>
                              <div className={styles.infoRow}>
                                <span>Player 2:</span>
                                <span className={styles.mono}>{battle.account.player2.toString().slice(0, 8)}...</span>
                              </div>
                              <div className={styles.infoRow}>
                                <span>Player 2 Stake:</span>
                                <span>{formatTokenAmount(battle.account.player2Stake)} SNP</span>
                              </div>
                              <div className={styles.infoRow}>
                                <span>Prize Pool:</span>
                                <span className={styles.prizePool}>
                                  {formatTokenAmount(battle.account.player1Stake + battle.account.player2Stake)} SNP
                                </span>
                              </div>
                            </>
                          )}
                        </div>

                        <div className={styles.battleActions}>
                          {battle.account.status.waiting && 
                           publicKey?.toString() !== battle.account.player1.toString() && 
                           isRegistered && (
                            <button
                              onClick={() => handleJoinBattle(
                                battle.publicKey.toString(), 
                                battle.account.player1Stake
                              )}
                              className={styles.joinButton}
                              disabled={joiningBattle === battle.publicKey.toString()}
                            >
                              {joiningBattle === battle.publicKey.toString() ? 'Joining...' : 'Quick Join'}
                            </button>
                          )}

                          {battle.account.status.ongoing && 
                           (publicKey?.toString() === battle.account.player1.toString() ||
                            publicKey?.toString() === battle.account.player2.toString()) && (
                            <div className={styles.endBattleActions}>
                              <button
                                onClick={() => handleEndBattle(
                                  battle.publicKey.toString(),
                                  battle.account.player1.toString()
                                )}
                                className={styles.winButton}
                              >
                                Player 1 Wins
                              </button>
                              <button
                                onClick={() => handleEndBattle(
                                  battle.publicKey.toString(),
                                  battle.account.player2.toString()
                                )}
                                className={styles.winButton}
                              >
                                Player 2 Wins
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}