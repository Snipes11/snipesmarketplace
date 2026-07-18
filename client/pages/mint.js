"use client";
import { useState, useEffect } from 'react';
import { useWallet } from '@solana/wallet-adapter-react';
import { PublicKey } from '@solana/web3.js';
import { getAssociatedTokenAddress, getAccount } from '@solana/spl-token';
import Sidebar from '../components/Sidebar';
import { useCart } from '../components/CartContext';
import { mintNftOnSolana } from '../utils/mintNft';
import { listNftOnMarketplace } from '../utils/marketplaceListing';
import programManager, { 
  initializePrograms, 
  getNftMarketplaceProgram, 
  getConnection, 
  validatePrograms 
} from '../utils/programManager';
import { TOKEN_ADDRESSES, SOLANA_CONFIG } from '../utils/programIds';
import styles from '../styles/Mint.module.css';

// SNIPES Token Mint Address from your contract
const SNIPES_TOKEN_MINT = new PublicKey(TOKEN_ADDRESSES.SNIPES_MINT);

// NFT Categories matching your explore page
const CATEGORIES = ["Art", "Music", "Photography", "Gaming", "Sports", "Collectibles"];

export default function MintPage() {
  const { connected, publicKey, sendTransaction, signTransaction } = useWallet();
  const { addToCart } = useCart();
  
  const [collapsed, setCollapsed] = useState(false);
  const [file, setFile] = useState(null);
  const [dragActive, setDragActive] = useState(false);
  const [traits, setTraits] = useState([]);
  const [newTrait, setNewTrait] = useState({ key: '', value: '' });
  const [minting, setMinting] = useState(false);
  const [message, setMessage] = useState('');
  const [snipesBalance, setSnipesBalance] = useState(0);
  const [useSnipes, setUseSnipes] = useState(false);
  const [programsStatus, setProgramsStatus] = useState({ initialized: false, programs: {} });
  const [listOnMarketplace, setListOnMarketplace] = useState(true);
  const [connection, setConnection] = useState(null);
  
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    price: '',
    supply: '1',
    externalUrl: '',
    category: 'Art',
    collection: '',
    royalty: '5'
  });

  // Initialize programs when wallet connects
  useEffect(() => {
    if (connected && publicKey && signTransaction) {
      const initializeMarketplace = async () => {
        try {
          console.log('🔄 Initializing NFT Marketplace for mint page...');
          
          const wallet = { publicKey, signTransaction };
          const initResult = await initializePrograms(wallet);
          
          console.log('Mint page initialization result:', initResult);
          setProgramsStatus(initResult);
          
          if (initResult.success) {
            const conn = getConnection();
            setConnection(conn);
            
            // Validate program deployment
            const validation = await validatePrograms();
            console.log('Mint page validation results:', validation);
            
            setMessage('✅ Connected to deployed NFT Marketplace!');
          } else {
            setMessage('⚠️ Operating in simulation mode');
          }
          
        } catch (error) {
          console.error('❌ Error initializing marketplace on mint page:', error);
          setMessage('❌ Failed to connect to marketplace programs');
        }
      };
      
      initializeMarketplace();
    } else {
      setProgramsStatus({ initialized: false, programs: {} });
      setConnection(null);
    }
  }, [connected, publicKey, signTransaction]);

  // Fetch SNIPES balance
  useEffect(() => {
    const fetchSnipesBalance = async () => {
      if (!publicKey || !connection) return setSnipesBalance(0);
      try {
        const ata = await getAssociatedTokenAddress(SNIPES_TOKEN_MINT, publicKey);
        const account = await getAccount(connection, ata);
        setSnipesBalance(Number(account.amount) / Math.pow(10, 9)); // Convert to tokens
      } catch (e) {
        setSnipesBalance(0);
      }
    };
    fetchSnipesBalance();
  }, [publicKey, connection]);

  const handleDrag = (e) => {
    e.preventDefault();
    setDragActive(e.type === 'dragenter' || e.type === 'dragover');
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragActive(false);
    if (e.dataTransfer.files?.[0]) setFile(e.dataTransfer.files[0]);
  };

  const handleBrowse = (e) => {
    if (e.target.files?.[0]) setFile(e.target.files[0]);
  };

  const handleChange = (e) => {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const addTrait = () => {
    if (newTrait.key && newTrait.value) {
      setTraits([...traits, { ...newTrait }]);
      setNewTrait({ key: '', value: '' });
    }
  };

  const removeTrait = (index) => {
    setTraits(traits.filter((_, i) => i !== index));
  };

  const calculatePrice = () => {
    let basePrice = parseFloat(formData.price || 0);
    if (useSnipes && snipesBalance >= basePrice) {
      return basePrice * 0.95; // 5% discount with SNIPES tokens
    }
    return basePrice;
  };

  const handleMint = async () => {
    if (!connected || !publicKey) {
      setMessage('Please connect your wallet first.');
      return;
    }

    if (!file) {
      setMessage('Please upload an image file.');
      return;
    }

    if (!formData.name || !formData.description || !formData.price) {
      setMessage('Please fill in all required fields.');
      return;
    }

    if (!connection) {
      setMessage('Connection not initialized. Please wait...');
      return;
    }

    setMinting(true);
    setMessage('🚀 Starting NFT creation process...');

    try {
      // Prepare mint data
      const mintData = {
        name: formData.name,
        description: formData.description,
        externalUrl: formData.externalUrl || '',
        collection: formData.collection || 'Custom Collection',
        price: formData.price
      };

      setMessage('📁 Uploading to IPFS and creating NFT...');

      // Mint NFT using the deployed marketplace
      const mintAddress = await mintNftOnSolana(
        connection,
        publicKey,
        sendTransaction,
        file,
        mintData,
        traits
      );

      console.log('✅ NFT minted successfully:', mintAddress);
      setMessage(`🎨 NFT Created! Mint: ${mintAddress}`);

      let marketplaceResult = null;

      // List on marketplace if enabled and program is available
      if (listOnMarketplace && programsStatus.programs?.nftMarketplace) {
        try {
          setMessage('🏪 Listing on deployed marketplace...');
          
          marketplaceResult = await listNftOnMarketplace(
            mintAddress,
            parseFloat(formData.price),
            { publicKey, signTransaction }
          );

          if (marketplaceResult.success) {
            console.log('✅ NFT listed on marketplace:', marketplaceResult.signature);
            setMessage(`🎉 SUCCESS! NFT Created & Listed!\n🎨 Mint: ${mintAddress}\n🏪 Listed for ${formData.price} SOL\n🔗 TX: ${marketplaceResult.signature}`);
          } else {
            console.warn('⚠️ Failed to list on marketplace:', marketplaceResult.error);
            setMessage(`✅ NFT Created Successfully!\n🎨 Mint: ${mintAddress}\n⚠️ Marketplace listing failed: ${marketplaceResult.error}`);
          }
        } catch (listingError) {
          console.error('❌ Marketplace listing error:', listingError);
          setMessage(`✅ NFT Created Successfully!\n🎨 Mint: ${mintAddress}\n❌ Marketplace error: ${listingError.message}`);
        }
      } else if (listOnMarketplace && !programsStatus.programs?.nftMarketplace) {
        // Try to save to backend marketplace as fallback
        try {
          setMessage('🏪 Listing on backend marketplace...');
          
          const listingData = {
            mintAddress,
            name: formData.name,
            description: formData.description,
            price: parseFloat(formData.price),
            seller: publicKey.toBase58(),
            image: `/uploads/${mintAddress}.jpg`, // Will be updated when we have the actual image
            category: formData.category || 'Art',
            collection: formData.collection || 'Custom Collection',
            attributes: traits || [],
            status: 'active',
            createdAt: new Date().toISOString()
          };
          
          const backendResponse = await fetch('/api/marketplace/list', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(listingData)
          });
          
          if (backendResponse.ok) {
            const result = await backendResponse.json();
            setMessage(`🎉 SUCCESS! NFT Created & Listed!\n🎨 Mint: ${mintAddress}\n🏪 Listed for ${formData.price} SOL\n💾 Listing ID: ${result.listing.id}\n🌐 Available on marketplace`);
          } else {
            setMessage(`✅ NFT Created Successfully!\n🎨 Mint: ${mintAddress}\n⚠️ Backend listing failed - NFT created only`);
          }
        } catch (backendError) {
          console.warn('Backend marketplace listing failed:', backendError);
          setMessage(`✅ NFT Created Successfully!\n🎨 Mint: ${mintAddress}\n⚠️ Marketplace not connected - NFT created only`);
        }
      } else {
        setMessage(`✅ NFT Created Successfully!\n🎨 Mint: ${mintAddress}`);
      }

      // Save to backend database
      try {
        await fetch('/api/nfts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: formData.name,
            description: formData.description,
            image: file.name,
            price: parseFloat(formData.price),
            mintAddress,
            owner: publicKey.toBase58(),
            category: formData.category,
            collection: formData.collection,
            attributes: traits,
            listedOnMarketplace: marketplaceResult?.success || false
          })
        });
      } catch (saveError) {
        console.warn('Failed to save to backend:', saveError);
      }
      
      // Reset form after successful mint
      setFile(null);
      setFormData({
        name: '',
        description: '',
        price: '',
        supply: '1',
        externalUrl: '',
        category: 'Art',
        collection: '',
        royalty: '5'
      });
      setTraits([]);
      
    } catch (err) {
      console.error('Minting error:', err);
      setMessage(`❌ ERROR: ${err.message || 'Mint failed. Please try again.'}`);
    } finally {
      setMinting(false);
    }
  };

  return (
    <div className={`${styles.shell} ${collapsed ? styles.collapsed : ''}`}>
      <Sidebar collapsed={collapsed} setCollapsed={setCollapsed} />
      <main className={styles.main}>
        <div className={styles.content}>
          {/* Header */}
          <div className={styles.header}>
            <div className={styles.headerContent}>
              <h1>Mint Your NFT</h1>
              <p>Create and mint unique digital assets on Solana</p>
            </div>
            <div className={styles.headerStats}>
              <div className={styles.stat}>
                <span className={styles.statValue}>{snipesBalance.toFixed(2)}</span>
                <span className={styles.statLabel}>SNIPES Balance</span>
              </div>
              <div className={styles.stat}>
                <span className={styles.statValue}>{useSnipes ? '5%' : '0%'}</span>
                <span className={styles.statLabel}>Discount</span>
              </div>
            </div>
          </div>

          {/* Main Minting Form */}
          <div className={styles.mintContainer}>
            <div className={styles.leftSection}>
              {/* File Upload */}
              <div className={styles.uploadSection}>
                <h3>Upload Artwork</h3>
                <div
                  className={`${styles.dropZone} ${dragActive ? styles.dragActive : ''}`}
                  onDragEnter={handleDrag}
                  onDragOver={handleDrag}
                  onDragLeave={handleDrag}
                  onDrop={handleDrop}
                >
                  {file ? (
                    <div className={styles.preview}>
                      <img src={URL.createObjectURL(file)} alt="Preview" />
                      <button 
                        className={styles.removeBtn}
                        onClick={() => setFile(null)}
                      >
                        ✕
                      </button>
                    </div>
                  ) : (
                    <div className={styles.dropContent}>
                      <div className={styles.uploadIcon}>UPLOAD</div>
                      <p>Drag & drop your file here</p>
                      <p className={styles.uploadSubtext}>PNG, JPG, GIF up to 10MB</p>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleBrowse}
                        className={styles.fileInput}
                        id="file-upload"
                      />
                      <label htmlFor="file-upload" className={styles.browseBtn}>
                        Browse Files
                      </label>
                    </div>
                  )}
                </div>
              </div>

              {/* Traits Section */}
              <div className={styles.traitsSection}>
                <h3>Properties</h3>
                <div className={styles.addTrait}>
                  <input
                    type="text"
                    placeholder="Property name"
                    value={newTrait.key}
                    onChange={(e) => setNewTrait({...newTrait, key: e.target.value})}
                    className={styles.input}
                  />
                  <input
                    type="text"
                    placeholder="Value"
                    value={newTrait.value}
                    onChange={(e) => setNewTrait({...newTrait, value: e.target.value})}
                    className={styles.input}
                  />
                  <button onClick={addTrait} className={styles.addBtn}>Add</button>
                </div>
                
                <div className={styles.traitsList}>
                  {traits.map((trait, index) => (
                    <div key={index} className={styles.trait}>
                      <span>{trait.key}: {trait.value}</span>
                      <button 
                        onClick={() => removeTrait(index)}
                        className={styles.removeTraitBtn}
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className={styles.rightSection}>
              {/* NFT Details Form */}
              <div className={styles.formSection}>
                <h3>NFT Details</h3>
                
                <div className={styles.formGroup}>
                  <label>Name *</label>
                  <input
                    type="text"
                    name="name"
                    value={formData.name}
                    onChange={handleChange}
                    placeholder="Enter NFT name"
                    className={styles.input}
                    required
                  />
                </div>

                <div className={styles.formGroup}>
                  <label>Description *</label>
                  <textarea
                    name="description"
                    value={formData.description}
                    onChange={handleChange}
                    placeholder="Describe your NFT"
                    className={styles.textarea}
                    rows="4"
                    required
                  />
                </div>

                <div className={styles.formRow}>
                  <div className={styles.formGroup}>
                    <label>Price (SOL) *</label>
                    <input
                      type="number"
                      name="price"
                      value={formData.price}
                      onChange={handleChange}
                      placeholder="0.0"
                      step="0.01"
                      className={styles.input}
                      required
                    />
                  </div>
                  
                  <div className={styles.formGroup}>
                    <label>Supply</label>
                    <input
                      type="number"
                      name="supply"
                      value={formData.supply}
                      onChange={handleChange}
                      min="1"
                      className={styles.input}
                    />
                  </div>
                </div>

                <div className={styles.formGroup}>
                  <label>Category</label>
                  <select
                    name="category"
                    value={formData.category}
                    onChange={handleChange}
                    className={styles.select}
                  >
                    {CATEGORIES.map(category => (
                      <option key={category} value={category}>{category}</option>
                    ))}
                  </select>
                </div>

                <div className={styles.formGroup}>
                  <label>Collection</label>
                  <input
                    type="text"
                    name="collection"
                    value={formData.collection}
                    onChange={handleChange}
                    placeholder="Collection name (optional)"
                    className={styles.input}
                  />
                </div>

                <div className={styles.formGroup}>
                  <label>Royalty (%)</label>
                  <input
                    type="number"
                    name="royalty"
                    value={formData.royalty}
                    onChange={handleChange}
                    min="0"
                    max="10"
                    step="0.1"
                    className={styles.input}
                  />
                </div>

                {/* Marketplace Listing Option */}
                <div className={styles.marketplaceOption}>
                  <label className={styles.checkboxLabel}>
                    <input
                      type="checkbox"
                      checked={listOnMarketplace}
                      onChange={(e) => setListOnMarketplace(e.target.checked)}
                      className={styles.checkbox}
                    />
                    <span className={styles.checkboxText}>
                      List on Marketplace
                    </span>
                  </label>
                  <div className={styles.marketplaceNote}>
                    {listOnMarketplace ? 
                      'NFT will be immediately available for purchase' :
                      'NFT will only be minted (not listed for sale)'
                    }
                  </div>
                </div>

                <div className={styles.formGroup}>
                  <label>External URL</label>
                  <input
                    type="url"
                    name="externalUrl"
                    value={formData.externalUrl}
                    onChange={handleChange}
                    placeholder="https://..."
                    className={styles.input}
                  />
                </div>

                {/* SNIPES Token Section */}
                {snipesBalance > 0 && (
                  <div className={styles.snipesSection}>
                    <div className={styles.snipesHeader}>
                      <h4>SNIPES Premium Benefits</h4>
                      <label className={styles.checkbox}>
                        <input
                          type="checkbox"
                          checked={useSnipes}
                          onChange={(e) => setUseSnipes(e.target.checked)}
                        />
                        Apply 5% SNIPES Discount
                      </label>
                    </div>
                    <div className={styles.priceBreakdown}>
                      <div className={styles.priceRow}>
                        <span>Base Minting Price</span>
                        <span>{formData.price || '0.000'} SOL</span>
                      </div>
                      {useSnipes && (
                        <div className={styles.priceRow}>
                          <span>SNIPES Token Savings (-5%)</span>
                          <span style={{ color: '#22c55e' }}>-{(parseFloat(formData.price || 0) * 0.05).toFixed(3)} SOL</span>
                        </div>
                      )}
                      <div className={styles.priceRow}>
                        <span>Total Amount Due</span>
                        <span>{calculatePrice().toFixed(3)} SOL</span>
                      </div>
                    </div>
                    {useSnipes && (
                      <div style={{ 
                        marginTop: '1rem', 
                        padding: '0.75rem', 
                        background: 'rgba(34, 197, 94, 0.1)', 
                        borderRadius: '8px', 
                        border: '1px solid rgba(34, 197, 94, 0.2)',
                        fontSize: '0.875rem',
                        color: '#22c55e',
                        textAlign: 'center',
                        fontWeight: '500'
                      }}>
                        You're saving {(parseFloat(formData.price || 0) * 0.05).toFixed(3)} SOL with SNIPES tokens!
                      </div>
                    )}
                  </div>
                )}

                {/* Mint Button */}
                <button
                  onClick={handleMint}
                  disabled={minting || !connected}
                  className={styles.mintButton}
                >
                  {minting ? 'Minting...' : 'Mint NFT'}
                </button>

                {message && (
                  <div className={`${styles.message} ${message.includes('SUCCESS') ? styles.success : styles.error}`}>
                    {message}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}