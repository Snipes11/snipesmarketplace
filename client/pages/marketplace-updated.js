// pages/marketplace.js
import { useState, useEffect } from 'react';
import { useWallet, useConnection } from '@solana/wallet-adapter-react';
import { PublicKey } from '@solana/web3.js';
import Sidebar from '../components/Sidebar';
import styles from '../styles/Marketplace.module.css';
import ProgramService from '../utils/program-service';
import TransactionService from '../utils/transaction-service';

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

  // Program services
  const programService = new ProgramService(connection, { publicKey, signTransaction: null });
  const transactionService = new TransactionService(connection, { publicKey, sendTransaction: null });

  // Fetch listings from your deployed program
  const fetchListings = async () => {
    setLoading(true);
    setError(null);
    try {
      if (connected && programService.nftMarketplaceProgram) {
        const allListings = await programService.getAllListings();
        
        // Filter listings based on current filters
        let filteredListings = allListings.filter(listing => {
          // Basic filters - you can expand this based on your needs
          if (filters.search && !listing.publicKey.toString().toLowerCase().includes(filters.search.toLowerCase())) {
            return false;
          }
          return true;
        });

        // Sort listings
        if (filters.sortBy === 'price-low') {
          filteredListings.sort((a, b) => a.account.price - b.account.price);
        } else if (filters.sortBy === 'price-high') {
          filteredListings.sort((a, b) => b.account.price - a.account.price);
        }

        setListings(filteredListings);
        setPagination(prev => ({
          ...prev,
          total: filteredListings.length,
          pages: Math.ceil(filteredListings.length / prev.limit)
        }));
      } else {
        // Fallback to existing API if not connected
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
        }
      }
    } catch (error) {
      console.error('Error fetching listings:', error);
      setError('Failed to load marketplace listings');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchListings();
  }, [connected, filters, pagination.page]);

  const handleFilterChange = (key, value) => {
    setFilters(prev => ({ ...prev, [key]: value }));
    setPagination(prev => ({ ...prev, page: 1 }));
  };

  const handleBuyNow = async (listing) => {
    if (!connected) {
      alert('Please connect your wallet first');
      return;
    }

    if (!listing.account) {
      // Fallback for non-program listings
      const confirmPurchase = window.confirm(
        `Are you sure you want to buy "${listing.name}" for ${listing.price} SOL?`
      );
      
      if (!confirmPurchase) return;
      
      // Handle legacy purchase logic here
      return;
    }
    
    try {
      setLoading(true);
      setError(null);
      
      const confirmPurchase = window.confirm(
        `Are you sure you want to buy this NFT for ${(listing.account.price / 1000000).toFixed(6)} SNIPES?`
      );
      
      if (!confirmPurchase) return;
      
      const { instructions, signers } = await programService.buyNFT(
        new PublicKey(listing.account.nftMint),
        new PublicKey(listing.account.seller),
        listing.account.price
      );
      
      const result = await transactionService.executeTransaction(instructions, signers);
      
      alert(`Purchase successful! Transaction: ${result.signature}`);
      await fetchListings();
      
    } catch (error) {
      console.error('Purchase error:', error);
      setError(`Purchase failed: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  const formatPrice = (listing) => {
    if (listing.account) {
      // Program listing - SNIPES tokens
      return `${(listing.account.price / 1000000).toFixed(6)} SNIPES`;
    }
    return `${listing.price} SOL`; // Legacy listing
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

          {error && (
            <div className={styles.errorAlert}>
              <strong>Error:</strong> {error}
              <button onClick={() => setError(null)} className={styles.closeAlert}>×</button>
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
                <p>Try adjusting your filters or check back later for new listings.</p>
              </div>
            ) : (
              listings.map(listing => (
                <div key={listing.id || listing.publicKey?.toString()} className={styles.nftCard}>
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
                      {listing.name || `NFT ${listing.publicKey?.toString().slice(0, 8)}...`}
                    </h3>
                    <p className={styles.nftDescription}>
                      {listing.description || 'On-chain NFT listing'}
                    </p>
                    
                    <div className={styles.nftMeta}>
                      <span className={styles.collection}>
                        Collection: {listing.collection || 'Unknown'}
                      </span>
                      {listing.account && (
                        <span className={styles.seller}>
                          Seller: {listing.account.seller.toString().slice(0, 8)}...
                        </span>
                      )}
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
                        disabled={loading || (listing.account?.seller?.toString() === publicKey?.toString())}
                      >
                        {loading ? 'Processing...' : 
                         (listing.account?.seller?.toString() === publicKey?.toString() ? 'Your NFT' : 'Buy Now')}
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