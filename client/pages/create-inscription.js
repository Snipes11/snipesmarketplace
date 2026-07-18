"use client";
import { useState } from "react";
import { useWallet, useConnection } from "@solana/wallet-adapter-react";
import { Transaction, SystemProgram, PublicKey, Keypair } from "@solana/web3.js";
import * as anchor from "@coral-xyz/anchor";
import Sidebar from "../components/Sidebar";
import styles from "../styles/CreateInscription.module.css";
import { createHash } from 'crypto';

// Program constants
const PROGRAM_ID = new PublicKey("bnKEnMnBa5SYqCJWFVZcfv3MxWf6LkdpRHogvUHh5Ge"); // Marketplace program (deployed)
const MARKETPLACE_PUBKEY = new PublicKey("FQR4mZbcqUeZKqHmvj5wsHhCQNeFuKomjh4vtSmJGvdH"); // Your admin wallet
const INSCRIPTION_CREATION_FEE = 1_000_000; // 0.001 SOL in lamports

const CONTENT_TYPES = [
  { value: 'text/plain', label: 'Plain Text', description: 'Simple text content' },
  { value: 'text/html', label: 'HTML', description: 'HTML markup and styling' },
  { value: 'application/json', label: 'JSON', description: 'Structured data format' },
  { value: 'text/css', label: 'CSS', description: 'Cascading style sheets' },
  { value: 'text/javascript', label: 'JavaScript', description: 'JavaScript code' },
  { value: 'image/svg+xml', label: 'SVG', description: 'Scalable vector graphics' }
];

const MAX_INSCRIPTION_SIZE = 1000; // bytes (conservative limit for Solana)

