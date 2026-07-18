import { useState, useEffect } from 'react';
import { useWallet } from '@solana/wallet-adapter-react';
import Layout from '../components/Layout';
import { mintNftOnSolana } from '../utils/mintNft';
import { listNftOnMarketplace } from '../utils/marketplaceListing';
import { FaRobot, FaPalette, FaMagic, FaDownload, FaEdit, FaCoins, FaLink, FaStore } from 'react-icons/fa';
import programManager, { initializePrograms, getNftMarketplaceProgram, validatePrograms, getConnection } from '../utils/programManager';
import styles from '../styles/AIMint.module.css';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

const AI_STYLES = [
  { value: 'realistic', label: 'Realistic', description: 'Photo-realistic imagery' },
  { value: 'anime', label: 'Anime', description: 'Japanese animation style' },
  { value: 'digital-art', label: 'Digital Art', description: 'Modern digital artwork' },
  { value: '3d-render', label: '3D Render', description: 'Three-dimensional renders' },
  { value: 'oil-painting', label: 'Oil Painting', description: 'Classical oil painting style' },
  { value: 'cyberpunk', label: 'Cyberpunk', description: 'Futuristic neon aesthetic' },
  { value: 'fantasy', label: 'Fantasy', description: 'Magical and mystical themes' },
  { value: 'minimalist', label: 'Minimalist', description: 'Clean and simple design' }
];

