import { useState, useEffect } from 'react';
import { useWallet } from '@solana/wallet-adapter-react';
import Layout from '../components/Layout';
import axios from 'axios';
import styles from '../styles/WalletManager.module.css';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

export default function WalletManager() {
  const wallet = useWallet();
  const [wallets, setWallets] = useState([]);
  const [config, setConfig] = useState(null);
  const [loading, setLoading] = useState(false);
  const [showAddWallet, setShowAddWallet] = useState(false);
  
  const [newWallet, setNewWallet] = useState({
    label: '',
    privateKey: '',
    rpcUrl: 'https://api.mainnet-beta.solana.com',
    isMainRpc: false
  });

  const rpcOptions = [
    { name: 'Premium RPC (Fastest)', url: 'https://mainnet.helius-rpc.com/?api-key=YOUR_KEY' },
    { name: 'Private Endpoint', url: 'https://YOUR_ENDPOINT.quiknode.pro/' },
    { name: 'Public RPC (Free)', url: 'https://api.mainnet-beta.solana.com' },
    { name: 'Alternative RPC', url: 'https://ssc-dao.genesysgo.net/' }
  ];

  useEffect(() => {
    if (wallet.publicKey) {
      fetchWallets();
      fetchConfig();
    }
  }, [wallet.publicKey]);

  const fetchWallets = async () => {
    try {
      const res = await axios.get(`${API_BASE}/wallets/${wallet.publicKey.toString()}`);
      setWallets(res.data);
    } catch (error) {
      console.error('Error fetching wallets:', error);
    }
  };

  const fetchConfig = async () => {
    try {
      const res = await axios.get(`${API_BASE}/config/${wallet.publicKey.toString()}`);
      setConfig(res.data);
    } catch (error) {
      console.error('Error fetching config:', error);
    }
  };

  const handleAddWallet = async (e) => {
    e.preventDefault();
    setLoading(true);
    
    try {
      await axios.post(`${API_BASE}/wallets`, {
        userId: wallet.publicKey.toString(),
        ...newWallet
      });
      
      setShowAddWallet(false);
      setNewWallet({
        label: '',
        privateKey: '',
        rpcUrl: 'https://api.mainnet-beta.solana.com',
        isMainRpc: false
      });
      fetchWallets();
    } catch (error) {
      alert(`Error: ${error.response?.data?.error || error.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteWallet = async (id) => {
    if (!confirm('Are you sure you want to delete this wallet?')) return;
    
    try {
      await axios.delete(`${API_BASE}/wallets/${id}`);
      fetchWallets();
    } catch (error) {
      alert(`Error: ${error.response?.data?.error || error.message}`);
    }
  };

  const handleSetMainRpc = async (id) => {
    try {
      await axios.put(`${API_BASE}/wallets/${id}`, { isMainRpc: true });
      fetchWallets();
    } catch (error) {
      alert(`Error: ${error.response?.data?.error || error.message}`);
    }
  };

  const handleConfigChange = async (field, value) => {
    try {
      // Check if wallets exist first
      if (!wallets || wallets.length === 0) {
        alert('Please add a wallet first before configuring trading settings');
        return;
      }
      
      const updatedConfig = { 
        ...(config || {}), 
        [field]: value, 
        userId: wallet.publicKey.toString() 
      };
      await axios.post(`${API_BASE}/config`, updatedConfig);
      setConfig(updatedConfig);
    } catch (error) {
      console.error('Error updating config:', error);
      alert(`Config Error: ${error.response?.data?.error || error.message}`);
    }
  };

  if (!wallet.connected) {
    return (
      <Layout>
        <div className={styles.container}>
          <h1>Wallet Manager</h1>
          <p className={styles.warning}>Please connect your wallet to continue</p>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className={styles.container}>
        <div className={styles.header}>
          <h1>Advanced Trading Hub</h1>
          <p>Professional wallet management and automated trading configuration</p>
          {config && (
            <div className={styles.statusBadges}>
              <span className={config.autoTrade ? styles.badgeActive : styles.badgeInactive}>
                {config.autoTrade ? 'Auto-Trade Active' : 'Manual Mode'}
              </span>
              <span className={styles.badgeInfo}>
                {wallets.length} {wallets.length === 1 ? 'Wallet' : 'Wallets'}
              </span>
              <span className={styles.badgeInfo}>
                Safety Score: {config.minSafetyScore || 60}%
              </span>
            </div>
          )}
        </div>

        {/* Wallets Section */}
        <div className={styles.section}>
          <div className={styles.sectionHeader}>
            <h2>Connected Accounts</h2>
            <button onClick={() => setShowAddWallet(!showAddWallet)} className={styles.btnPrimary}>
              {showAddWallet ? 'Cancel' : 'Add New Wallet'}
            </button>
          </div>

          {showAddWallet && (
            <form onSubmit={handleAddWallet} className={styles.addWalletForm}>
              <div className={styles.formGroup}>
                <label>Account Name</label>
                <input
                  type="text"
                  placeholder="e.g., Primary Trading Account"
                  value={newWallet.label}
                  onChange={(e) => setNewWallet({...newWallet, label: e.target.value})}
                  required
                />
              </div>

              <div className={styles.formGroup}>
                <label>Wallet Private Key (Base58 Format)</label>
                <textarea
                  placeholder="Enter your Solana private key (AES-256 encrypted storage)"
                  value={newWallet.privateKey}
                  onChange={(e) => setNewWallet({...newWallet, privateKey: e.target.value})}
                  required
                  className={styles.privateKeyInput}
                />
                <small>Bank-grade encryption protects your keys</small>
              </div>

              <div className={styles.formGroup}>
                <label>RPC Provider</label>
                <select
                  value={newWallet.rpcUrl}
                  onChange={(e) => setNewWallet({...newWallet, rpcUrl: e.target.value})}
                >
                  {rpcOptions.map(rpc => (
                    <option key={rpc.url} value={rpc.url}>{rpc.name}</option>
                  ))}
                </select>
                <small>Premium RPCs offer lower latency and higher success rates</small>
              </div>

              <div className={styles.formGroup}>
                <label>
                  <input
                    type="checkbox"
                    checked={newWallet.isMainRpc}
                    onChange={(e) => setNewWallet({...newWallet, isMainRpc: e.target.checked})}
                  />
                  Set as Main RPC
                </label>
              </div>

              <button type="submit" disabled={loading} className={styles.btnSuccess}>
                {loading ? 'Adding...' : 'Add Wallet'}
              </button>
            </form>
          )}

          <div className={styles.walletsList}>
            {wallets.length === 0 ? (
              <p className={styles.emptyState}>No wallets added yet. Add your first wallet to get started!</p>
            ) : (
              wallets.map(w => (
                <div key={w._id} className={`${styles.walletCard} ${w.isMainRpc ? styles.mainRpc : ''}`}>
                  <div className={styles.walletHeader}>
                    <h3>{w.isMainRpc && '⭐ '}{w.label}</h3>
                    <span className={styles.balance}>{w.balance?.toFixed(4) || '0.0000'} SOL</span>
                  </div>
                  <div className={styles.walletDetails}>
                    <p><strong>Address:</strong> {w.publicKey.slice(0, 12)}...{w.publicKey.slice(-12)}</p>
                    <p><strong>RPC:</strong> {w.rpcUrl}</p>
                  </div>
                  <div className={styles.walletActions}>
                    {!w.isMainRpc && (
                      <button onClick={() => handleSetMainRpc(w._id)} className={styles.btnSecondary}>
                        Set as Main
                      </button>
                    )}
                    <button onClick={() => handleDeleteWallet(w._id)} className={styles.btnDanger}>
                      Delete
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Trading Configuration */}
        {config && (
          <div className={styles.section}>
            <h2>Strategy Configuration</h2>
            
            <div className={styles.configGrid}>
              <div className={styles.configItem}>
                <label>Discord User ID (Link your Discord bot)</label>
                <input
                  type="text"
                  placeholder="Right-click your Discord profile → Copy User ID"
                  value={config.discordUserId || ''}
                  onChange={(e) => handleConfigChange('discordUserId', e.target.value)}
                />
                <small>Enable Developer Mode in Discord settings to copy your User ID</small>
              </div>

              <div className={styles.configItem}>
                <label>Position Size: {config.tradeSize}% of available balance</label>
                <input
                  type="range"
                  min="10"
                  max="40"
                  value={config.tradeSize}
                  onChange={(e) => handleConfigChange('tradeSize', parseInt(e.target.value))}
                />
                <small>Risk Management: 10-40% per position</small>
              </div>

              <div className={styles.configItem}>
                <label>Stop Loss Threshold: {config.stopLoss}%</label>
                <input
                  type="number"
                  min="5"
                  max="50"
                  value={config.stopLoss}
                  onChange={(e) => handleConfigChange('stopLoss', parseInt(e.target.value))}
                />
              </div>

              <div className={styles.configItem}>
                <label>Take Profit Target: {config.takeProfit}%</label>
                <input
                  type="number"
                  min="5"
                  max="100"
                  value={config.takeProfit}
                  onChange={(e) => handleConfigChange('takeProfit', parseInt(e.target.value))}
                />
              </div>

              <div className={styles.configItem}>
                <label>Token Age (hours)</label>
                <div className={styles.rangeGroup}>
                  <input
                    type="number"
                    placeholder="Min"
                    value={config.minTokenAge}
                    onChange={(e) => handleConfigChange('minTokenAge', parseInt(e.target.value))}
                  />
                  <span>to</span>
                  <input
                    type="number"
                    placeholder="Max"
                    value={config.maxTokenAge}
                    onChange={(e) => handleConfigChange('maxTokenAge', parseInt(e.target.value))}
                  />
                </div>
              </div>

              <div className={styles.configItem}>
                <label>Market Cap Range ($)</label>
                <div className={styles.rangeGroup}>
                  <input
                    type="number"
                    placeholder="Min"
                    value={config.minMarketCap}
                    onChange={(e) => handleConfigChange('minMarketCap', parseInt(e.target.value))}
                  />
                  <span>to</span>
                  <input
                    type="number"
                    placeholder="Max"
                    value={config.maxMarketCap}
                    onChange={(e) => handleConfigChange('maxMarketCap', parseInt(e.target.value))}
                  />
                </div>
              </div>

              <div className={styles.configItem}>
                <label>
                  <input
                    type="checkbox"
                    checked={config.autoTrade}
                    onChange={(e) => handleConfigChange('autoTrade', e.target.checked)}
                  />
                  Automated Trading Mode
                </label>
                <small>Execute trades automatically when conditions are met</small>
              </div>

              <div className={styles.configItem}>
                <label>
                  <input
                    type="checkbox"
                    checked={config.meteoraEnabled}
                    onChange={(e) => handleConfigChange('meteoraEnabled', e.target.checked)}
                  />
                  Advanced Pool Features
                </label>
                <small>Dynamic liquidity pool integration and monitoring</small>
              </div>

              <div className={styles.configItem}>
                <label>Rug Protection: {config.rugProtection}% {config.rugProtection === 0 ? '(Disabled)' : ''}</label>
                <input
                  type="range"
                  min="0"
                  max="50"
                  value={config.rugProtection}
                  onChange={(e) => handleConfigChange('rugProtection', parseInt(e.target.value))}
                />
                <small>Auto-close if price drops by this % within 1 minute (Recommended: 20%)</small>
              </div>

              <div className={styles.configItem}>
                <label>Minimum Safety Score: {config.minSafetyScore || 60}</label>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={config.minSafetyScore || 60}
                  onChange={(e) => handleConfigChange('minSafetyScore', parseInt(e.target.value))}
                />
                <small>Rug-pull detection score (0=disabled, 60=moderate, 80+=very safe)</small>
              </div>

              <div className={styles.configItem}>
                <label>
                  <input
                    type="checkbox"
                    checked={config.partialSellEnabled || false}
                    onChange={(e) => handleConfigChange('partialSellEnabled', e.target.checked)}
                  />
                  Partial Sell Strategy
                </label>
                <small>Take profits at multiple levels (sell 25% at +20%, keep rest for higher gains)</small>
              </div>

              <div className={styles.configItem}>
                <label>
                  <input
                    type="checkbox"
                    checked={config.trailingStopEnabled || false}
                    onChange={(e) => handleConfigChange('trailingStopEnabled', e.target.checked)}
                  />
                  Trailing Stop-Loss ({config.trailingStopDistance || 10}% below peak)
                </label>
                <small>Protect profits by adjusting stop-loss as price rises</small>
              </div>

              <div className={styles.configItem}>
                <label>Max Open Positions: {config.maxOpenPositions || 10}</label>
                <input
                  type="number"
                  min="1"
                  max="50"
                  value={config.maxOpenPositions || 10}
                  onChange={(e) => handleConfigChange('maxOpenPositions', parseInt(e.target.value))}
                />
                <small>Maximum number of simultaneous trades</small>
              </div>

              <div className={styles.configItem}>
                <label>Max Daily Loss: {config.maxDailyLoss || 0} SOL {config.maxDailyLoss === 0 ? '(Unlimited)' : ''}</label>
                <input
                  type="number"
                  min="0"
                  step="0.1"
                  value={config.maxDailyLoss || 0}
                  onChange={(e) => handleConfigChange('maxDailyLoss', parseFloat(e.target.value))}
                />
                <small>Auto-pause trading after reaching daily loss limit (0 = no limit)</small>
              </div>

              <div className={styles.configItem}>
                <label>Cooldown Period: {config.cooldownMinutes || 5} minutes</label>
                <input
                  type="number"
                  min="0"
                  max="60"
                  value={config.cooldownMinutes || 5}
                  onChange={(e) => handleConfigChange('cooldownMinutes', parseInt(e.target.value))}
                />
                <small>Wait time between consecutive trades</small>
              </div>
            </div>
          </div>
        )}

        {/* Discord/Telegram Info */}
        <div className={styles.infoBox}>
          <h3>Available Commands</h3>
          <div className={styles.commandsList}>
            <div><code>/start</code> - Setup guide</div>
            <div><code>/deposit &lt;amount&gt;</code> - Fund account</div>
            <div><code>/wallet</code> - Check balances</div>
            <div><code>/config</code> - View strategy</div>
            <div><code>/status</code> - Performance stats</div>
          </div>
        </div>
      </div>
    </Layout>
  );
}
