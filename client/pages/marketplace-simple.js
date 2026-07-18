// pages/marketplace-simple.js
import { useState, useEffect } from 'react';
import { useWallet, useConnection } from '@solana/wallet-adapter-react';
import Sidebar from '../components/Sidebar';
import styles from '../styles/Marketplace.module.css';

const CATEGORIES = ['all', 'art', 'music', 'photography', 'gaming', 'sports', 'collectibles'];
const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest First' },
  { value: 'oldest', label: 'Oldest First' },
  { value: 'price-low', label: 'Price: Low to High' },
  { value: 'price-high', label: 'Price: High to Low' },
  { value: 'popular', label: 'Most Popular' }
];

export default function MarketplacePage() {
  const { connected, publicKey } = useWallet();
  const { connection } = useConnection();
  const [collapsed, setCollapsed] = useState(false);
  const [listings, setListings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filters, setFilters] = useState({
    category: 'all',
    minPrice: '',
    maxPrice: '',
    search: '',
    sortBy: 'newest'
  });
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 12,
    total: 0,
    pages: 0
  });

  // Fetch listings (using existing API for now)
  const fetchListings = async () => {
    setLoading(true);
    setError(null);
    try {
      // Use existing API endpoint for now
      const params = new URLSearchParams({
        ...filters,
        page: pagination.page,
        limit: pagination.limit
      });
      
      const response = await fetch(`/api/marketplace/browse?${params}`);
      const data = await response.json();
      
      if (data.success) {
        setListings(data.listings);
        setPagination(prev => ({
          ...prev,
          total: data.total,
          pages: data.pages
        }));
      } else {
        // If API fails, show placeholder data
        setListings([]);
        setError('Marketplace data temporarily unavailable. Program integration in progress.');
      }
    } catch (error) {
      console.error('Error fetching listings:', error);
      // Show program integration message
      setError('Marketplace is being integrated with deployed Solana programs. Please check back soon.');
      setListings([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchListings();
  }, [filters, pagination.page]);

  const handleFilterChange = (key, value) => {
    setFilters(prev => ({ ...prev, [key]: value }));
    setPagination(prev => ({ ...prev, page: 1 }));
  };

  const handleBuyNow = async (listing) => {
    if (!connected) {
      alert('Please connect your wallet first');
      return;
    }

    // Show integration message
    alert('Marketplace is being integrated with deployed Solana programs.\n\nDeployed Programs:\n- NFT Marketplace: 4XjHGsWrcAhj64scByLonsA1kc6SACDxGiYvgrVLk6TJ\n- SNP Arena: DpJnGz6GJXKpX2kPAn92Vd8qAebWbJMseUqALN2GtaMT\n\nProgram integration will be completed soon.');
  };

  const formatPrice = (listing) => {
    return `${listing.price} SOL`;
  };

  return (
    <div className={`${styles.shell} ${collapsed ? styles.collapsed : ''}`}>
      <Sidebar collapsed={collapsed} />
      <div className={styles.main}>
        <div className={styles.content}>
          {/* Header */}
          <div className={styles.header}>
            <div className={styles.headerContent}>
              <h1>NFT Marketplace</h1>
              <p>Discover, buy, and sell unique digital assets with SNIPES integration</p>
            </div>
            <div className={styles.headerStats}>
              <div className={styles.stat}>
                <span className={styles.statValue}>{pagination.total}</span>
                <span className={styles.statLabel}>NFTs Listed</span>
              </div>
            </div>
          </div>

          {/* Program Integration Notice */}
          <div className={styles.integrationNotice}>
            <h3>Program Integration Status</h3>
            <p>Your marketplace is being integrated with deployed Solana programs:</p>
            <ul>
              <li><strong>NFT Marketplace:</strong> 4XjHGsWrcAhj64scByLonsA1kc6SACDxGiYvgrVLk6TJ</li>
              <li><strong>SNP Arena:</strong> DpJnGz6GJXKpX2kPAn92Vd8qAebWbJMseUqALN2GtaMT</li>
              <li><strong>Admin Wallet:</strong> FQR4mZbcqUeZKqHmvj5wsHhCQNeFuKomjh4vtSmJGvdH</li>
            </ul>
            <p>Revenue collection: 1.5% marketplace fees + 20 SNP per arena battle</p>
          </div>

          {error && (
            <div className={styles.errorAlert}>
              <strong>Notice:</strong> {error}
            </div>
          )}

          {/* Filters */}
          <div className={styles.filtersSection}>
            <div className={styles.searchBox}>
              <input
                type="text"
                placeholder="Search NFTs, collections, or creators..."
                value={filters.search}
                onChange={(e) => handleFilterChange('search', e.target.value)}
                className={styles.searchInput}
              />
            </div>
            
            <div className={styles.filters}>
              <select
                value={filters.category}
                onChange={(e) => handleFilterChange('category', e.target.value)}
                className={styles.filterSelect}
              >
                {CATEGORIES.map(cat => (
                  <option key={cat} value={cat}>
                    {cat === 'all' ? 'All Categories' : cat.charAt(0).toUpperCase() + cat.slice(1)}
                  </option>
                ))}
              </select>
              
              <input
                type="number"
                placeholder="Min Price"
                value={filters.minPrice}
                onChange={(e) => handleFilterChange('minPrice', e.target.value)}
                className={styles.priceInput}
              />
              
              <input
                type="number"
                placeholder="Max Price"
                value={filters.maxPrice}
                onChange={(e) => handleFilterChange('maxPrice', e.target.value)}
                className={styles.priceInput}
              />
              
              <select
                value={filters.sortBy}
                onChange={(e) => handleFilterChange('sortBy', e.target.value)}
                className={styles.filterSelect}
              >
                {SORT_OPTIONS.map(option => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* NFT Grid */}
          <div className={styles.nftGrid}>
            {loading ? (
              <div className={styles.loading}>
                <div className={styles.spinner}></div>
                <p>Loading NFTs...</p>
              </div>
            ) : listings.length === 0 ? (
              <div className={styles.empty}>
                <h3>No NFTs Found</h3>
                <p>Marketplace integration with Solana programs is in progress. Check back soon for live program listings.</p>
              </div>
            ) : (
              listings.map(listing => (
                <div key={listing.id} className={styles.nftCard}>
                  <div className={styles.nftImage}>
                    <img 
                      src={listing.image || '/placeholder-nft.png'} 
                      alt={listing.name || 'NFT'}
                      onError={(e) => {
                        e.target.src = '/placeholder-nft.png';
                      }}
                    />
                  </div>
                  
                  <div className={styles.nftInfo}>
                    <h3 className={styles.nftName}>
                      {listing.name || 'NFT'}
                    </h3>
                    <p className={styles.nftDescription}>
                      {listing.description || 'Digital collectible'}
                    </p>
                    
                    <div className={styles.nftMeta}>
                      <span className={styles.collection}>
                        Collection: {listing.collection || 'Unknown'}
                      </span>
                    </div>
                    
                    <div className={styles.nftFooter}>
                      <div className={styles.price}>
                        <span className={styles.priceLabel}>Price</span>
                        <span className={styles.priceValue}>
                          {formatPrice(listing)}
                        </span>
                      </div>
                      
                      <button
                        onClick={() => handleBuyNow(listing)}
                        className={styles.buyButton}
                        disabled={loading}
                      >
                        Buy Now
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Pagination */}
          {pagination.pages > 1 && (
            <div className={styles.pagination}>
              <button
                onClick={() => setPagination(prev => ({ ...prev, page: prev.page - 1 }))}
                disabled={pagination.page === 1}
                className={styles.pageButton}
              >
                Previous
              </button>
              
              <span className={styles.pageInfo}>
                Page {pagination.page} of {pagination.pages}
              </span>
              
              <button
                onClick={() => setPagination(prev => ({ ...prev, page: prev.page + 1 }))}
                disabled={pagination.page === pagination.pages}
                className={styles.pageButton}
              >
                Next
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}