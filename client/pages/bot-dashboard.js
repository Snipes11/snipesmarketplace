import { useState } from "react";
import { useWallet } from "@solana/wallet-adapter-react";
import useSWR from "swr";
import axios from "axios";
import Layout from "../components/Layout";
import styles from "../styles/BotDashboard.module.css";

const API_BASE = process.env.NODE_ENV === 'production' ? '/api' : 'http://localhost:5000/api';
const fetcher = url => axios.get(url).then(res => res.data);

export default function BotDashboard() {
  const wallet = useWallet();
  const walletAddress = wallet.publicKey?.toString();
  const [activeTab, setActiveTab] = useState('overview');
  
  // Fetch bot statistics
  const { data: statsData } = useSWR(
    walletAddress ? `${API_BASE}/trading-bot/stats/${walletAddress}` : null,
    fetcher,
    { refreshInterval: 5000 } // Refresh every 5 seconds
  );

  // Fetch active positions
  const { data: positionsData, mutate: mutatePositions } = useSWR(
    walletAddress ? `${API_BASE}/trading-bot/positions/${walletAddress}?status=pending` : null,
    fetcher,
    { refreshInterval: 10000 } // Refresh every 10 seconds
  );

  // Fetch trade history
  const { data: historyData } = useSWR(
    walletAddress ? `${API_BASE}/trading-bot/history/${walletAddress}` : null,
    fetcher
  );

  // Fetch bot config
  const { data: configData, mutate: mutateConfig } = useSWR(
    walletAddress ? `${API_BASE}/trading-bot/config/${walletAddress}` : null,
    fetcher
  );

  const toggleBot = async () => {
    try {
      const newStatus = !statsData?.stats?.isActive;
      await axios.post(`${API_BASE}/trading-bot/toggle`, {
        walletAddress,
        isActive: newStatus
      });
      mutateConfig();
      alert(newStatus ? 'Trading bot activated!' : 'Trading bot paused');
    } catch (error) {
      alert('Error toggling bot: ' + error.message);
    }
  };

  const closePosition = async (positionId) => {
    if (!confirm('Are you sure you want to manually close this position?')) return;
    
    try {
      await axios.delete(`${API_BASE}/trading-bot/position/${positionId}`, {
        data: { reason: 'Manual close by user' }
      });
      mutatePositions();
      alert('Position closed successfully');
    } catch (error) {
      alert('Error closing position: ' + error.message);
    }
  };

  if (!wallet.connected) {
    return (
      <Layout>
        <div className={styles.container}>
          <div className={styles.connectPrompt}>
            <h1>Trading Bot Dashboard</h1>
            <p>Connect your wallet to access the automated trading bot</p>
            <div className={styles.features}>
              <div className={styles.feature}>Automated Take Profit & Stop Loss</div>
              <div className={styles.feature}>Trailing Stop Protection</div>
              <div className={styles.feature}>Partial Sell Strategies</div>
              <div className={styles.feature}>Real-time Position Monitoring</div>
            </div>
          </div>
        </div>
      </Layout>
    );
  }

  const stats = statsData?.stats || {};
  const positions = positionsData?.positions || [];
  const history = historyData?.history || [];
  const historyStats = historyData?.stats || {};
  const config = configData?.config || {};

  return (
    <Layout>
      <div className={styles.container}>
        {/* Header */}
        <div className={styles.header}>
          <div>
            <h1>Trading Bot Dashboard</h1>
            <p className={styles.walletAddress}>
              {walletAddress?.slice(0, 6)}...{walletAddress?.slice(-4)}
            </p>
          </div>
          <button 
            className={`${styles.toggleBtn} ${stats.isActive ? styles.active : ''}`}
            onClick={toggleBot}
          >
            {stats.isActive ? 'Pause Bot' : 'Start Bot'}
          </button>
        </div>

        {/* Stats Cards */}
        <div className={styles.statsGrid}>
          <div className={styles.statCard}>
            <div className={styles.statLabel}>Bot Status</div>
            <div className={styles.statValue}>
              <span className={stats.isActive ? styles.active : styles.inactive}>
                {stats.isActive ? 'Active' : 'Inactive'}
              </span>
            </div>
          </div>
          <div className={styles.statCard}>
            <div className={styles.statLabel}>Active Positions</div>
            <div className={styles.statValue}>{stats.activePositions || 0}</div>
          </div>
          <div className={styles.statCard}>
            <div className={styles.statLabel}>Completed Trades</div>
            <div className={styles.statValue}>{stats.completedTrades || 0}</div>
          </div>
          <div className={styles.statCard}>
            <div className={styles.statLabel}>Total P&L</div>
            <div className={`${styles.statValue} ${parseFloat(stats.totalPnL) >= 0 ? styles.profit : styles.loss}`}>
              {parseFloat(stats.totalPnL) >= 0 ? '+' : ''}{stats.totalPnL || '0.00'}%
            </div>
          </div>
          <div className={styles.statCard}>
            <div className={styles.statLabel}>Win Rate</div>
            <div className={styles.statValue}>{stats.winRate || '0.00'}%</div>
          </div>
        </div>

        {/* Tabs */}
        <div className={styles.tabs}>
          <button 
            className={activeTab === 'overview' ? styles.activeTab : ''}
            onClick={() => setActiveTab('overview')}
          >
            Overview
          </button>
          <button 
            className={activeTab === 'positions' ? styles.activeTab : ''}
            onClick={() => setActiveTab('positions')}
          >
            Active Positions ({positions.length})
          </button>
          <button 
            className={activeTab === 'history' ? styles.activeTab : ''}
            onClick={() => setActiveTab('history')}
          >
            History
          </button>
        </div>

        {/* Tab Content */}
        <div className={styles.tabContent}>
          {activeTab === 'overview' && (
            <div className={styles.overview}>
              <div className={styles.section}>
                <h2>Bot Configuration</h2>
                <div className={styles.configGrid}>
                  <div className={styles.configItem}>
                    <span>Take Profit:</span>
                    <strong>{config.takeProfit || 50}%</strong>
                  </div>
                  <div className={styles.configItem}>
                    <span>Stop Loss:</span>
                    <strong>{config.stopLoss || 20}%</strong>
                  </div>
                  <div className={styles.configItem}>
                    <span>Trailing Stop:</span>
                    <strong>{config.trailingStopEnabled ? `Enabled: ${config.trailingStopDistance}%` : 'Disabled'}</strong>
                  </div>
                  <div className={styles.configItem}>
                    <span>Partial Sells:</span>
                    <strong>{config.partialSellEnabled ? 'Enabled' : 'Disabled'}</strong>
                  </div>
                </div>
              </div>

              <div className={styles.section}>
                <h2>Quick Start Guide</h2>
                <ol className={styles.guideList}>
                  <li>Go to <strong>Wallet Manager</strong> page to configure trading settings</li>
                  <li>Add your wallet with private key (encrypted storage)</li>
                  <li>Set Take Profit (TP) and Stop Loss (SL) percentages</li>
                  <li>Enable optional features like Trailing Stop and Partial Sells</li>
                  <li>Return here and click <strong>Start Bot</strong> to activate monitoring</li>
                  <li>Buy tokens - the bot will automatically monitor your positions</li>
                  <li>Bot executes sells when TP/SL conditions are met</li>
                </ol>
                <a href="/wallet-manager" className={styles.settingsLink}>
                  Go to Wallet Manager
                </a>
              </div>
            </div>
          )}

          {activeTab === 'positions' && (
            <div className={styles.positions}>
              {positions.length === 0 ? (
                <div className={styles.emptyState}>
                  <p>No active positions</p>
                  <p className={styles.hint}>Buy some tokens and the bot will start monitoring them automatically</p>
                </div>
              ) : (
                <div className={styles.positionsGrid}>
                  {positions.map(pos => (
                    <div key={pos._id} className={styles.positionCard}>
                      <div className={styles.positionHeader}>
                        <span className={styles.tokenMint}>
                          {pos.mint?.slice(0, 4)}...{pos.mint?.slice(-4)}
                        </span>
                        <button 
                          className={styles.closeBtn}
                          onClick={() => closePosition(pos._id)}
                          title="Manually close position"
                        >
                          ×
                        </button>
                      </div>
                      <div className={styles.positionDetails}>
                        <div className={styles.detail}>
                          <span>Entry Price:</span>
                          <strong>${pos.entryPrice?.toFixed(4) || 'N/A'}</strong>
                        </div>
                        <div className={styles.detail}>
                          <span>Amount:</span>
                          <strong>{pos.amount} SOL</strong>
                        </div>
                        <div className={styles.detail}>
                          <span>Highest Price:</span>
                          <strong>${pos.highestPrice?.toFixed(4) || 'N/A'}</strong>
                        </div>
                        {pos.currentPnL !== null && (
                          <div className={styles.detail}>
                            <span>Current P&L:</span>
                            <strong className={pos.currentPnL >= 0 ? styles.profit : styles.loss}>
                              {pos.currentPnL >= 0 ? '+' : ''}{pos.currentPnL?.toFixed(2)}%
                            </strong>
                          </div>
                        )}
                      </div>
                      {pos.partialSells?.length > 0 && (
                        <div className={styles.partialSells}>
                          <strong>Partial Sells:</strong>
                          {pos.partialSells.map((sell, i) => (
                            <div key={i} className={styles.partialSell}>
                              {sell.percentage}% at ${sell.price?.toFixed(4)}
                            </div>
                          ))}
                        </div>
                      )}
                      <div className={styles.positionFooter}>
                        <a 
                          href={`https://solscan.io/tx/${pos.signature}?cluster=devnet`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={styles.txLink}
                        >
                          View Buy TX ↗
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'history' && (
            <div className={styles.history}>
              {history.length === 0 ? (
                <div className={styles.emptyState}>
                  <p>No trade history yet</p>
                </div>
              ) : (
                <>
                  <div className={styles.historyStats}>
                    <div className={styles.historyStat}>
                      <span>Total Trades:</span>
                      <strong>{historyStats.totalTrades || 0}</strong>
                    </div>
                    <div className={styles.historyStat}>
                      <span>Profitable:</span>
                      <strong className={styles.profit}>{historyStats.profitableTrades || 0}</strong>
                    </div>
                    <div className={styles.historyStat}>
                      <span>Avg P&L:</span>
                      <strong className={historyStats.avgPnL >= 0 ? styles.profit : styles.loss}>
                        {historyStats.avgPnL >= 0 ? '+' : ''}{historyStats.avgPnL?.toFixed(2)}%
                      </strong>
                    </div>
                    <div className={styles.historyStat}>
                      <span>Best Trade:</span>
                      <strong className={styles.profit}>+{historyStats.bestTrade?.toFixed(2)}%</strong>
                    </div>
                  </div>

                  <div className={styles.historyList}>
                    {history.map(trade => {
                      const pnl = ((trade.exitPrice - trade.entryPrice) / trade.entryPrice) * 100;
                      return (
                        <div key={trade._id} className={styles.historyCard}>
                          <div className={styles.historyHeader}>
                            <span className={styles.tokenMint}>
                              {trade.mint?.slice(0, 4)}...{trade.mint?.slice(-4)}
                            </span>
                            <span className={`${styles.pnl} ${pnl >= 0 ? styles.profit : styles.loss}`}>
                              {pnl >= 0 ? '+' : ''}{pnl.toFixed(2)}%
                            </span>
                          </div>
                          <div className={styles.historyDetails}>
                            <div>Entry: ${trade.entryPrice?.toFixed(4)}</div>
                            <div>Exit: ${trade.exitPrice?.toFixed(4)}</div>
                            <div>Amount: {trade.amount} SOL</div>
                          </div>
                          <div className={styles.exitReason}>{trade.exitReason}</div>
                          <div className={styles.historyFooter}>
                            <span>{new Date(trade.completedAt).toLocaleDateString()}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}
