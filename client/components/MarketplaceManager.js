// components/MarketplaceManager.js
import { useState, useEffect } from 'react';
import { useConnection, useWallet } from '@solana/wallet-adapter-react';
import { PublicKey } from '@solana/web3.js';
import ProgramService, { DECIMALS } from '../utils/program-service';
import TransactionService from '../utils/transaction-service';

export default function MarketplaceManager() {
  const { connection } = useConnection();
  const wallet = useWallet();
  
  const [listings, setListings] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  
  const [listingForm, setListingForm] = useState({
    nftMint: '',
    price: ''
  });

  const programService = new ProgramService(connection, wallet);
  const transactionService = new TransactionService(connection, wallet);

  useEffect(() => {
    loadListings();
  }, [wallet.connected]);

  const loadListings = async () => {
    try {
      setLoading(true);
      if (wallet.connected) {
        const allListings = await programService.getAllListings();
        setListings(allListings);
      }
    } catch (err) {
      console.error('Error loading listings:', err);
      setError('Failed to load marketplace listings');
    } finally {
      setLoading(false);
    }
  };

  const handleListNFT = async (e) => {
    e.preventDefault();
    if (!wallet.connected) {
      setError('Please connect your wallet');
      return;
    }

    try {
      setLoading(true);
      setError(null);
      
      const nftMint = new PublicKey(listingForm.nftMint);
      const priceInTokens = parseFloat(listingForm.price) * DECIMALS;
      
      const { instructions, signers } = await programService.listNFT(
        nftMint,
        priceInTokens
      );
      
      const result = await transactionService.executeTransaction(instructions, signers);
      
      setSuccess(`NFT listed successfully! Transaction: ${result.signature}`);
      setListingForm({ nftMint: '', price: '' });
      await loadListings();
      
    } catch (err) {
      console.error('Error listing NFT:', err);
      setError(`Failed to list NFT: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleBuyNFT = async (listing) => {
    if (!wallet.connected) {
      setError('Please connect your wallet');
      return;
    }

    try {
      setLoading(true);
      setError(null);
      
      const { instructions, signers } = await programService.buyNFT(
        new PublicKey(listing.account.nftMint),
        new PublicKey(listing.account.seller),
        listing.account.price
      );
      
      const result = await transactionService.executeTransaction(instructions, signers);
      
      setSuccess(`NFT purchased successfully! Transaction: ${result.signature}`);
      await loadListings();
      
    } catch (err) {
      console.error('Error buying NFT:', err);
      setError(`Failed to purchase NFT: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const formatPrice = (price) => {
    return (price / DECIMALS).toFixed(2);
  };

  return (
    <div className="marketplace-manager">
      <div className="marketplace-header">
        <h1>NFT Marketplace</h1>
        <p>Trade NFTs with SNIPES token integration and automatic fee distribution</p>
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

      <div className="marketplace-content">
        {/* List NFT Section */}
        <div className="section">
          <div className="section-header">
            <h2>List Your NFT</h2>
            <p>List your NFT for sale on the marketplace</p>
          </div>
          
          <form onSubmit={handleListNFT} className="listing-form">
            <div className="form-group">
              <label htmlFor="nftMint">NFT Mint Address</label>
              <input
                type="text"
                id="nftMint"
                value={listingForm.nftMint}
                onChange={(e) => setListingForm({ ...listingForm, nftMint: e.target.value })}
                placeholder="Enter NFT mint address"
                required
                disabled={loading}
              />
            </div>
            
            <div className="form-group">
              <label htmlFor="price">Price (SNIPES)</label>
              <input
                type="number"
                id="price"
                value={listingForm.price}
                onChange={(e) => setListingForm({ ...listingForm, price: e.target.value })}
                placeholder="Enter price in SNIPES tokens"
                step="0.000001"
                min="0"
                required
                disabled={loading}
              />
            </div>
            
            <button type="submit" className="btn btn-primary" disabled={loading || !wallet.connected}>
              {loading ? 'Processing...' : 'List NFT'}
            </button>
          </form>
        </div>

        {/* Marketplace Listings */}
        <div className="section">
          <div className="section-header">
            <h2>Active Listings</h2>
            <p>Browse and purchase NFTs from other users</p>
            <button onClick={loadListings} className="btn btn-secondary" disabled={loading}>
              {loading ? 'Loading...' : 'Refresh'}
            </button>
          </div>
          
          {loading && listings.length === 0 ? (
            <div className="loading-state">
              <div className="spinner"></div>
              <p>Loading marketplace listings...</p>
            </div>
          ) : listings.length === 0 ? (
            <div className="empty-state">
              <div className="empty-icon">🏪</div>
              <h3>No Active Listings</h3>
              <p>Be the first to list an NFT on the marketplace!</p>
            </div>
          ) : (
            <div className="listings-grid">
              {listings.map((listing, index) => (
                <div key={listing.publicKey.toString()} className="listing-card">
                  <div className="listing-header">
                    <h3>NFT Listing #{index + 1}</h3>
                    <div className="listing-status">Active</div>
                  </div>
                  
                  <div className="listing-details">
                    <div className="detail-row">
                      <span className="detail-label">NFT Mint:</span>
                      <span className="detail-value">
                        {listing.account.nftMint.toString().slice(0, 8)}...
                      </span>
                    </div>
                    
                    <div className="detail-row">
                      <span className="detail-label">Seller:</span>
                      <span className="detail-value">
                        {listing.account.seller.toString().slice(0, 8)}...
                      </span>
                    </div>
                    
                    <div className="detail-row">
                      <span className="detail-label">Price:</span>
                      <span className="detail-value price">
                        {formatPrice(listing.account.price)} SNIPES
                      </span>
                    </div>
                  </div>
                  
                  <div className="listing-actions">
                    {wallet.publicKey?.toString() === listing.account.seller.toString() ? (
                      <div className="owned-indicator">Your Listing</div>
                    ) : (
                      <button 
                        onClick={() => handleBuyNFT(listing)}
                        className="btn btn-primary"
                        disabled={loading || !wallet.connected}
                      >
                        {loading ? 'Processing...' : 'Buy NFT'}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <style jsx>{`
        .marketplace-manager {
          max-width: 1200px;
          margin: 0 auto;
          padding: 2rem;
          font-family: 'Inter', sans-serif;
        }

        .marketplace-header {
          text-align: center;
          margin-bottom: 3rem;
        }

        .marketplace-header h1 {
          font-size: 2.5rem;
          font-weight: 700;
          color: #1a1a1a;
          margin: 0 0 0.5rem 0;
        }

        .marketplace-header p {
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

        .marketplace-content {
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

        .listing-form {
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

        .listings-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
          gap: 1.5rem;
        }

        .listing-card {
          border: 1px solid #e5e7eb;
          border-radius: 0.75rem;
          padding: 1.5rem;
          background: #ffffff;
          transition: box-shadow 0.2s;
        }

        .listing-card:hover {
          box-shadow: 0 10px 25px -3px rgba(0, 0, 0, 0.1);
        }

        .listing-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 1rem;
        }

        .listing-header h3 {
          font-size: 1.125rem;
          font-weight: 600;
          color: #1a1a1a;
          margin: 0;
        }

        .listing-status {
          padding: 0.25rem 0.75rem;
          background-color: #10b981;
          color: white;
          border-radius: 1rem;
          font-size: 0.75rem;
          font-weight: 500;
        }

        .listing-details {
          display: grid;
          gap: 0.75rem;
          margin-bottom: 1.5rem;
        }

        .detail-row {
          display: flex;
          justify-content: space-between;
          align-items: center;
        }

        .detail-label {
          font-weight: 500;
          color: #6b7280;
        }

        .detail-value {
          color: #1a1a1a;
          font-family: 'JetBrains Mono', monospace;
        }

        .detail-value.price {
          font-weight: 600;
          color: #059669;
          font-size: 1.125rem;
        }

        .listing-actions {
          display: flex;
          gap: 0.75rem;
        }

        .owned-indicator {
          padding: 0.5rem 1rem;
          background-color: #f3f4f6;
          color: #6b7280;
          border-radius: 0.5rem;
          font-weight: 500;
          text-align: center;
          flex: 1;
        }

        @keyframes spin {
          to { transform: rotate(360deg); }
        }

        @media (max-width: 768px) {
          .marketplace-manager {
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
          
          .listings-grid {
            grid-template-columns: 1fr;
          }
        }
      `}</style>
    </div>
  );
}