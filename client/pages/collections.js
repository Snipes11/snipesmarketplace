import { useState, useEffect } from 'react';
import { useWallet } from '@solana/wallet-adapter-react';
import Sidebar from '../components/Sidebar';
import styles from '../styles/collections.module.css';

export default function Collections() {
  const { connected } = useWallet();
  const [activeTab, setActiveTab] = useState('Top');
  const [collapsed, setCollapsed] = useState(false);
  const [collections, setCollections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const tabs = [
    { id: 'Top', label: 'Top', icon: '' },
    { id: 'Trending', label: 'Trending', icon: '' },
    { id: 'Watchlist', label: 'Watchlist', icon: '' }
  ];

  // Fetch collections from API
  const fetchCollections = async (tab = 'Top') => {
    setLoading(true);
    setError(null);
    
    try {
      const backendUrl = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:5000';
      const response = await fetch(`${backendUrl}/api/collections?tab=${tab}`);
      
      if (!response.ok) {
        throw new Error(`Failed to fetch collections: ${response.status}`);
      }
      
      const data = await response.json();
      
      if (data.success) {
        setCollections(data.collections || []);
      } else {
        throw new Error(data.message || 'Failed to load collections');
      }
    } catch (err) {
      console.error('Error fetching collections:', err);
      setError(err.message);
      setCollections([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCollections(activeTab);
  }, [activeTab]);

  const renderChart = (type) => {
    const isUp = type === 'up';
    return (
      <svg width="60" height="20" viewBox="0 0 60 20" className={styles.chart}>
        <path
          d={isUp ? "M5,15 L15,10 L25,12 L35,8 L45,5 L55,3" : "M5,5 L15,8 L25,6 L35,12 L45,15 L55,17"}
          stroke={isUp ? '#10b981' : '#ef4444'}
          strokeWidth="2"
          fill="none"
        />
      </svg>
    );
  };

  return (
    <div className={`${styles.collectionsPage} ${collapsed ? styles.collapsed : ''}`}>
      <Sidebar collapsed={collapsed} setCollapsed={setCollapsed} />
      
      <div className={styles.mainContent}>
        {/* Header */}
        <div className={styles.header}>
          <h1>Collections</h1>
          <div className={styles.headerActions}>
            <button className={styles.menuBtn}>Menu</button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className={styles.tabNavigation}>
          {tabs.map(tab => (
            <button
              key={tab.id}
              className={`${styles.tabButton} ${activeTab === tab.id ? styles.active : ''}`}
              onClick={() => setActiveTab(tab.id)}
            >
              <span className={styles.tabIcon}>{tab.icon}</span>
              <span className={styles.tabLabel}>{tab.label}</span>
            </button>
          ))}
        </div>

        {/* Table Header */}
        <div className={styles.tableHeader}>
          <div className={styles.collectionColumn}>COLLECTION</div>
          <div className={styles.floorPriceColumn}>
            FLOOR PRICE 
            <span className={styles.sortIcon}>⌄</span>
          </div>
          <div className={styles.lastColumn}>LAST 7D</div>
        </div>

        {/* Collections List */}
        <div className={styles.collectionsList}>
          {loading ? (
            <div className={styles.loading}>
              <div className={styles.spinner}></div>
              <span>Loading collections...</span>
            </div>
          ) : error ? (
            <div className={styles.loading}>
              <div style={{ color: '#ef4444', fontSize: '1.2rem' }}>ERROR</div>
              <span>Error loading collections: {error}</span>
              <button 
                onClick={() => fetchCollections(activeTab)} 
                className={styles.menuBtn}
                style={{ marginTop: '12px' }}
              >
                Retry
              </button>
            </div>
          ) : collections.length === 0 ? (
            <div className={styles.loading}>
              <div>EMPTY</div>
              <span>No collections found for {activeTab}</span>
            </div>
          ) : (
            collections.map((collection, index) => (
              <div 
                key={collection.id} 
                className={styles.collectionRow}
                onClick={() => window.location.href = `/inscriptions?creator=${collection.creator}`}
                style={{ cursor: 'pointer' }}
              >
                <div className={styles.collectionInfo}>
                  <div className={styles.rank}>{collection.rank || index + 1}</div>
                  <div className={styles.collectionImage}>
                    <img 
                      src={collection.image || '/assets/snipes.png'} 
                      alt={collection.name}
                      onError={(e) => {
                        e.target.src = '/assets/snipes.png';
                      }}
                    />
                    {collection.verified && <div className={styles.verifiedBadge}>VERIFIED</div>}
                  </div>
                  <div className={styles.collectionDetails}>
                    <div className={styles.collectionName}>
                      {collection.name}
                      {collection.isNew && <span className={styles.newBadge}>NEW</span>}
                    </div>
                    {collection.items && (
                      <div style={{ fontSize: '0.85rem', color: '#888', marginTop: '4px' }}>
                        {collection.items} items
                      </div>
                    )}
                  </div>
                </div>

                <div className={styles.floorPrice}>
                  <div className={styles.price}>
                    {collection.floorPrice} {collection.currency || 'SOL'}
                  </div>
                  <div className={`${styles.change} ${collection.change < 0 ? styles.negative : styles.positive}`}>
                    {collection.change > 0 ? '+' : ''}{collection.change}%
                  </div>
                </div>

                <div className={styles.chartContainer}>
                  {renderChart(collection.chart)}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}