import { useState, useEffect } from "react";
import { useWallet } from "@solana/wallet-adapter-react";
import axios from "axios";

const API_BASE = process.env.NODE_ENV === 'production' ? '/api' : 'http://localhost:5000/api';

export default function BotSettings() {
  const wallet = useWallet();
  const [tp, setTp] = useState(20);
  const [sl, setSl] = useState(10);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  // Load existing settings when wallet connects
  useEffect(() => {
    if (wallet.connected && wallet.publicKey) {
      loadSettings();
    }
  }, [wallet.connected, wallet.publicKey]);

  const loadSettings = async () => {
    try {
      const response = await axios.get(
        `${API_BASE}/config/${wallet.publicKey.toString()}`
      );
      if (response.data) {
        setTp(response.data.takeProfit || 20);
        setSl(response.data.stopLoss || 10);
      }
    } catch (error) {
      console.error("Error loading settings:", error);
    }
  };

  const save = async () => {
    if (!wallet.connected) {
      setMessage("Please connect your wallet first");
      return;
    }

    setLoading(true);
    setMessage("");

    try {
      const response = await axios.post(`${API_BASE}/config`, {
        userId: wallet.publicKey.toString(),
        walletAddress: wallet.publicKey.toString(),
        takeProfit: Number(tp),
        stopLoss: Number(sl)
      });

      if (response.data.success) {
        setMessage("✅ Settings saved successfully!");
        setTimeout(() => setMessage(""), 3000);
      }
    } catch (error) {
      console.error("Error saving settings:", error);
      setMessage("❌ Failed to save settings");
    } finally {
      setLoading(false);
    }
  };

  if (!wallet.connected) {
    return (
      <div className="bot-settings">
        <h2>Trading Bot Settings</h2>
        <p>Please connect your wallet to configure bot settings.</p>
      </div>
    );
  }

  return (
    <div style={{
      border: '1px solid #333',
      padding: '1.5rem',
      borderRadius: '8px',
      background: '#1a1a1a'
    }}>
      <h2 style={{ marginBottom: '1.5rem' }}>⚙️ Trading Bot Settings</h2>

      <div style={{ display: 'grid', gap: '1rem', maxWidth: '400px' }}>
        <div>
          <label style={{ 
            display: 'block', 
            marginBottom: '0.5rem',
            color: '#888',
            fontSize: '0.9rem'
          }}>
            Take Profit (%)
          </label>
          <input 
            type="number"
            value={tp} 
            onChange={(e) => setTp(e.target.value)}
            disabled={loading}
            style={{
              width: '100%',
              padding: '0.75rem',
              background: '#2a2a2a',
              border: '1px solid #444',
              borderRadius: '6px',
              color: '#fff',
              fontSize: '1rem'
            }}
          />
        </div>

        <div>
          <label style={{ 
            display: 'block', 
            marginBottom: '0.5rem',
            color: '#888',
            fontSize: '0.9rem'
          }}>
            Stop Loss (%)
          </label>
          <input 
            type="number"
            value={sl} 
            onChange={(e) => setSl(e.target.value)}
            disabled={loading}
            style={{
              width: '100%',
              padding: '0.75rem',
              background: '#2a2a2a',
              border: '1px solid #444',
              borderRadius: '6px',
              color: '#fff',
              fontSize: '1rem'
            }}
          />
        </div>

        <button 
          onClick={save} 
          disabled={loading}
          style={{
            padding: '0.75rem 1.5rem',
            background: loading ? '#444' : '#4ade80',
            color: loading ? '#888' : '#000',
            border: 'none',
            borderRadius: '6px',
            cursor: loading ? 'not-allowed' : 'pointer',
            fontWeight: 'bold',
            fontSize: '1rem',
            marginTop: '0.5rem'
          }}
        >
          {loading ? "Saving..." : "Save Settings"}
        </button>

        {message && (
          <p style={{ 
            marginTop: '0.5rem',
            padding: '0.75rem',
            background: message.includes('✅') ? '#16a34a22' : '#dc262622',
            border: `1px solid ${message.includes('✅') ? '#16a34a' : '#dc2626'}`,
            borderRadius: '6px',
            color: message.includes('✅') ? '#4ade80' : '#f87171'
          }}>
            {message}
          </p>
        )}
      </div>
    </div>
  );
}
