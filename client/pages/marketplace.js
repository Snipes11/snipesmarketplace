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

  // Program services state
  const [programService, setProgramService] = useState(null);
  const [transactionService, setTransactionService] = useState(null);

  // Initialize services when wallet connects
  useEffect(() => {
    if (connected && publicKey && connection) {
      try {
        const wallet = { publicKey, signTransaction: null, sendTransaction: null };
        const ps = new ProgramService(connection, wallet);
        const ts = new TransactionService(connection, wallet);
        
        setProgramService(ps);
        setTransactionService(ts);
      } catch (error) {
        console.error('Error initializing program services:', error);
        setProgramService(null);
        setTransactionService(null);
      }
    } else {
      setProgramService(null);
      setTransactionService(null);
    }
  }, [connected, publicKey, connection]);

  // Fetch listings from your deployed program
  const fetchListings = async () => {
    setLoading(true);
    setError(null);
    try {
      if (connected && programService && programService.nftMarketplaceProgram) {
        console.log('📡 Fetching listings from blockchain...');
        const allListings = await programService.getAllListings();
        console.log(`✅ Found ${allListings.length} listings on-chain`);
        
        // Filter active listings only
        let filteredListings = allListings.filter(listing => 
          listing.account && listing.account.isActive
        );

        // Apply search filter
        if (filters.search) {
          const searchLower = filters.search.toLowerCase();
          filteredListings = filteredListings.filter(listing =>
            listing.publicKey.toString().toLowerCase().includes(searchLower) ||
            listing.account.nftMint.toString().toLowerCase().includes(searchLower) ||
            listing.account.seller.toString().toLowerCase().includes(searchLower)
          );
        }

        // Apply price filters
        if (filters.minPrice) {
          const minPriceLamports = parseFloat(filters.minPrice) * 1e9;
          filteredListings = filteredListings.filter(listing => 
            listing.account.price >= minPriceLamports
          );
        }
        if (filters.maxPrice) {
          const maxPriceLamports = parseFloat(filters.maxPrice) * 1e9;
          filteredListings = filteredListings.filter(listing => 
            listing.account.price <= maxPriceLamports
          );
        }

        // Sort listings
        if (filters.sortBy === 'price-low') {
          filteredListings.sort((a, b) => a.account.price - b.account.price);
        } else if (filters.sortBy === 'price-high') {
          filteredListings.sort((a, b) => b.account.price - a.account.price);
        } else if (filters.sortBy === 'newest') {
          filteredListings.reverse(); // Newest first
        }

        console.log(`📊 Filtered to ${filteredListings.length} listings`);

        setListings(filteredListings);
        setPagination(prev => ({
          ...prev,
          total: filteredListings.length,
          pages: Math.ceil(filteredListings.length / prev.limit)
        }));
      } else {
        console.log('⚠️ Program not initialized, showing empty state');
        setListings([]);
        setPagination(prev => ({
          ...prev,
          total: 0,
          pages: 0
        }));
      }
    } catch (error) {
      console.error('Error fetching listings:', error);
      setError('Failed to load marketplace listings from blockchain');
      setListings([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchListings();
  }, [connected, programService, filters, pagination.page]);

  const handleFilterChange = (key, value) => {
    setFilters(prev => ({ ...prev, [key]: value }));
    setPagination(prev => ({ ...prev, page: 1 }));
  };

  const handleBuyNow = async (listing) => {
    if (!connected) {
      alert('Please connect your wallet first');
      return;
    }

    if (!programService || !transactionService) {
      setError('Services not initialized. Please wait...');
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
      
      const priceInSOL = (listing.account.price / 1e9).toFixed(4);
      const confirmPurchase = window.confirm(
        `Are you sure you want to buy this NFT for ${priceInSOL} SOL?\n\nNFT Mint: ${listing.account.nftMint.toString()}\nSeller: ${listing.account.seller.toString().slice(0, 16)}...`
      );
      
      if (!confirmPurchase) {
        setLoading(false);
        return;
      }
      
      const { instructions, signers } = await programService.buyNFT(
        new PublicKey(listing.account.nftMint),
        new PublicKey(listing.account.seller),
        listing.account.price
      );
      
      const result = await transactionService.executeTransaction(instructions, signers);
      
      alert(`✅ Purchase successful!\n\nTransaction: ${result.signature}\n\nView on Solana Explorer`);
      await fetchListings();
      
    } catch (error) {
      console.error('Purchase error:', error);
      setError(`Purchase failed: ${error.message}`);
      alert(`❌ Purchase failed: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  const formatPrice = (listing) => {
    if (listing.account && listing.account.price !== undefined) {
      // Program listing - price is in lamports, convert to SOL
      return `${(listing.account.price / 1e9).toFixed(4)} SOL`;
    }
    return `${listing.price || 0} SOL`; // Fallback
  };

  return (
    <div className={`${styles.shell} ${collapsed ? styles.collapsed : ''}`}>
      <Sidebar collapsed={collapsed} setCollapsed={setCollapsed} />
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
                <div key={listing.publicKey?.toString()} className={styles.nftCard}>
                  <div className={styles.nftImage}>
                    <img 
                      src={listing.image || '/assets/snipes.png'} 
                      alt={`NFT ${listing.account?.nftMint?.toString().slice(0, 8)}`}
                      onError={(e) => {
                        e.target.src = '/assets/snipes.png';
                      }}
                    />
                    {listing.account?.isActive && (
                      <div className={styles.activeBadge}>ACTIVE</div>
                    )}
                  </div>
                  
                  <div className={styles.nftInfo}>
                    <h3 className={styles.nftName}>
                      NFT {listing.account?.nftMint?.toString().slice(0, 12)}...
                    </h3>
                    <p className={styles.nftDescription}>
                      Listed on marketplace
                    </p>
                    
                    <div className={styles.nftMeta}>
                      <span className={styles.seller} title={listing.account?.seller?.toString()}>
                        Seller: {listing.account?.seller?.toString().slice(0, 8)}...
                      </span>
                      <span className={styles.mint} title={listing.account?.nftMint?.toString()}>
                        Mint: {listing.account?.nftMint?.toString().slice(0, 8)}...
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