export default function CreateInscription() {
  const { publicKey, signTransaction } = useWallet();
  const { connection } = useConnection();
  
  // State
  const [collapsed, setCollapsed] = useState(false);
  const [contentType, setContentType] = useState('text/plain');
  const [content, setContent] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [tags, setTags] = useState('');
  const [royaltyPercentage, setRoyaltyPercentage] = useState(0);
  
  // Creation state
  const [creating, setCreating] = useState(false);
  const [created, setCreated] = useState(false);
  const [error, setError] = useState(null);
  const [inscriptionId, setInscriptionId] = useState(null);
  const [estimatedCost, setEstimatedCost] = useState(0);

  // File upload state
  const [dragActive, setDragActive] = useState(false);

  const contentSize = new TextEncoder().encode(content).length;
  const isOverSize = contentSize > MAX_INSCRIPTION_SIZE;
  const canCreate = publicKey && content && !isOverSize && !creating;

  const handleFileUpload = (file) => {
    if (file.size > MAX_INSCRIPTION_SIZE) {
      setError(`File too large. Maximum size is ${MAX_INSCRIPTION_SIZE} bytes.`);
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const fileContent = e.target.result;
      
      // Detect content type from file
      if (file.type) {
        setContentType(file.type);
      } else {
        // Fallback detection
        const extension = file.name.split('.').pop()?.toLowerCase();
        switch (extension) {
          case 'txt':
            setContentType('text/plain');
            break;
          case 'html':
          case 'htm':
            setContentType('text/html');
            break;
          case 'json':
            setContentType('application/json');
            break;
          case 'css':
            setContentType('text/css');
            break;
          case 'js':
            setContentType('text/javascript');
            break;
          case 'svg':
            setContentType('image/svg+xml');
            break;
          default:
            setContentType('text/plain');
        }
      }
      
      setContent(fileContent);
      if (!title) {
        setTitle(file.name.replace(/\.[^/.]+$/, "")); // Remove extension
      }
    };
    
    reader.readAsText(file);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragActive(false);
    
    const files = e.dataTransfer.files;
    if (files.length > 0) {
      handleFileUpload(files[0]);
    }
  };

  const handleFileSelect = (e) => {
    const files = e.target.files;
    if (files.length > 0) {
      handleFileUpload(files[0]);
    }
  };

  const estimateCost = () => {
    // Creation fee + rent for account storage
    const creationFee = INSCRIPTION_CREATION_FEE / 1_000_000; // Convert lamports to SOL
    const rentCost = 0.001; // Approximate rent for inscription account
    return creationFee + rentCost;
  };

  const createInscription = async () => {
    if (!canCreate) return;

    try {
      setCreating(true);
      setError(null);

      // Check wallet connection
      if (!publicKey) {
        throw new Error('Please connect your wallet first');
      }

      if (!signTransaction) {
        throw new Error('Wallet does not support transaction signing');
      }

      console.log("🔄 Creating inscription on-chain...");

      // Validate inputs
      if (contentSize > MAX_INSCRIPTION_SIZE) {
        throw new Error(`Content too large: ${contentSize} bytes (max: ${MAX_INSCRIPTION_SIZE})`);
      }

      if (royaltyPercentage < 0 || royaltyPercentage > 50) {
        throw new Error('Royalty must be between 0% and 50%');
      }

      // Create content hash
      const contentBytes = new TextEncoder().encode(content);
      const hashBuffer = await crypto.subtle.digest('SHA-256', contentBytes);
      const contentHash = Array.from(new Uint8Array(hashBuffer));

      console.log("📝 Content hash:", Buffer.from(contentHash).toString('hex'));
      console.log("📦 Content size:", contentBytes.length, "bytes");
      console.log("🎨 Content type:", contentType);

      // Generate inscription keypair
      const inscriptionKeypair = Keypair.generate();
      console.log("🔑 Inscription account:", inscriptionKeypair.publicKey.toString());

      // Derive marketplace PDA (using "marketplace" seed)
      const [marketplacePda] = await PublicKey.findProgramAddress(
        [Buffer.from("marketplace")],
        PROGRAM_ID
      );
      console.log("🏪 Marketplace PDA:", marketplacePda.toString());

      // Admin wallet receives creation fee
      const adminWallet = MARKETPLACE_PUBKEY;

      // Create instruction data
      // Format: discriminator (8 bytes) + content_hash (32) + content_type (string) + size (4) + royalty (2) + creation_fee (8)
      const instructionData = Buffer.concat([
        Buffer.from([137, 60, 248, 94, 171, 204, 195, 96]), // create_inscription discriminator from IDL
        Buffer.from(contentHash), // 32 bytes
        Buffer.from(new Uint32Array([contentType.length]).buffer), // 4 bytes for string length
        Buffer.from(contentType), // variable length string
        Buffer.from(new Uint32Array([contentBytes.length]).buffer), // 4 bytes
        Buffer.from(new Uint16Array([Math.floor(royaltyPercentage * 100)]).buffer), // 2 bytes
        Buffer.from(new BigUint64Array([BigInt(INSCRIPTION_CREATION_FEE)]).buffer), // 8 bytes
      ]);

      // Account keys for create_inscription instruction
      const keys = [
        { pubkey: inscriptionKeypair.publicKey, isSigner: true, isWritable: true }, // inscription account (created, must sign)
        { pubkey: marketplacePda, isSigner: false, isWritable: false }, // marketplace PDA (readonly)
        { pubkey: adminWallet, isSigner: false, isWritable: true }, // marketplace_admin (receives fee)
        { pubkey: publicKey, isSigner: true, isWritable: true }, // creator (pays)
        { pubkey: SystemProgram.programId, isSigner: false, isWritable: false }, // system program
      ];

      const createInstruction = new anchor.web3.TransactionInstruction({
        keys,
        programId: PROGRAM_ID,
        data: instructionData,
      });

      const transaction = new Transaction().add(createInstruction);
      transaction.feePayer = publicKey;
      transaction.recentBlockhash = (await connection.getLatestBlockhash()).blockhash;

      // Sign with inscription keypair first
      transaction.partialSign(inscriptionKeypair);

      console.log("📤 Sending transaction...");
      const signedTx = await signTransaction(transaction);
      const signature = await connection.sendRawTransaction(signedTx.serialize());

      console.log("⏳ Confirming transaction...");
      await connection.confirmTransaction(signature, 'confirmed');

      console.log("✅ Inscription created!");
      console.log("🔗 Transaction:", `https://explorer.solana.com/tx/${signature}?cluster=devnet`);
      console.log("📜 Inscription:", `https://explorer.solana.com/address/${inscriptionKeypair.publicKey.toString()}?cluster=devnet`);

      setInscriptionId(inscriptionKeypair.publicKey.toString());
      setCreated(true);

      // Reset form
      setContent('');
      setTitle('');
      setDescription('');
      setTags('');
      setRoyaltyPercentage(0);

    } catch (error) {
      console.error('❌ Creation error:', error);
      
      // Provide user-friendly error messages
      let errorMessage = error.message;
      if (error.message.includes('0x1')) {
        errorMessage = 'Insufficient SOL balance. You need ~0.002 SOL to create an inscription.';
      } else if (error.message.includes('0x0')) {
        errorMessage = 'Custom program error. Please check the console for details.';
      } else if (error.message.includes('User rejected')) {
        errorMessage = 'Transaction was rejected.';
      }
      
      setError(errorMessage);
    } finally {
      setCreating(false);
    }
  };

  const renderPreview = () => {
    if (!content) return null;

    switch (contentType) {
      case 'text/html':
        return (
          <div className={styles.preview}>
            <h4>HTML Preview:</h4>
            <iframe 
              srcDoc={content} 
              className={styles.htmlPreview}
              sandbox="allow-scripts"
            />
          </div>
        );
      
      case 'image/svg+xml':
        return (
          <div className={styles.preview}>
            <h4>SVG Preview:</h4>
            <div 
              className={styles.svgPreview}
              dangerouslySetInnerHTML={{ __html: content }}
            />
          </div>
        );
      
      case 'application/json':
        try {
          const jsonContent = JSON.parse(content);
          return (
            <div className={styles.preview}>
              <h4>JSON Preview:</h4>
              <pre className={styles.jsonPreview}>
                {JSON.stringify(jsonContent, null, 2)}
              </pre>
            </div>
          );
        } catch (e) {
          return (
            <div className={styles.preview}>
              <h4>JSON Preview:</h4>
              <div className={styles.error}>Invalid JSON format</div>
            </div>
          );
        }
      
      default:
        return (
          <div className={styles.preview}>
            <h4>Text Preview:</h4>
            <pre className={styles.textPreview}>{content}</pre>
          </div>
        );
    }
  };

  return (
    <div className={`${styles.shell} ${collapsed ? styles.collapsed : ''}`}>
      <Sidebar collapsed={collapsed} setCollapsed={setCollapsed} />
      
      <main className={styles.main}>
        <div className={styles.content}>
          {/* Header */}
          <div className={styles.header}>
            <h1>Create Inscription</h1>
            <p>Inscribe data permanently on the Solana blockchain</p>
          </div>

          {created ? (
            /* Success State */
            <div className={styles.successCard}>
              <div className={styles.successIcon}>✓</div>
              <h2>Inscription Created Successfully!</h2>
              <p>Your content has been permanently inscribed on Solana</p>
              
              <div className={styles.successDetails}>
                <div className={styles.successRow}>
                  <span>Inscription ID:</span>
                  <code>{inscriptionId}</code>
                </div>
                <div className={styles.successRow}>
                  <span>Content Type:</span>
                  <span>{contentType}</span>
                </div>
                <div className={styles.successRow}>
                  <span>Size:</span>
                  <span>{contentSize} bytes</span>
                </div>
              </div>

              <div className={styles.successActions}>
                <button 
                  className={styles.primaryButton}
                  onClick={() => window.location.href = "/inscriptions"}
                >
                  View in Marketplace
                </button>
                <button 
                  className={styles.secondaryButton}
                  onClick={() => {
                    setCreated(false);
                    setInscriptionId(null);
                  }}
                >
                  Create Another
                </button>
              </div>
            </div>
          ) : (
            /* Creation Form */
            <div className={styles.creationGrid}>
              {/* Left Column - Input */}
              <div className={styles.inputSection}>
                <div className={styles.card}>
                  <h2>Content</h2>
                  
                  {/* Content Type Selector */}
                  <div className={styles.formGroup}>
                    <label>Content Type</label>
                    <select 
                      value={contentType} 
                      onChange={(e) => setContentType(e.target.value)}
                      className={styles.select}
                    >
                      {CONTENT_TYPES.map(type => (
                        <option key={type.value} value={type.value}>
                          {type.label} - {type.description}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* File Upload Area */}
                  <div 
                    className={`${styles.uploadArea} ${dragActive ? styles.dragActive : ''}`}
                    onDrop={handleDrop}
                    onDragOver={(e) => e.preventDefault()}
                    onDragEnter={() => setDragActive(true)}
                    onDragLeave={() => setDragActive(false)}
                  >
                    <div className={styles.uploadContent}>
                      <div className={styles.uploadIcon}>📁</div>
                      <p>Drag & drop a file or click to select</p>
                      <p className={styles.uploadLimit}>Max size: {MAX_INSCRIPTION_SIZE} bytes</p>
                      <input
                        type="file"
                        onChange={handleFileSelect}
                        className={styles.fileInput}
                        accept=".txt,.html,.json,.css,.js,.svg"
                      />
                    </div>
                  </div>

                  {/* Content Editor */}
                  <div className={styles.formGroup}>
                    <label>Content</label>
                    <textarea
                      value={content}
                      onChange={(e) => setContent(e.target.value)}
                      placeholder="Enter your content here..."
                      className={styles.contentEditor}
                      rows={12}
                    />
                    <div className={`${styles.sizeIndicator} ${isOverSize ? styles.overSize : ''}`}>
                      {contentSize} / {MAX_INSCRIPTION_SIZE} bytes
                    </div>
                  </div>
                </div>

                {/* Metadata */}
                <div className={styles.card}>
                  <h2>Metadata</h2>
                  
                  <div className={styles.formGroup}>
                    <label>Title</label>
                    <input
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="Inscription title"
                      className={styles.input}
                      maxLength={100}
                    />
                  </div>

                  <div className={styles.formGroup}>
                    <label>Description</label>
                    <textarea
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Describe your inscription"
                      className={styles.textarea}
                      rows={3}
                      maxLength={500}
                    />
                  </div>

                  <div className={styles.formGroup}>
                    <label>Tags (comma separated)</label>
                    <input
                      type="text"
                      value={tags}
                      onChange={(e) => setTags(e.target.value)}
                      placeholder="art, meme, code"
                      className={styles.input}
                    />
                  </div>

                  <div className={styles.formGroup}>
                    <label>Royalty Percentage (0-50%)</label>
                    <input
                      type="number"
                      value={royaltyPercentage}
                      onChange={(e) => setRoyaltyPercentage(e.target.value)}
                      placeholder="0"
                      className={styles.input}
                      min="0"
                      max="50"
                      step="0.1"
                    />
                  </div>
                </div>
              </div>

              {/* Right Column - Preview & Actions */}
              <div className={styles.previewSection}>
                {/* Preview */}
                {content && (
                  <div className={styles.card}>
                    {renderPreview()}
                  </div>
                )}

                {/* Cost Estimation */}
                <div className={styles.card}>
                  <h3>Cost Estimation</h3>
                  <div className={styles.costBreakdown}>
                    <div className={styles.costRow}>
                      <span>Creation Fee:</span>
                      <span>{(INSCRIPTION_CREATION_FEE / 1_000_000).toFixed(3)} SOL</span>
                    </div>
                    <div className={styles.costRow}>
                      <span>Account Rent:</span>
                      <span>~0.001 SOL</span>
                    </div>
                    <div className={styles.costRow}>
                      <span>Transaction Fee:</span>
                      <span>~0.000005 SOL</span>
                    </div>
                    <div className={styles.costRow} style={{ fontWeight: 'bold', borderTop: '1px solid #333', marginTop: '8px', paddingTop: '8px' }}>
                      <span>Total Estimated:</span>
                      <span>~{estimateCost().toFixed(6)} SOL</span>
                    </div>
                  </div>
                  <p style={{ fontSize: '12px', color: '#888', marginTop: '8px' }}>
                    Creation fee goes to marketplace admin
                  </p>
                </div>

                {/* Error Display */}
                {error && (
                  <div className={styles.errorCard}>
                    <div className={styles.errorIcon}>!</div>
                    <div>{error}</div>
                  </div>
                )}

                {/* Action Buttons */}
                <div className={styles.actions}>
                  {!publicKey ? (
                    <div className={styles.connectWallet}>
                      <p>Connect your wallet to create inscriptions</p>
                    </div>
                  ) : (
                    <button
                      className={styles.createButton}
                      onClick={createInscription}
                      disabled={!canCreate}
                    >
                      {creating ? 'Creating...' : 'Create Inscription'}
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}