export default function AIMint() {
  const { publicKey, sendTransaction, signTransaction, connected } = useWallet();
  
  const [prompt, setPrompt] = useState('');
  const [selectedStyle, setSelectedStyle] = useState('realistic');
  const [isGenerating, setIsGenerating] = useState(false);
  const [isMinting, setIsMinting] = useState(false);
  const [generatedImage, setGeneratedImage] = useState(null);
  const [aiMetadata, setAiMetadata] = useState(null);
  const [mintFee, setMintFee] = useState('0.01'); // SOL
  const [programsStatus, setProgramsStatus] = useState({ initialized: false, programs: {} });
  const [notification, setNotification] = useState(null);
  const [step, setStep] = useState(1); // 1: Input, 2: Generate, 3: Preview, 4: Mint
  const [customTraits, setCustomTraits] = useState([]);
  const [listOnMarketplace, setListOnMarketplace] = useState(true);
  const [marketplacePrice, setMarketplacePrice] = useState('0.1'); // SOL

  // Initialize programs when wallet connects
  useEffect(() => {
    if (connected && publicKey && signTransaction) {
      const initializeMarketplace = async () => {
        try {
          console.log('🔄 Initializing NFT Marketplace programs...');
          
          const wallet = { publicKey, signTransaction };
          const initResult = await initializePrograms(wallet);
          
          console.log('NFT Marketplace initialization result:', initResult);
          setProgramsStatus(initResult);
          
          if (initResult.success) {
            // Validate program deployment
            const validation = await validatePrograms();
            console.log('NFT Marketplace validation results:', validation);
            
            setNotification({
              type: 'success',
              message: 'NFT Marketplace programs connected successfully!'
            });
          } else {
            setNotification({
              type: 'warning',
              message: 'Operating in simulation mode - programs not fully connected'
            });
          }
          
        } catch (error) {
          console.error('❌ Error initializing NFT Marketplace:', error);
          setNotification({
            type: 'error',
            message: 'Failed to connect to programs. Some features may be limited.'
          });
        }
      };
      
      initializeMarketplace();
    } else {
      setProgramsStatus({ initialized: false, programs: {} });
    }
  }, [connected, publicKey, signTransaction]);

  // Clear notification after 5 seconds
  useEffect(() => {
    if (notification) {
      const timer = setTimeout(() => setNotification(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [notification]);

  const generateNFT = async () => {
    if (!prompt.trim()) {
      alert('Please enter a prompt for your NFT');
      return;
    }

    setIsGenerating(true);
    setStep(2);

    try {
      // Call backend AI generation API
      const response = await fetch(`${API_BASE}/generate-nft`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: prompt,
          style: selectedStyle,
          generateMetadata: true
        })
      });

      const data = await response.json();

      if (data.success) {
        setGeneratedImage(data.imageUrl);
        setAiMetadata(data.metadata);
        setCustomTraits(data.metadata.attributes || []);
        setStep(3);
      } else {
        throw new Error(data.error || 'Generation failed');
      }
    } catch (error) {
      console.error('Generation error:', error);
      alert('Failed to generate NFT: ' + error.message);
      setStep(1);
    } finally {
      setIsGenerating(false);
    }
  };

  const mintAiNft = async () => {
    if (!publicKey) {
      alert('Please connect your wallet');
      return;
    }

    setIsMinting(true);
    setStep(4);

    try {
      // First upload to IPFS
      const uploadResponse = await fetch(`${API_BASE}/upload-ai-nft`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageUrl: generatedImage,
          metadata: {
            ...aiMetadata,
            attributes: customTraits,
            symbol: 'SNIPES',
            external_url: '',
            properties: {
              files: [],
              category: 'image',
            }
          }
        })
      });

      const uploadData = await uploadResponse.json();

      if (!uploadData.success) {
        throw new Error(uploadData.error || 'Failed to upload to IPFS');
      }

      // Create a file object from the IPFS URL for the mint function
      const response = await fetch(uploadData.imageUrl);
      const blob = await response.blob();
      const imageFile = new File([blob], `${aiMetadata.name}.png`, { type: 'image/png' });

      // Prepare form data for minting
      const formData = {
        name: aiMetadata.name,
        description: aiMetadata.description,
        externalUrl: uploadData.metadataUrl,
        collection: 'AI Generated',
        price: mintFee
      };

      // Mint using existing function with IPFS metadata
      const mintAddress = await mintNftOnSolana(
        getConnection(),
        publicKey,
        sendTransaction,
        imageFile,
        formData,
        customTraits
      );

      console.log('✅ NFT minted successfully:', mintAddress);

      // Save to backend with IPFS URLs
      await fetch(`${API_BASE}/nfts`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: aiMetadata.name,
          description: aiMetadata.description,
          image: uploadData.imageUrl,
          metadataUri: uploadData.metadataUrl,
          price: parseFloat(mintFee),
          mintAddress,
          owner: publicKey.toBase58(),
          category: 'AI Generated',
          attributes: customTraits
        })
      });

      let marketplaceResult = null;

      // List on marketplace if requested and program is available
      if (listOnMarketplace && programsStatus.programs?.nftMarketplace) {
        try {
          console.log('🏪 Listing NFT on deployed marketplace...');
          marketplaceResult = await listNftOnMarketplace(
            mintAddress,
            parseFloat(marketplacePrice),
            { publicKey, signTransaction }
          );

          if (marketplaceResult.success) {
            console.log('✅ NFT listed on marketplace:', marketplaceResult.signature);
          } else {
            console.warn('⚠️ Failed to list on marketplace:', marketplaceResult.error);
          }
        } catch (listingError) {
          console.error('❌ Marketplace listing error:', listingError);
          marketplaceResult = { success: false, error: listingError.message };
        }
      }

      // Success message with marketplace status
      let successMessage = `🎉 NFT Created Successfully!\n\n`;
      successMessage += `🎨 Mint Address: ${mintAddress}\n`;
      successMessage += `📁 IPFS Image: ${uploadData.imageHash}\n`;
      successMessage += `📄 IPFS Metadata: ${uploadData.metadataHash}\n`;
      
      if (listOnMarketplace) {
        if (marketplaceResult?.success) {
          successMessage += `\n🏪 Listed on Marketplace!\n`;
          successMessage += `💰 Price: ${marketplacePrice} SOL\n`;
          successMessage += `🔗 Listing TX: ${marketplaceResult.signature}`;
        } else if (programsStatus.programs?.nftMarketplace) {
          successMessage += `\n⚠️ Marketplace Listing Failed:\n${marketplaceResult?.error || 'Unknown error'}`;
        } else {
          successMessage += `\n⚠️ Marketplace not connected - NFT created only`;
        }
      }

      alert(successMessage);
      
      // Reset for next generation
      setPrompt('');
      setGeneratedImage(null);
      setAiMetadata(null);
      setCustomTraits([]);
      setListOnMarketplace(true);
      setMarketplacePrice('0.1');
      setStep(1);

    } catch (error) {
      console.error('Minting error:', error);
      alert('Failed to mint NFT: ' + error.message);
      setStep(3);
    } finally {
      setIsMinting(false);
    }
  };

  const addCustomTrait = () => {
    setCustomTraits([...customTraits, { trait_type: '', value: '' }]);
  };

  const updateTrait = (index, field, value) => {
    const updated = customTraits.map((trait, i) => 
      i === index ? { ...trait, [field]: value } : trait
    );
    setCustomTraits(updated);
  };

  const removeTrait = (index) => {
    setCustomTraits(customTraits.filter((_, i) => i !== index));
  };

  return (
    <Layout>
      <div className={styles.container}>
        <div className={styles.header}>
          <FaRobot className={styles.headerIcon} />
          <h1>AI NFT Generator</h1>
          <p>Create unique NFTs using artificial intelligence</p>
        </div>

        {/* Notification */}
        {notification && (
          <div className={`${styles.notification} ${styles[notification.type]}`}>
            {notification.message}
          </div>
        )}

        {/* Progress Indicator */}
        <div className={styles.progressBar}>
          <div className={`${styles.progressStep} ${step >= 1 ? styles.active : ''}`}>
            <FaEdit /> Describe
          </div>
          <div className={`${styles.progressStep} ${step >= 2 ? styles.active : ''}`}>
            <FaMagic /> Generate
          </div>
          <div className={`${styles.progressStep} ${step >= 3 ? styles.active : ''}`}>
            <FaPalette /> Preview
          </div>
          <div className={`${styles.progressStep} ${step >= 4 ? styles.active : ''}`}>
            <FaCoins /> Mint
          </div>
        </div>

        {/* Step 1: Input */}
        {step === 1 && (
          <div className={styles.inputSection}>
            <div className={styles.promptBox}>
              <label htmlFor="prompt" className={styles.label}>
                <FaMagic /> Describe your NFT idea
              </label>
              <textarea
                id="prompt"
                className={styles.promptInput}
                placeholder="A majestic dragon flying over a mystical mountain range at sunset..."
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                rows={4}
              />
            </div>

            <div className={styles.styleSection}>
              <label className={styles.label}>
                <FaPalette /> Choose Art Style
              </label>
              <div className={styles.styleGrid}>
                {AI_STYLES.map((style) => (
                  <div
                    key={style.value}
                    className={`${styles.styleCard} ${
                      selectedStyle === style.value ? styles.selected : ''
                    }`}
                    onClick={() => setSelectedStyle(style.value)}
                  >
                    <h3>{style.label}</h3>
                    <p>{style.description}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className={styles.feeSection}>
              <label htmlFor="mintFee" className={styles.label}>
                <FaCoins /> Mint Fee (SOL)
              </label>
              <input
                id="mintFee"
                type="number"
                step="0.001"
                className={styles.feeInput}
                value={mintFee}
                onChange={(e) => setMintFee(e.target.value)}
              />
            </div>

            <button
              className={styles.generateButton}
              onClick={generateNFT}
              disabled={isGenerating || !prompt.trim()}
            >
              {isGenerating ? 'Generating...' : 'Generate NFT'}
            </button>
          </div>
        )}

        {/* Step 2: Generating */}
        {step === 2 && (
          <div className={styles.generatingSection}>
            <div className={styles.loadingSpinner}></div>
            <h2>Creating your NFT...</h2>
            <p>This may take up to 30 seconds</p>
          </div>
        )}

        {/* Step 3: Preview */}
        {step === 3 && aiMetadata && (
          <div className={styles.previewSection}>
            <div className={styles.previewContent}>
              <div className={styles.imagePreview}>
                <img src={generatedImage} alt={aiMetadata.name} />
                <button className={styles.downloadButton}>
                  <FaDownload /> Download Image
                </button>
              </div>

              <div className={styles.metadataSection}>
                <h2>{aiMetadata.name}</h2>
                <p className={styles.description}>{aiMetadata.description}</p>

                <div className={styles.traitsEditor}>
                  <h3>Traits & Attributes</h3>
                  {customTraits.map((trait, index) => (
                    <div key={index} className={styles.traitRow}>
                      <input
                        type="text"
                        placeholder="Trait name"
                        value={trait.trait_type}
                        onChange={(e) => updateTrait(index, 'trait_type', e.target.value)}
                        className={styles.traitInput}
                      />
                      <input
                        type="text"
                        placeholder="Value"
                        value={trait.value}
                        onChange={(e) => updateTrait(index, 'value', e.target.value)}
                        className={styles.traitInput}
                      />
                      <button
                        onClick={() => removeTrait(index)}
                        className={styles.removeButton}
                      >
                        ×
                      </button>
                    </div>
                  ))}
                  <button onClick={addCustomTrait} className={styles.addTraitButton}>
                    + Add Trait
                  </button>
                </div>

                {/* Marketplace Listing Options */}
                <div className={styles.marketplaceSection}>
                  <h3>
                    <FaStore /> Marketplace Listing
                  </h3>
                  <div className={styles.marketplaceOption}>
                    <label className={styles.checkboxLabel}>
                      <input
                        type="checkbox"
                        checked={listOnMarketplace}
                        onChange={(e) => setListOnMarketplace(e.target.checked)}
                        className={styles.checkbox}
                      />
                      List on Marketplace
                    </label>
                  </div>

                  {listOnMarketplace && (
                    <div className={styles.priceInput}>
                      <label>
                        Sale Price (SOL)
                        <input
                          type="number"
                          min="0.001"
                          step="0.001"
                          value={marketplacePrice}
                          onChange={(e) => setMarketplacePrice(e.target.value)}
                          className={styles.input}
                          placeholder="0.1"
                        />
                      </label>
                      <div className={styles.priceNote}>
                        NFT will be immediately available for purchase
                      </div>
                    </div>
                  )}
                </div>

                <div className={styles.previewActions}>
                  <button
                    onClick={() => setStep(1)}
                    className={styles.backButton}
                  >
                    Back to Edit
                  </button>
                  <button
                    onClick={mintAiNft}
                    className={styles.mintButton}
                    disabled={isMinting || !publicKey}
                  >
                    {isMinting ? 'Processing...' : 
                     listOnMarketplace && programsStatus.programs?.nftMarketplace ? 
                     `Mint & List (${mintFee} SOL + ${marketplacePrice} SOL)` :
                     `Mint NFT (${mintFee} SOL)`}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Step 4: Minting */}
        {step === 4 && (
          <div className={styles.mintingSection}>
            <div className={styles.loadingSpinner}></div>
            <h2>Minting your NFT...</h2>
            <p>Please confirm the transaction in your wallet</p>
          </div>
        )}

        {!publicKey && (
          <div className={styles.connectWallet}>
            <p>Connect your wallet to start creating AI-generated NFTs</p>
          </div>
        )}
      </div>
    </Layout>
  );
}
