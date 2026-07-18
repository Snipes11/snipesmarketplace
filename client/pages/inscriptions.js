"use client";
import { useState, useEffect } from "react";
import { useWallet, useConnection } from "@solana/wallet-adapter-react";
import { Transaction } from "@solana/web3.js";
import Sidebar from "../components/Sidebar";
import InscriptionCard from "../components/InscriptionCard";
import { useCart } from "../components/CartContext";
import styles from "../styles/Inscriptions.module.css";

// Content type filters
const CONTENT_TYPES = [
  { value: 'all', label: 'All Types', icon: '' },
  { value: 'text/plain', label: 'Text', icon: '' },
  { value: 'text/html', label: 'HTML', icon: '' },
  { value: 'image/png', label: 'PNG', icon: '' },
  { value: 'image/jpeg', label: 'JPEG', icon: '' },
  { value: 'image/gif', label: 'GIF', icon: '' },
  { value: 'image/svg+xml', label: 'SVG', icon: '' },
  { value: 'application/json', label: 'JSON', icon: '' }
];

const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest First' },
  { value: 'oldest', label: 'Oldest First' },
  { value: 'price-low', label: 'Price: Low to High' },
  { value: 'price-high', label: 'Price: High to Low' }
];

export default function Inscriptions() {
  const { publicKey, signTransaction } = useWallet();
  const { connection } = useConnection();
  const { addToCart } = useCart();
  
  // State
  const [collapsed, setCollapsed] = useState(false);
  const [inscriptions, setInscriptions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [totalPages, setTotalPages] = useState(0);
  const [totalInscriptions, setTotalInscriptions] = useState(0);
  
  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [contentTypeFilter, setContentTypeFilter] = useState("all");
  const [sortBy, setSortBy] = useState("newest");
  const [priceRange, setPriceRange] = useState({ min: "", max: "" });
  const [currentPage, setCurrentPage] = useState(1);
  const [showListedOnly, setShowListedOnly] = useState(true);
  const [creatorFilter, setCreatorFilter] = useState("");
  
  // Modal states
  const [showBuyModal, setShowBuyModal] = useState(false);
  const [showListModal, setShowListModal] = useState(false);
  const [selectedInscription, setSelectedInscription] = useState(null);
  const [buyLoading, setBuyLoading] = useState(false);
  const [listLoading, setListLoading] = useState(false);
  const [listPrice, setListPrice] = useState("");

  // Get creator from URL on mount
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const urlParams = new URLSearchParams(window.location.search);
      const creator = urlParams.get('creator');
      if (creator) {
        setCreatorFilter(creator);
      }
    }
  }, []);

  useEffect(() => {
    fetchInscriptions();
  }, [currentPage, contentTypeFilter, sortBy, priceRange, showListedOnly, creatorFilter]);

  useEffect(() => {
    // Reset to page 1 when filters change
    if (currentPage !== 1) {
      setCurrentPage(1);
    } else {
      fetchInscriptions();
    }
  }, [searchQuery, contentTypeFilter, sortBy, priceRange.min, priceRange.max, showListedOnly]);

  const fetchInscriptions = async () => {
    try {
      setLoading(true);
      setError(null);

      const params = new URLSearchParams({
        page: currentPage.toString(),
        limit: '12',
        sortBy,
        listedOnly: showListedOnly.toString()
      });

      if (contentTypeFilter !== 'all') {
        params.append('contentType', contentTypeFilter);
      }

      if (priceRange.min) {
        params.append('minPrice', priceRange.min);
      }

      if (priceRange.max) {
        params.append('maxPrice', priceRange.max);
      }

      if (searchQuery) {
        params.append('search', searchQuery);
      }
      
      if (creatorFilter) {
        params.append('creator', creatorFilter);
      }

      const response = await fetch(`/api/inscriptions?${params.toString()}`);
      const data = await response.json();

      if (data.success) {
        let filteredInscriptions = data.inscriptions;

        // Client-side search (as backup to server-side)
        if (searchQuery) {
          const query = searchQuery.toLowerCase();
          filteredInscriptions = filteredInscriptions.filter(inscription => 
            inscription.contentHash?.toLowerCase().includes(query) ||
            inscription.creator?.toLowerCase().includes(query) ||
            inscription.contentType?.toLowerCase().includes(query)
          );
        }
        
        // Client-side creator filter (as backup)
        if (creatorFilter) {
          filteredInscriptions = filteredInscriptions.filter(inscription =>
            inscription.creator === creatorFilter
          );
        }

        setInscriptions(filteredInscriptions);
        setTotalPages(data.pagination?.pages || 1);
        setTotalInscriptions(data.pagination?.total || filteredInscriptions.length);
      } else {
        setError(data.error || 'Failed to fetch inscriptions');
        setInscriptions([]);
      }
    } catch (err) {
      console.error('Error fetching inscriptions:', err);
      setError('Failed to load inscriptions');
      setInscriptions([]);
    } finally {
      setLoading(false);
    }
  };

  const handleBuyInscription = async (inscription) => {
    if (!publicKey) {
      alert('Please connect your wallet first');
      return;
    }

    setSelectedInscription(inscription);
    setShowBuyModal(true);
  };

  const confirmPurchase = async () => {
    if (!selectedInscription || !publicKey || !signTransaction) return;

    try {
      setBuyLoading(true);

      // Create purchase transaction
      const response = await fetch('/api/inscriptions/buy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          inscriptionId: selectedInscription.inscriptionId,
          buyerAddress: publicKey.toString()
        })
      });

      const data = await response.json();

      if (!data.success) {
        throw new Error(data.error || 'Failed to create purchase transaction');
      }

      // Deserialize and sign transaction
      const transaction = Transaction.from(
        Buffer.from(data.transaction.serializedTransaction, 'base64')
      );

      const signedTransaction = await signTransaction(transaction);
      
      // Send transaction
      const signature = await connection.sendRawTransaction(signedTransaction.serialize());
      
      // Confirm transaction
      await connection.confirmTransaction(signature, 'confirmed');

      // Confirm purchase on backend
      const confirmResponse = await fetch('/api/inscriptions/buy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          signature,
          inscriptionId: selectedInscription.inscriptionId
        })
      });

      if (confirmResponse.ok) {
        alert('Purchase successful!');
        setShowBuyModal(false);
        fetchInscriptions(); // Refresh list
      } else {
        throw new Error('Purchase confirmation failed');
      }

    } catch (error) {
      console.error('Purchase error:', error);
      alert(`Purchase failed: ${error.message}`);
    } finally {
      setBuyLoading(false);
    }
  };

  const handleListInscription = (inscription, shouldList) => {
    setSelectedInscription(inscription);
    if (shouldList) {
      setShowListModal(true);
    } else {
      // Unlist inscription
      unlistInscription(inscription);
    }
  };

  const listInscription = async () => {
    if (!selectedInscription || !publicKey || !signTransaction || !listPrice) return;

    try {
      setListLoading(true);

      // Import required modules
      const { Transaction, SystemProgram, PublicKey: SolanaPublicKey } = await import('@solana/web3.js');
      const anchor = await import('@coral-xyz/anchor');
      const idl = await import('../idl/nft_marketplace.json');

      const PROGRAM_ID = new SolanaPublicKey('bnKEnMnBa5SYqCJWFVZcfv3MxWf6LkdpRHogvUHh5Ge');
      const inscriptionPubkey = new SolanaPublicKey(selectedInscription.address);
      
      // Price in lamports (SOL to lamports)
      const priceInLamports = Math.floor(parseFloat(listPrice) * 1_000_000_000);

      // Get list_inscription discriminator from IDL
      const listInscriptionIx = idl.default.instructions.find(ix => ix.name === 'list_inscription');
      const discriminator = Buffer.from(listInscriptionIx.discriminator);

      // Encode price (u64 little-endian)
      const priceBuffer = Buffer.alloc(8);
      priceBuffer.writeBigUInt64LE(BigInt(priceInLamports));

      // Combine discriminator + price
      const instructionData = Buffer.concat([discriminator, priceBuffer]);

      // Build instruction
      const keys = [
        { pubkey: inscriptionPubkey, isSigner: false, isWritable: true },
        { pubkey: publicKey, isSigner: true, isWritable: true },
      ];

      const instruction = {
        keys,
        programId: PROGRAM_ID,
        data: instructionData,
      };

      // Create and sign transaction
      const transaction = new Transaction().add(instruction);
      transaction.feePayer = publicKey;
      transaction.recentBlockhash = (await connection.getLatestBlockhash()).blockhash;

      const signedTransaction = await signTransaction(transaction);
      const signature = await connection.sendRawTransaction(signedTransaction.serialize());
      await connection.confirmTransaction(signature, 'confirmed');

      alert('Inscription listed successfully!');
      setShowListModal(false);
      setListPrice("");
      fetchInscriptions(); // Refresh list

    } catch (error) {
      console.error('Listing error:', error);
      alert(`Listing failed: ${error.message}`);
    } finally {
      setListLoading(false);
    }
  };

  const unlistInscription = async (inscription) => {
    if (!publicKey || !signTransaction) {
      alert('Please connect your wallet first');
      return;
    }

    try {
      setListLoading(true);

      // Import required modules
      const { Transaction, PublicKey: SolanaPublicKey } = await import('@solana/web3.js');
      const idl = await import('../idl/nft_marketplace.json');

      const PROGRAM_ID = new SolanaPublicKey('bnKEnMnBa5SYqCJWFVZcfv3MxWf6LkdpRHogvUHh5Ge');
      const inscriptionPubkey = new SolanaPublicKey(inscription.address);

      // Get unlist_inscription discriminator from IDL
      const unlistInscriptionIx = idl.default.instructions.find(ix => ix.name === 'unlist_inscription');
      const discriminator = Buffer.from(unlistInscriptionIx.discriminator);

      // Build instruction (unlist has no additional arguments, just discriminator)
      const keys = [
        { pubkey: inscriptionPubkey, isSigner: false, isWritable: true },
        { pubkey: publicKey, isSigner: true, isWritable: true },
      ];

      const instruction = {
        keys,
        programId: PROGRAM_ID,
        data: discriminator,
      };

      // Create and sign transaction
      const transaction = new Transaction().add(instruction);
      transaction.feePayer = publicKey;
      transaction.recentBlockhash = (await connection.getLatestBlockhash()).blockhash;

      const signedTransaction = await signTransaction(transaction);
      const signature = await connection.sendRawTransaction(signedTransaction.serialize());
      await connection.confirmTransaction(signature, 'confirmed');

      alert('Inscription unlisted successfully!');
      fetchInscriptions(); // Refresh list

    } catch (error) {
      console.error('Unlisting error:', error);
      alert(`Unlisting failed: ${error.message}`);
    } finally {
      setListLoading(false);
    }
  };

  const renderFilters = () => (
    <div className={styles.filtersSection}>
      <div className={styles.filterGroup}>
        <label>Content Type</label>
        <div className={styles.contentTypeFilters}>
          {CONTENT_TYPES.map(type => (
            <button
              key={type.value}
              className={`${styles.filterButton} ${
                contentTypeFilter === type.value ? styles.active : ''
              }`}
              onClick={() => setContentTypeFilter(type.value)}
            >
              <span className={styles.filterIcon}>{type.icon}</span>
              {type.label}
            </button>
          ))}
        </div>
      </div>

      <div className={styles.filterGroup}>
        <label>Sort By</label>
        <select 
          value={sortBy} 
          onChange={(e) => setSortBy(e.target.value)}
          className={styles.sortSelect}
        >
          {SORT_OPTIONS.map(option => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>

      <div className={styles.filterGroup}>
        <label>Price Range (SOL)</label>
        <div className={styles.priceRange}>
          <input
            type="number"
            placeholder="Min"
            value={priceRange.min}
            onChange={(e) => setPriceRange(prev => ({ ...prev, min: e.target.value }))}
            className={styles.priceInput}
            step="0.01"
            min="0"
          />
          <span>to</span>
          <input
            type="number"
            placeholder="Max"
            value={priceRange.max}
            onChange={(e) => setPriceRange(prev => ({ ...prev, max: e.target.value }))}
            className={styles.priceInput}
            step="0.01"
            min="0"
          />
        </div>
      </div>

      <div className={styles.filterGroup}>
        <label className={styles.checkboxLabel}>
          <input
            type="checkbox"
            checked={showListedOnly}
            onChange={(e) => setShowListedOnly(e.target.checked)}
          />
          Listed only
        </label>
      </div>
    </div>
  );

  return (
    <div className={`${styles.shell} ${collapsed ? styles.collapsed : ''}`}>
      <Sidebar collapsed={collapsed} setCollapsed={setCollapsed} />
      
      <main className={styles.main}>
        <div className={styles.content}>
          {/* Header */}
          <div className={styles.header}>
            <div className={styles.headerContent}>
              <h1>Inscriptions</h1>
              <p>Discover and trade Solana inscriptions - unique on-chain data artifacts</p>
            </div>
            <div className={styles.headerStats}>
              <div className={styles.stat}>
                <span className={styles.statValue}>{totalInscriptions}</span>
                <span className={styles.statLabel}>Total Listed</span>
              </div>
              <div className={styles.stat}>
                <span className={styles.statValue}>2.4K</span>
                <span className={styles.statLabel}>24h Volume</span>
              </div>
            </div>
          </div>

          {/* Filters */}
          {renderFilters()}

          {/* Loading State */}
          {loading && (
            <div className={styles.loading}>
              <div className={styles.spinner}></div>
              <span>Loading inscriptions...</span>
            </div>
          )}

          {/* Error State */}
          {error && (
            <div className={styles.error}>
              <span>{error}</span>
              <button onClick={fetchInscriptions}>Retry</button>
            </div>
          )}

          {/* Inscriptions Grid */}
          {!loading && !error && (
            <>
              <div className={styles.inscriptionsGrid}>
                {inscriptions.map((inscription) => (
                  <InscriptionCard
                    key={inscription.inscriptionId}
                    inscription={inscription}
                    onBuy={handleBuyInscription}
                    onList={handleListInscription}
                    showOwnerActions={true}
                  />
                ))}
              </div>

              {/* Empty State */}
              {inscriptions.length === 0 && (
                <div className={styles.empty}>
                  <div className={styles.emptyIcon}></div>
                  <h3>No inscriptions found</h3>
                  <p>Try adjusting your filters or search terms</p>
                </div>
              )}

              {/* Pagination */}
              {totalPages > 1 && (
                <div className={styles.pagination}>
                  <button
                    disabled={currentPage === 1}
                    onClick={() => setCurrentPage(prev => prev - 1)}
                    className={styles.paginationButton}
                  >
                    Previous
                  </button>
                  
                  <span className={styles.paginationInfo}>
                    Page {currentPage} of {totalPages}
                  </span>
                  
                  <button
                    disabled={currentPage === totalPages}
                    onClick={() => setCurrentPage(prev => prev + 1)}
                    className={styles.paginationButton}
                  >
                    Next
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </main>

      {/* Buy Modal */}
      {showBuyModal && selectedInscription && (
        <div className={styles.modal} onClick={() => setShowBuyModal(false)}>
          <div className={styles.modalContent} onClick={e => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h3>Purchase Inscription</h3>
              <button 
                className={styles.closeButton}
                onClick={() => setShowBuyModal(false)}
              >
                ×
              </button>
            </div>
            
            <div className={styles.modalBody}>
              <div className={styles.purchaseDetails}>
                <h4>{selectedInscription.title || `Inscription #${selectedInscription.inscriptionNumber}`}</h4>
                <div className={styles.priceBreakdown}>
                  <div className={styles.priceRow}>
                    <span>Price:</span>
                    <span>{selectedInscription.price} SOL</span>
                  </div>
                  <div className={styles.priceRow}>
                    <span>Marketplace Fee (2.5%):</span>
                    <span>{(selectedInscription.price * 0.025).toFixed(4)} SOL</span>
                  </div>
                  {selectedInscription.royaltyPercentage > 0 && (
                    <div className={styles.priceRow}>
                      <span>Royalty ({selectedInscription.royaltyPercentage}%):</span>
                      <span>{(selectedInscription.price * (selectedInscription.royaltyPercentage / 100)).toFixed(4)} SOL</span>
                    </div>
                  )}
                  <div className={styles.priceRow} style={{ fontWeight: 'bold', borderTop: '1px solid var(--border)' }}>
                    <span>Total:</span>
                    <span>{(selectedInscription.price * (1 + 0.025 + (selectedInscription.royaltyPercentage || 0) / 100)).toFixed(4)} SOL</span>
                  </div>
                </div>
              </div>
            </div>
            
            <div className={styles.modalActions}>
              <button 
                className={styles.cancelButton}
                onClick={() => setShowBuyModal(false)}
                disabled={buyLoading}
              >
                Cancel
              </button>
              <button 
                className={styles.confirmButton}
                onClick={confirmPurchase}
                disabled={buyLoading}
              >
                {buyLoading ? 'Processing...' : 'Confirm Purchase'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* List Modal */}
      {showListModal && selectedInscription && (
        <div className={styles.modal} onClick={() => setShowListModal(false)}>
          <div className={styles.modalContent} onClick={e => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h3>List Inscription</h3>
              <button 
                className={styles.closeButton}
                onClick={() => setShowListModal(false)}
              >
                ×
              </button>
            </div>
            
            <div className={styles.modalBody}>
              <div className={styles.listingForm}>
                <h4>{selectedInscription.title || `Inscription #${selectedInscription.inscriptionNumber}`}</h4>
                <div className={styles.formGroup}>
                  <label>Price (SOL)</label>
                  <input
                    type="number"
                    value={listPrice}
                    onChange={(e) => setListPrice(e.target.value)}
                    placeholder="Enter price in SOL"
                    step="0.01"
                    min="0.01"
                    className={styles.priceInput}
                  />
                </div>
                
                {listPrice && (
                  <div className={styles.feeBreakdown}>
                    <div className={styles.feeRow}>
                      <span>Listing Price:</span>
                      <span>{listPrice} SOL</span>
                    </div>
                    <div className={styles.feeRow}>
                      <span>Marketplace Fee (2.5%):</span>
                      <span>-{(parseFloat(listPrice) * 0.025).toFixed(4)} SOL</span>
                    </div>
                    {selectedInscription.royaltyPercentage > 0 && (
                      <div className={styles.feeRow}>
                        <span>Royalty ({selectedInscription.royaltyPercentage}%):</span>
                        <span>-{(parseFloat(listPrice) * (selectedInscription.royaltyPercentage / 100)).toFixed(4)} SOL</span>
                      </div>
                    )}
                    <div className={styles.feeRow} style={{ fontWeight: 'bold' }}>
                      <span>You'll receive:</span>
                      <span>{(parseFloat(listPrice) * (1 - 0.025 - (selectedInscription.royaltyPercentage || 0) / 100)).toFixed(4)} SOL</span>
                    </div>
                  </div>
                )}
              </div>
            </div>
            
            <div className={styles.modalActions}>
              <button 
                className={styles.cancelButton}
                onClick={() => setShowListModal(false)}
                disabled={listLoading}
              >
                Cancel
              </button>
              <button 
                className={styles.confirmButton}
                onClick={listInscription}
                disabled={listLoading || !listPrice || parseFloat(listPrice) <= 0}
              >
                {listLoading ? 'Listing...' : 'List Inscription'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}