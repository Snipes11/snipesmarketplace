// pages/profile.js
import { useEffect, useState, useRef } from 'react';
import dynamic from 'next/dynamic';
import { useWallet } from '@solana/wallet-adapter-react';
import axios from 'axios';
import { FaPen, FaCamera, FaCloudUploadAlt, FaUpload, FaGlobe } from 'react-icons/fa';
import styles from '../styles/profile.module.css';

// Dynamically import WalletMultiButton to prevent hydration mismatch
const WalletMultiButton = dynamic(
  () => import('@solana/wallet-adapter-react-ui').then((mod) => mod.WalletMultiButton),
  { 
    ssr: false,
    loading: () => <button className="wallet-adapter-button">Loading wallet...</button>
  }
);

export default function ProfilePage() {
  const { publicKey, connected } = useWallet();
  const pubkey = publicKey?.toBase58?.();
  
  // State management
  const [profile, setProfile] = useState(null);
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({ username: '', bio: '', url: '', email: '' });
  const [avatarPreview, setAvatarPreview] = useState(null);
  const [coverPreview, setCoverPreview] = useState(null);
  const [nfts, setNfts] = useState([]);
  const [nftsLoading, setNftsLoading] = useState(false);
  const [nftsError, setNftsError] = useState(null);
  const [pagination, setPagination] = useState(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [selectedNft, setSelectedNft] = useState(null);
  const [marketplaceListings, setMarketplaceListings] = useState([]);
  const [listingsLoading, setListingsLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('owned'); // 'owned' or 'listed'
  const avatarInputRef = useRef();
  const coverInputRef = useRef();

  // Google API credentials
  const apiKey = process.env.NEXT_PUBLIC_GOOGLE_API_KEY;
  const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

  // Google Picker script loaded flag
  const [, setPickerReady] = useState(false);

  useEffect(() => {
    // lazy load Google APIs for Picker (client + picker)
    if (!apiKey || !clientId) {
      console.warn('Google API credentials not configured');
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://apis.google.com/js/api.js';
    script.onload = () => {
      // gapi loaded; load auth and picker modules
      window.gapi.load('client:auth2', async () => {
        try {
          await window.gapi.client.init({ apiKey });
          setPickerReady(true);
        } catch (e) {
          console.error('gapi init failed', e);
        }
      });
      window.gapi.load('picker', () => { 
        /* picker lib loaded */ 
        setPickerReady(true); 
      });
    };
    document.body.appendChild(script);
    return () => { 
      script.remove(); 
    };
  }, [apiKey, clientId]);

  useEffect(() => {
    async function fetchProfile() {
      if (!pubkey) return;
      setLoading(true);
      try {
        const resp = await axios.get('/api/profile', { params: { walletAddress: pubkey } });
        if (resp.data?.profile) {
          setProfile(resp.data.profile);
          setForm({
            username: resp.data.profile.username || '',
            bio: resp.data.profile.bio || '',
            url: resp.data.profile.url || '',
            email: resp.data.profile.email || ''
          });
          setAvatarPreview(resp.data.profile.avatarPath || null);
          setCoverPreview(resp.data.profile.coverPath || null);
        } else {
          setProfile(null);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }
    fetchProfile();
  }, [pubkey]);

  // Fetch NFTs using backend API (avoids CORS, better performance)
  async function fetchOwnedNfts(page = 1, append = false) {
    if (!pubkey) return;
    
    if (!append) {
      setNfts([]);
      setNftsError(null);
      setNftsLoading(true);
    } else {
      setLoadingMore(true);
    }

    try {
      const response = await axios.get(`/api/nfts?wallet=${pubkey}&page=${page}&limit=20`);
      const data = response.data;

      if (data.success) {
        if (append) {
          setNfts(prev => [...prev, ...data.nfts]);
        } else {
          setNfts(data.nfts);
        }
        setPagination(data.pagination);
      } else {
        throw new Error(data.error || 'Failed to fetch NFTs');
      }
    } catch (err) {
      console.error('Failed to fetch NFTs', err);
      setNftsError(err.message || String(err));
    } finally {
      setNftsLoading(false);
      setLoadingMore(false);
    }
  }

  // Load more NFTs (pagination)
  async function loadMoreNfts() {
    if (!pagination?.hasNext || loadingMore) return;
    await fetchOwnedNfts(pagination.page + 1, true);
  }

  // Fetch marketplace listings for this user
  async function fetchMarketplaceListings() {
    if (!pubkey) return;
    
    setListingsLoading(true);
    try {
      const response = await axios.get(`/api/marketplace/profile?address=${pubkey}&type=created`);
      if (response.data.success) {
        // The API returns { profile: { created: [...] } }
        setMarketplaceListings(response.data.profile.created || []);
      }
    } catch (err) {
      console.error('Failed to fetch marketplace listings:', err);
      // Set empty array on error to prevent loading state from hanging
      setMarketplaceListings([]);
    } finally {
      setListingsLoading(false);
    }
  }

  useEffect(() => {
    if (connected && pubkey) {
      fetchOwnedNfts();
      fetchMarketplaceListings();
    }
  }, [connected, pubkey]);

  function handleFilePreview(e, setter) {
    const file = e.target.files?.[0];
    if (!file) return;
    setter(URL.createObjectURL(file));
  }

  function openDrivePicker(forField = 'avatar') {
    if (!apiKey || !clientId || typeof window === 'undefined' || !window.gapi || !window.google) {
      alert('Google Picker not configured. Set NEXT_PUBLIC_GOOGLE_API_KEY and NEXT_PUBLIC_GOOGLE_CLIENT_ID');
      return;
    }

    // build OAuth token for picker (user will be prompted)
    const oauthTokenPromise = new Promise((resolve, reject) => {
      const auth = window.gapi.auth2.getAuthInstance();
      if (!auth) {
        window.gapi.auth2.init({ client_id: clientId }).then(() => {
          const inst = window.gapi.auth2.getAuthInstance();
          inst.signIn({ scope: 'https://www.googleapis.com/auth/drive.readonly' })
            .then((user) => resolve(user.getAuthResponse().access_token))
            .catch(reject);
        }).catch(reject);
      } else {
        auth.signIn({ scope: 'https://www.googleapis.com/auth/drive.readonly' })
          .then((user) => resolve(user.getAuthResponse().access_token))
          .catch(reject);
      }
    });

    oauthTokenPromise.then(token => {
      const view = new window.google.picker.DocsView(window.google.picker.ViewId.DOCS_IMAGES)
        .setIncludeFolders(true)
        .setMimeTypes('image/png,image/jpeg,image/jpg,image/webp');
      const picker = new window.google.picker.PickerBuilder()
        .addView(view)
        .setOAuthToken(token)
        .setDeveloperKey(apiKey)
        .setCallback((data) => {
          if (data.action === window.google.picker.Action.PICKED) {
            const doc = data.docs[0];
            // doc.url is NOT a direct file binary. We'll fetch the file contents via Drive API
            fetch(`https://www.googleapis.com/drive/v3/files/${doc.id}?alt=media`, {
              headers: { Authorization: `Bearer ${token}` }
            })
              .then(res => res.blob())
              .then(blob => {
                const file = new File([blob], doc.name, { type: blob.type });
                const dataTransfer = new DataTransfer();
                dataTransfer.items.add(file);
                if (forField === 'avatar') {
                  avatarInputRef.current.files = dataTransfer.files;
                  setAvatarPreview(URL.createObjectURL(file));
                } else {
                  coverInputRef.current.files = dataTransfer.files;
                  setCoverPreview(URL.createObjectURL(file));
                }
              })
              .catch(e => {
                console.error('Failed to fetch Drive file', e);
                alert('Failed to load file from Google Drive.');
              });
          }
        })
        .build();
      picker.setVisible(true);
    }).catch(err => {
      console.error('Drive auth error', err);
      alert('Google Drive Picker auth failed');
    });
  }

  async function handleSave(e) {
    e.preventDefault();
    if (!pubkey) return alert('Connect wallet first');

    const data = new FormData();
    data.append('walletAddress', pubkey);
    data.append('username', form.username || '');
    data.append('bio', form.bio || '');
    data.append('url', form.url || '');
    data.append('email', form.email || '');
    // socials left as empty object for now
    if (avatarInputRef.current?.files?.[0]) data.append('avatar', avatarInputRef.current.files[0]);
    if (coverInputRef.current?.files?.[0]) data.append('cover', coverInputRef.current.files[0]);

    try {
      setLoading(true);
      const res = await axios.put('/api/profile', data, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      setProfile(res.data.profile);
      setEditing(false);
      alert('Profile saved');
    } catch (err) {
      console.error(err);
      alert('Save failed');
    } finally {
      setLoading(false);
    }
  }

  if (!connected) {
    return (
      <div className={styles.centerWrap}>
        <div className={styles.card}>
          <h2>Connect your wallet</h2>
          <p>You must connect your Solana wallet to view or edit your profile.</p>
          <div><WalletMultiButton /></div>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <div className={styles.headerWrap}>
        {/* Cover */}
        <div className={styles.cover} style={{ backgroundImage: coverPreview ? `url(${coverPreview})` : undefined }}>
          <div className={styles.coverEdit}>
            <button onClick={() => setEditing(true)} className={styles.secondary}>
              <FaPen /> Edit profile
            </button>
          </div>
        </div>

        {/* Top row */}
        <div className={styles.topRow}>
          <div className={styles.avatarWrap}>
            <img src={avatarPreview || profile?.avatarPath || '/default-avatar.svg'} alt="avatar" className={styles.avatar} />
          </div>

          <div className={styles.rightInfo}>
            <h1 className={styles.username}>{profile?.username || (pubkey ? `${pubkey.slice(0,6)}...` : 'Unnamed')}</h1>
            <div className={styles.walletBadge}>{pubkey}</div>
            <p className={styles.bio}>{profile?.bio || 'No bio set'}</p>
          </div>
        </div>
      </div>

      {/* Main content */}
      <div className={styles.container}>
        <div className={styles.section}>
          <div className={styles.portfolioInfo}>
            <div>
              <div className={styles.largeNumber}>0.00</div>
              <div className={styles.currency}>SOL</div>
            </div>
            <div className={styles.controls}>
              <select> <option>1D</option> </select>
              <select> <option>Asset view</option> </select>
              <select> <option>All assets</option> </select>
            </div>
          </div>
        </div>

        <div className={styles.section}>
          <div className={styles.profileCard}>
            <div className={styles.actions}>
              <button onClick={() => setEditing(true)} className={styles.secondary}><FaPen /> Edit</button>
            </div>
            <div><strong>Username:</strong> <div>{profile?.username || '-'}</div></div>
            <div><strong>Bio:</strong> <div>{profile?.bio || '-'}</div></div>
            <div><strong>URL:</strong> <div>{profile?.url || '-'}</div></div>
            <div><strong>Email:</strong> <div>{profile?.email || '-'}</div></div>
          </div>
        </div>

        <div className={styles.section}>
          <div className={styles.tabNav}>
            <button 
              onClick={() => setActiveTab('owned')} 
              className={`${styles.tabButton} ${activeTab === 'owned' ? styles.active : ''}`}
            >
              Owned NFTs ({nfts.length})
            </button>
            <button 
              onClick={() => setActiveTab('listed')} 
              className={`${styles.tabButton} ${activeTab === 'listed' ? styles.active : ''}`}
            >
              Marketplace Listings ({marketplaceListings.length})
            </button>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <h3 style={{ margin: 0 }}>{activeTab === 'owned' ? 'My NFTs' : 'My Marketplace Listings'}</h3>
            {pagination && (
              <span style={{ color: 'var(--text-muted)', fontSize: '14px' }}>
                {pagination.total} total NFTs
              </span>
            )}
          </div>
          
          {activeTab === 'owned' ? (
            nftsLoading ? (
              <div className={styles.nftGrid}>
                {Array.from({ length: 6 }, (_, i) => (
                  <div key={i} className={styles.nftCard}>
                    <div className={styles.nftImageWrap}>
                      <div className={styles.nftLoading}></div>
                    </div>
                    <div className={styles.nftMeta}>
                      <div className={styles.nftLoading} style={{ height: '16px', marginBottom: '6px' }}></div>
                      <div className={styles.nftLoading} style={{ height: '12px' }}></div>
                    </div>
                  </div>
                ))}
              </div>
            ) : nftsError ? (
              <div style={{color: '#ff6b6b', padding: '20px', textAlign: 'center'}}>
                Error loading NFTs: {nftsError}
              </div>
            ) : (!nfts || nfts.length === 0) ? (
              <div className={styles.card}>No NFTs found for this wallet.</div>
            ) : (
              <>
                <div className={styles.nftGrid}>
                  {nfts.map((item) => (
                    <div 
                      key={item.mint || item.name} 
                      className={styles.nftCard}
                      onClick={() => setSelectedNft(item)}
                    >
                      <div className={styles.nftImageWrap}>
                        {item.image ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img 
                            src={item.image} 
                            alt={item.name} 
                            className={styles.nftImage}
                            loading="lazy"
                          />
                        ) : (
                          <div className={styles.nftImageEmpty}>No Image</div>
                        )}
                      </div>
                      <div className={styles.nftMeta}>
                        <div className={styles.nftTitle}>{item.name}</div>
                        {item.collection?.name && (
                          <div className={styles.nftCollection}>{item.collection.name}</div>
                        )}
                        <div className={styles.nftMint}>
                          {(item.mint || '').slice(0,6)}...{(item.mint || '').slice(-6)}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {pagination?.hasNext && (
                  <button 
                    onClick={loadMoreNfts} 
                    disabled={loadingMore}
                    className={styles.loadMoreButton}
                  >
                    {loadingMore ? 'Loading...' : `Load More (${pagination.total - nfts.length} remaining)`}
                  </button>
                )}
              </>
            )
          ) : (
            // Marketplace listings tab
            listingsLoading ? (
              <div className={styles.nftGrid}>
                {Array.from({ length: 3 }, (_, i) => (
                  <div key={i} className={styles.nftCard}>
                    <div className={styles.nftImageWrap}>
                      <div className={styles.nftLoading}></div>
                    </div>
                    <div className={styles.nftMeta}>
                      <div className={styles.nftLoading} style={{ height: '16px', marginBottom: '6px' }}></div>
                      <div className={styles.nftLoading} style={{ height: '12px' }}></div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (!marketplaceListings || marketplaceListings.length === 0) ? (
              <div className={styles.card}>
                <p>No marketplace listings found.</p>
                <p>Create and list NFTs to see them here!</p>
              </div>
            ) : (
              <div className={styles.nftGrid}>
                {marketplaceListings.map((listing) => (
                  <div 
                    key={listing.id}
                    className={styles.nftCard}
                  >
                    <div className={styles.nftImageWrap}>
                      {listing.image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img 
                          src={listing.image} 
                          alt={listing.name} 
                          className={styles.nftImage}
                          loading="lazy"
                        />
                      ) : (
                        <div className={styles.nftImageEmpty}>No Image</div>
                      )}
                      <div className={styles.nftPrice}>
                        {listing.price} SOL
                      </div>
                    </div>
                    <div className={styles.nftMeta}>
                      <div className={styles.nftTitle}>{listing.name}</div>
                      {listing.collection && (
                        <div className={styles.nftCollection}>{listing.collection}</div>
                      )}
                      <div className={styles.nftMint}>
                        {(listing.mint || '').slice(0,6)}...{(listing.mint || '').slice(-6)}
                      </div>
                      <div className={styles.listingStatus}>
                        Listed for {listing.price} SOL
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )
          )}
        </div>
      </div>

      {/* Edit Modal */}
      {editing && (
        <div className={styles.modal}>
          <form onSubmit={handleSave} className={styles.form}>
            <div className={styles.formActions}>
              <h2>Edit Profile</h2>
              <div>
                <button type="button" onClick={() => setEditing(false)} className={styles.secondary}>Cancel</button>
                <button type="submit" disabled={loading} className={styles.primary}>{loading ? 'Saving...' : 'Save'}</button>
              </div>
            </div>

            <div className={styles.uploadRow}>
              <div className={styles.uploadCol}>
                <label>Username</label>
                <input 
                  type="text"
                  value={form.username} 
                  onChange={(e) => setForm({ ...form, username: e.target.value })} 
                />
                <label>Bio</label>
                <textarea value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} rows="3" />
                <label>URL</label>
                <input 
                  type="url"
                  value={form.url} 
                  onChange={(e) => setForm({ ...form, url: e.target.value })} 
                />
                <label>Email</label>
                <input 
                  type="email"
                  value={form.email} 
                  onChange={(e) => setForm({ ...form, email: e.target.value })} 
                />
              </div>

              <div className={styles.uploadCol}>
                <label>Profile Picture</label>
                <img src={avatarPreview || profile?.avatarPath || '/default-avatar.svg'} alt="avatar preview" className={styles.previewSmall} />
                <div className={styles.uploadBtns}>
                  <label className={styles.uploadBtn}>
                    <FaCloudUploadAlt /> Photo Library
                    <input ref={avatarInputRef} type="file" accept="image/*" onChange={(e)=>handleFilePreview(e, setAvatarPreview)} style={{display: 'none'}} />
                  </label>
                  <label className={styles.uploadBtn}>
                    <FaCamera /> Take Photo
                    <input type="file" accept="image/*" capture="environment" onChange={(e)=>handleFilePreview(e, setAvatarPreview)} style={{display: 'none'}} />
                  </label>
                  <label className={styles.uploadBtn}>
                    <FaUpload /> Choose Files
                    <input type="file" accept="image/*" onChange={(e)=>handleFilePreview(e, setAvatarPreview)} style={{display: 'none'}} />
                  </label>
                  <button type="button" onClick={()=>openDrivePicker('avatar')} className={styles.uploadBtn}>
                    <FaGlobe /> Google Drive
                  </button>
                </div>

                <label>Cover Photo</label>
                <div className={styles.coverPreviewWrap}>
                  <img src={coverPreview || profile?.coverPath || '/cover-placeholder.svg'} className={styles.coverPreview} />
                </div>
                <div className={styles.uploadBtns}>
                  <label className={styles.uploadBtn}>
                    <FaCloudUploadAlt /> Photo Library
                    <input ref={coverInputRef} type="file" accept="image/*" onChange={(e)=>handleFilePreview(e, setCoverPreview)} style={{display: 'none'}} />
                  </label>
                  <label className={styles.uploadBtn}>
                    <FaCamera /> Take Photo
                    <input type="file" accept="image/*" capture="environment" onChange={(e)=>handleFilePreview(e, setCoverPreview)} style={{display: 'none'}} />
                  </label>
                  <button type="button" onClick={()=>openDrivePicker('cover')} className={styles.uploadBtn}>
                    <FaGlobe /> Google Drive
                  </button>
                </div>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* NFT Detail Modal */}
      {selectedNft && (
        <div className={styles.nftModal} onClick={(e) => e.target === e.currentTarget && setSelectedNft(null)}>
          <div className={styles.nftModalContent}>
            <div className={styles.nftModalHeader}>
              <div></div>
              <button 
                className={styles.nftModalClose}
                onClick={() => setSelectedNft(null)}
              >
                ×
              </button>
            </div>
            
            <div className={styles.nftModalBody}>
              <div>
                {selectedNft.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img 
                    src={selectedNft.image} 
                    alt={selectedNft.name}
                    className={styles.nftModalImage}
                  />
                ) : (
                  <div className={styles.nftImageEmpty} style={{width: '100%', height: '300px', display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
                    No Image Available
                  </div>
                )}
              </div>
              
              <div className={styles.nftModalDetails}>
                <h2 className={styles.nftModalTitle}>{selectedNft.name}</h2>
                
                {selectedNft.collection?.name && (
                  <p><strong>Collection:</strong> {selectedNft.collection.name}</p>
                )}
                
                {selectedNft.description && (
                  <p className={styles.nftModalDescription}>{selectedNft.description}</p>
                )}

                <div>
                  <p><strong>Mint Address:</strong></p>
                  <p style={{fontSize: '12px', wordBreak: 'break-all', color: 'var(--text-muted)'}}>{selectedNft.mint}</p>
                </div>

                {selectedNft.symbol && (
                  <p><strong>Symbol:</strong> {selectedNft.symbol}</p>
                )}

                {selectedNft.external_url && (
                  <p>
                    <strong>External Link:</strong> 
                    <a href={selectedNft.external_url} target="_blank" rel="noopener noreferrer" style={{color: 'var(--accent)', marginLeft: '8px'}}>
                      View External
                    </a>
                  </p>
                )}

                {selectedNft.attributes && selectedNft.attributes.length > 0 && (
                  <div>
                    <h4 style={{marginTop: '20px', marginBottom: '12px'}}>Attributes</h4>
                    <div className={styles.nftAttributes}>
                      {selectedNft.attributes.map((attr, index) => (
                        <div key={index} className={styles.nftAttribute}>
                          <span className={styles.nftAttributeType}>
                            {attr.trait_type || attr.name || 'Attribute'}
                          </span>
                          <span className={styles.nftAttributeValue}>
                            {attr.value || attr.trait_value || 'N/A'}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}