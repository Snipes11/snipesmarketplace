// components/ArenaManager.js
import { useState, useEffect } from 'react';
import { useConnection, useWallet } from '@solana/wallet-adapter-react';
import { PublicKey } from '@solana/web3.js';
import ProgramService, { ENTRY_FEE, MIN_STAKE, DECIMALS } from '../utils/program-service';
import TransactionService from '../utils/transaction-service';

export default function ArenaManager() {
  const { connection } = useConnection();
  const wallet = useWallet();
  
  const [battles, setBattles] = useState([]);
  const [playerStats, setPlayerStats] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  
  const [battleForm, setBattleForm] = useState({
    stakeAmount: (MIN_STAKE / DECIMALS).toString()
  });

  const [joinForm, setJoinForm] = useState({
    battleId: '',
    stakeAmount: ''
  });

  const programService = new ProgramService(connection, wallet);
  const transactionService = new TransactionService(connection, wallet);

  useEffect(() => {
    if (wallet.connected) {
      loadData();
    }
  }, [wallet.connected]);

  const loadData = async () => {
    try {
      setLoading(true);
      await Promise.all([
        loadBattles(),
        loadPlayerStats()
      ]);
    } catch (err) {
      console.error('Error loading data:', err);
      setError('Failed to load arena data');
    } finally {
      setLoading(false);
    }
  };

  const loadBattles = async () => {
    try {
      const allBattles = await programService.getAllBattles();
      setBattles(allBattles);
    } catch (err) {
      console.error('Error loading battles:', err);
    }
  };

  const loadPlayerStats = async () => {
    try {
      if (wallet.publicKey) {
        const stats = await programService.getPlayerStats(wallet.publicKey);
        setPlayerStats(stats);
      }
    } catch (err) {
      console.error('Error loading player stats:', err);
    }
  };

  const handleRegisterPlayer = async () => {
    if (!wallet.connected) {
      setError('Please connect your wallet');
      return;
    }

    try {
      setLoading(true);
      setError(null);
      
      const resp = await programService.registerPlayer();
      // Handle placeholder response from ProgramService when integration isn't ready
      if (resp && resp.placeholder) {
        setError(resp.message || 'Player registration is not available yet.');
        return;
      }

      const { instructions, signers } = resp;
      const result = await transactionService.executeTransaction(instructions, signers);

      setSuccess(`Player registered successfully! Transaction: ${result.signature}`);
      await loadPlayerStats();
      
    } catch (err) {
      console.error('Error registering player:', err);
      setError(`Failed to register player: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateBattle = async (e) => {
    e.preventDefault();
    if (!wallet.connected) {
      setError('Please connect your wallet');
      return;
    }

    if (!playerStats) {
      setError('Please register as a player first');
      return;
    }

    try {
      setLoading(true);
      setError(null);
      
      const stakeInTokens = parseFloat(battleForm.stakeAmount) * DECIMALS;
      
      if (stakeInTokens < MIN_STAKE) {
        setError(`Minimum stake is ${MIN_STAKE / DECIMALS} SNP tokens`);
        return;
      }
      
      const { instructions, signers } = await programService.createBattle(stakeInTokens);
      const result = await transactionService.executeTransaction(instructions, signers);
      
      setSuccess(`Battle created successfully! Transaction: ${result.signature}`);
      setBattleForm({ stakeAmount: (MIN_STAKE / DECIMALS).toString() });
      await loadBattles();
      
    } catch (err) {
      console.error('Error creating battle:', err);
      setError(`Failed to create battle: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleJoinBattle = async (e) => {
    e.preventDefault();
    if (!wallet.connected) {
      setError('Please connect your wallet');
      return;
    }

    if (!playerStats) {
      setError('Please register as a player first');
      return;
    }

    try {
      setLoading(true);
      setError(null);
      
      const battleAddress = new PublicKey(joinForm.battleId);
      const stakeInTokens = parseFloat(joinForm.stakeAmount) * DECIMALS;
      
      const { instructions, signers } = await programService.joinBattle(
        battleAddress,
        stakeInTokens
      );
      
      const result = await transactionService.executeTransaction(instructions, signers);
      
      setSuccess(`Joined battle successfully! Transaction: ${result.signature}`);
      setJoinForm({ battleId: '', stakeAmount: '' });
      await loadBattles();
      
    } catch (err) {
      console.error('Error joining battle:', err);
      setError(`Failed to join battle: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleEndBattle = async (battleAddress, winner) => {
    if (!wallet.connected) {
      setError('Please connect your wallet');
      return;
    }

    try {
      setLoading(true);
      setError(null);
      
      const { instructions, signers } = await programService.endBattle(
        new PublicKey(battleAddress),
        new PublicKey(winner)
      );
      
      const result = await transactionService.executeTransaction(instructions, signers);
      
      setSuccess(`Battle ended successfully! Transaction: ${result.signature}`);
      await Promise.all([loadBattles(), loadPlayerStats()]);
      
    } catch (err) {
      console.error('Error ending battle:', err);
      setError(`Failed to end battle: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const formatTokenAmount = (amount) => {
    return (amount / DECIMALS).toFixed(2);
  };

  const getBattleStatusColor = (status) => {
    switch (status) {
      case 'Waiting': return '#f59e0b';
      case 'Ongoing': return '#10b981';
      case 'Ended': return '#6b7280';
      default: return '#6b7280';
    }
  };

  const getBattleStatusText = (status) => {
    const statusMap = {
      waiting: 'Waiting for Player',
      ongoing: 'In Progress',
      ended: 'Completed'
    };
    return statusMap[status.toLowerCase()] || status;
  };

  return (
    <div className="arena-manager">
      <div className="arena-header">
        <h1>SNP Arena</h1>
        <p>Battle other players and stake SNP tokens to win rewards</p>
      </div>

      {error && (
        <div className="alert alert-error">
          <div className="alert-content">
            <strong>Error:</strong> {error}
          </div>
          <button onClick={() => setError(null)} className="alert-close">×</button>
        </div>
      )}

      {success && (
        <div className="alert alert-success">
          <div className="alert-content">
            <strong>Success:</strong> {success}
          </div>
          <button onClick={() => setSuccess(null)} className="alert-close">×</button>
        </div>
      )}

      <div className="arena-content">
        {/* Player Stats Section */}
        <div className="section">
          <div className="section-header">
            <div>
              <h2>Player Profile</h2>
              <p>Your arena statistics and performance</p>
            </div>
          </div>

          {!playerStats ? (
            <div className="registration-prompt">
              <div className="prompt-icon">⚔️</div>
              <h3>Join the Arena</h3>
              <p>Register as a player to start battling and earning rewards</p>
              <button 
                onClick={handleRegisterPlayer}
                className="btn btn-primary"
                disabled={loading || !wallet.connected}
              >
                {loading ? 'Registering...' : 'Register Player'}
              </button>
            </div>
          ) : (
            <div className="stats-grid">
              <div className="stat-card">
                <div className="stat-value">{playerStats.level}</div>
                <div className="stat-label">Level</div>
              </div>
              <div className="stat-card">
                <div className="stat-value">{playerStats.exp.toString()}</div>
                <div className="stat-label">Experience</div>
              </div>
              <div className="stat-card">
                <div className="stat-value">{playerStats.wins}</div>
                <div className="stat-label">Wins</div>
              </div>
              <div className="stat-card">
                <div className="stat-value">{playerStats.losses}</div>
                <div className="stat-label">Losses</div>
              </div>
              <div className="stat-card">
                <div className="stat-value">{playerStats.winStreak}</div>
                <div className="stat-label">Win Streak</div>
              </div>
              <div className="stat-card">
                <div className="stat-value">
                  {playerStats.wins + playerStats.losses > 0 
                    ? ((playerStats.wins / (playerStats.wins + playerStats.losses)) * 100).toFixed(1)
                    : '0.0'
                  }%
                </div>
                <div className="stat-label">Win Rate</div>
              </div>
            </div>
          )}
        </div>

        {/* Create Battle Section */}
        {playerStats && (
          <div className="section">
            <div className="section-header">
              <div>
                <h2>Create Battle</h2>
                <p>Start a new battle and set your stake amount</p>
              </div>
            </div>

            <form onSubmit={handleCreateBattle} className="battle-form">
              <div className="form-group">
                <label htmlFor="stakeAmount">
                  Stake Amount (SNP) - Minimum: {MIN_STAKE / DECIMALS}
                </label>
                <input
                  type="number"
                  id="stakeAmount"
                  value={battleForm.stakeAmount}
                  onChange={(e) => setBattleForm({ ...battleForm, stakeAmount: e.target.value })}
                  placeholder={`Minimum ${MIN_STAKE / DECIMALS} SNP`}
                  step="0.000001"
                  min={MIN_STAKE / DECIMALS}
                  required
                  disabled={loading}
                />
                <div className="form-hint">
                  Entry fee: {ENTRY_FEE / DECIMALS} SNP (paid to development fund)
                </div>
              </div>

              <button type="submit" className="btn btn-primary" disabled={loading}>
                {loading ? 'Creating...' : `Create Battle (${ENTRY_FEE / DECIMALS} SNP fee)`}
              </button>
            </form>
          </div>
        )}

        {/* Join Battle Section */}
        {playerStats && (
          <div className="section">
            <div className="section-header">
              <div>
                <h2>Join Battle</h2>
                <p>Join an existing battle by battle ID</p>
              </div>
            </div>

            <form onSubmit={handleJoinBattle} className="battle-form">
              <div className="form-group">
                <label htmlFor="battleId">Battle ID</label>
                <input
                  type="text"
                  id="battleId"
                  value={joinForm.battleId}
                  onChange={(e) => setJoinForm({ ...joinForm, battleId: e.target.value })}
                  placeholder="Enter battle address"
                  required
                  disabled={loading}
                />
              </div>

              <div className="form-group">
                <label htmlFor="joinStakeAmount">Your Stake Amount (SNP)</label>
                <input
                  type="number"
                  id="joinStakeAmount"
                  value={joinForm.stakeAmount}
                  onChange={(e) => setJoinForm({ ...joinForm, stakeAmount: e.target.value })}
                  placeholder="Must be >= opponent's stake"
                  step="0.000001"
                  min="0"
                  required
                  disabled={loading}
                />
                <div className="form-hint">
                  Entry fee: {ENTRY_FEE / DECIMALS} SNP (paid to development fund)
                </div>
              </div>

              <button type="submit" className="btn btn-primary" disabled={loading}>
                {loading ? 'Joining...' : `Join Battle (${ENTRY_FEE / DECIMALS} SNP fee)`}
              </button>
            </form>
          </div>
        )}

        {/* Active Battles */}
        <div className="section">
          <div className="section-header">
            <div>
              <h2>Active Battles</h2>
              <p>View and manage ongoing battles</p>
            </div>
            <button onClick={loadBattles} className="btn btn-secondary" disabled={loading}>
              {loading ? 'Loading...' : 'Refresh'}
            </button>
          </div>

          {loading && battles.length === 0 ? (
            <div className="loading-state">
              <div className="spinner"></div>
              <p>Loading battles...</p>
            </div>
          ) : battles.length === 0 ? (
            <div className="empty-state">
              <div className="empty-icon">⚔️</div>
              <h3>No Active Battles</h3>
              <p>Be the first to create a battle and start earning!</p>
            </div>
          ) : (
            <div className="battles-grid">
              {battles.map((battle, index) => (
                <div key={battle.publicKey.toString()} className="battle-card">
                  <div className="battle-header">
                    <h3>Battle #{index + 1}</h3>
                    <div 
                      className="battle-status"
                      style={{ backgroundColor: getBattleStatusColor(Object.keys(battle.account.status)[0]) }}
                    >
                      {getBattleStatusText(Object.keys(battle.account.status)[0])}
                    </div>
                  </div>

                  <div className="battle-details">
                    <div className="detail-row">
                      <span className="detail-label">Battle ID:</span>
                      <span className="detail-value">
                        {battle.publicKey.toString().slice(0, 8)}...
                      </span>
                    </div>

                    <div className="detail-row">
                      <span className="detail-label">Player 1:</span>
                      <span className="detail-value">
                        {battle.account.player1.toString().slice(0, 8)}...
                      </span>
                    </div>

                    <div className="detail-row">
                      <span className="detail-label">Player 1 Stake:</span>
                      <span className="detail-value stake">
                        {formatTokenAmount(battle.account.player1Stake)} SNP
                      </span>
                    </div>

                    {!battle.account.player2.equals(PublicKey.default) && (
                      <>
                        <div className="detail-row">
                          <span className="detail-label">Player 2:</span>
                          <span className="detail-value">
                            {battle.account.player2.toString().slice(0, 8)}...
                          </span>
                        </div>

                        <div className="detail-row">
                          <span className="detail-label">Player 2 Stake:</span>
                          <span className="detail-value stake">
                            {formatTokenAmount(battle.account.player2Stake)} SNP
                          </span>
                        </div>

                        <div className="detail-row prize-pool">
                          <span className="detail-label">Prize Pool:</span>
                          <span className="detail-value">
                            {formatTokenAmount(
                              battle.account.player1Stake + battle.account.player2Stake
                            )} SNP
                          </span>
                        </div>
                      </>
                    )}

                    {battle.account.status.ended && (
                      <div className="detail-row">
                        <span className="detail-label">Winner:</span>
                        <span className="detail-value winner">
                          {battle.account.winner.toString().slice(0, 8)}...
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="battle-actions">
                    {battle.account.status.waiting && 
                     wallet.publicKey?.toString() !== battle.account.player1.toString() && (
                      <button
                        onClick={() => setJoinForm({ 
                          battleId: battle.publicKey.toString(), 
                          stakeAmount: formatTokenAmount(battle.account.player1Stake)
                        })}
                        className="btn btn-primary btn-sm"
                      >
                        Quick Join
                      </button>
                    )}

                    {battle.account.status.ongoing && 
                     (wallet.publicKey?.toString() === battle.account.player1.toString() ||
                      wallet.publicKey?.toString() === battle.account.player2.toString()) && (
                      <div className="end-battle-controls">
                        <button
                          onClick={() => handleEndBattle(
                            battle.publicKey.toString(),
                            battle.account.player1.toString()
                          )}
                          className="btn btn-success btn-sm"
                        >
                          Player 1 Wins
                        </button>
                        <button
                          onClick={() => handleEndBattle(
                            battle.publicKey.toString(),
                            battle.account.player2.toString()
                          )}
                          className="btn btn-success btn-sm"
                        >
                          Player 2 Wins
                        </button>
                      </div>
                    )}

                    {(battle.account.status.waiting && 
                      wallet.publicKey?.toString() === battle.account.player1.toString()) && (
                      <div className="waiting-indicator">Waiting for opponent...</div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <style jsx>{`
        .arena-manager {
          max-width: 1200px;
          margin: 0 auto;
          padding: 2rem;
          font-family: 'Inter', sans-serif;
        }

        .arena-header {
          text-align: center;
          margin-bottom: 3rem;
        }

        .arena-header h1 {
          font-size: 2.5rem;
          font-weight: 700;
          color: #1a1a1a;
          margin: 0 0 0.5rem 0;
        }

        .arena-header p {
          font-size: 1.125rem;
          color: #6b7280;
          margin: 0;
        }

        .alert {
          padding: 1rem;
          border-radius: 0.5rem;
          margin-bottom: 2rem;
          display: flex;
          justify-content: space-between;
          align-items: center;
        }

        .alert-error {
          background-color: #fef2f2;
          border: 1px solid #fecaca;
          color: #dc2626;
        }

        .alert-success {
          background-color: #f0fdf4;
          border: 1px solid #bbf7d0;
          color: #16a34a;
        }

        .alert-close {
          background: none;
          border: none;
          font-size: 1.5rem;
          cursor: pointer;
          padding: 0;
          margin-left: 1rem;
        }

        .arena-content {
          display: grid;
          gap: 3rem;
        }

        .section {
          background: #ffffff;
          border-radius: 1rem;
          padding: 2rem;
          box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);
          border: 1px solid #e5e7eb;
        }

        .section-header {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          margin-bottom: 1.5rem;
        }

        .section-header div {
          flex: 1;
        }

        .section-header h2 {
          font-size: 1.5rem;
          font-weight: 600;
          color: #1a1a1a;
          margin: 0 0 0.25rem 0;
        }

        .section-header p {
          color: #6b7280;
          margin: 0;
        }

        .registration-prompt {
          text-align: center;
          padding: 3rem;
        }

        .prompt-icon {
          font-size: 3rem;
          margin-bottom: 1rem;
        }

        .registration-prompt h3 {
          font-size: 1.25rem;
          font-weight: 600;
          color: #1a1a1a;
          margin: 0 0 0.5rem 0;
        }

        .registration-prompt p {
          color: #6b7280;
          margin-bottom: 2rem;
        }

        .stats-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
          gap: 1rem;
        }

        .stat-card {
          text-align: center;
          padding: 1.5rem;
          background: #f8fafc;
          border-radius: 0.75rem;
          border: 1px solid #e2e8f0;
        }

        .stat-value {
          font-size: 2rem;
          font-weight: 700;
          color: #1a1a1a;
          margin-bottom: 0.25rem;
        }

        .stat-label {
          font-size: 0.875rem;
          color: #6b7280;
          font-weight: 500;
        }

        .battle-form {
          display: grid;
          gap: 1.5rem;
        }

        .form-group {
          display: grid;
          gap: 0.5rem;
        }

        .form-group label {
          font-weight: 500;
          color: #374151;
        }

        .form-group input {
          padding: 0.75rem;
          border: 1px solid #d1d5db;
          border-radius: 0.5rem;
          font-size: 1rem;
          transition: border-color 0.2s;
        }

        .form-group input:focus {
          outline: none;
          border-color: #3b82f6;
          box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.1);
        }

        .form-group input:disabled {
          background-color: #f9fafb;
          cursor: not-allowed;
        }

        .form-hint {
          font-size: 0.875rem;
          color: #6b7280;
        }

        .btn {
          padding: 0.75rem 1.5rem;
          border-radius: 0.5rem;
          font-weight: 500;
          font-size: 1rem;
          border: none;
          cursor: pointer;
          transition: all 0.2s;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          text-decoration: none;
        }

        .btn:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }

        .btn-primary {
          background-color: #3b82f6;
          color: white;
        }

        .btn-primary:hover:not(:disabled) {
          background-color: #2563eb;
        }

        .btn-secondary {
          background-color: #f3f4f6;
          color: #374151;
          border: 1px solid #d1d5db;
        }

        .btn-secondary:hover:not(:disabled) {
          background-color: #e5e7eb;
        }

        .btn-success {
          background-color: #10b981;
          color: white;
        }

        .btn-success:hover:not(:disabled) {
          background-color: #059669;
        }

        .btn-sm {
          padding: 0.5rem 1rem;
          font-size: 0.875rem;
        }

        .loading-state, .empty-state {
          text-align: center;
          padding: 3rem;
          color: #6b7280;
        }

        .spinner {
          width: 2rem;
          height: 2rem;
          border: 2px solid #e5e7eb;
          border-top: 2px solid #3b82f6;
          border-radius: 50%;
          animation: spin 1s linear infinite;
          margin: 0 auto 1rem auto;
        }

        .empty-icon {
          font-size: 3rem;
          margin-bottom: 1rem;
        }

        .battles-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(380px, 1fr));
          gap: 1.5rem;
        }

        .battle-card {
          border: 1px solid #e5e7eb;
          border-radius: 0.75rem;
          padding: 1.5rem;
          background: #ffffff;
          transition: box-shadow 0.2s;
        }

        .battle-card:hover {
          box-shadow: 0 10px 25px -3px rgba(0, 0, 0, 0.1);
        }

        .battle-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 1rem;
        }

        .battle-header h3 {
          font-size: 1.125rem;
          font-weight: 600;
          color: #1a1a1a;
          margin: 0;
        }

        .battle-status {
          padding: 0.25rem 0.75rem;
          color: white;
          border-radius: 1rem;
          font-size: 0.75rem;
          font-weight: 500;
        }

        .battle-details {
          display: grid;
          gap: 0.75rem;
          margin-bottom: 1.5rem;
        }

        .detail-row {
          display: flex;
          justify-content: space-between;
          align-items: center;
        }

        .detail-row.prize-pool {
          padding-top: 0.75rem;
          border-top: 1px solid #e5e7eb;
          font-weight: 600;
        }

        .detail-label {
          font-weight: 500;
          color: #6b7280;
        }

        .detail-value {
          color: #1a1a1a;
          font-family: 'JetBrains Mono', monospace;
        }

        .detail-value.stake {
          font-weight: 600;
          color: #7c3aed;
        }

        .detail-value.winner {
          font-weight: 600;
          color: #059669;
        }

        .battle-actions {
          display: flex;
          gap: 0.75rem;
          flex-wrap: wrap;
        }

        .end-battle-controls {
          display: flex;
          gap: 0.5rem;
          flex: 1;
        }

        .end-battle-controls .btn {
          flex: 1;
        }

        .waiting-indicator {
          padding: 0.5rem 1rem;
          background-color: #fef3c7;
          color: #92400e;
          border-radius: 0.5rem;
          font-weight: 500;
          text-align: center;
          flex: 1;
        }

        @keyframes spin {
          to { transform: rotate(360deg); }
        }

        @media (max-width: 768px) {
          .arena-manager {
            padding: 1rem;
          }
          
          .section {
            padding: 1.5rem;
          }
          
          .section-header {
            flex-direction: column;
            gap: 1rem;
            align-items: stretch;
          }
          
          .battles-grid {
            grid-template-columns: 1fr;
          }
          
          .stats-grid {
            grid-template-columns: repeat(2, 1fr);
          }
          
          .end-battle-controls {
            flex-direction: column;
          }
        }
      `}</style>
    </div>
  );
}