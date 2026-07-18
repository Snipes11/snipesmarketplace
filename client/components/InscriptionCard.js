import { useState, useEffect } from 'react';
import { useWallet } from '@solana/wallet-adapter-react';
import { useCart } from './CartContext';
import styles from '../styles/InscriptionCard.module.css';

export default function InscriptionCard({ inscription, onBuy, onList, showOwnerActions = false }) {
  const { publicKey } = useWallet();
  const { addToCart } = useCart();
  const [content, setContent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const isOwner = publicKey && (inscription.creator === publicKey.toString() || inscription.ownerAddress === publicKey.toString());

  useEffect(() => {
    loadContent();
  }, [inscription]);

  const loadContent = async () => {
    try {
      setLoading(true);
      
      // For blockchain inscriptions, content is stored as hash only
      // We'll display the hash and metadata
      if (inscription.contentHash) {
        setContent({
          hash: inscription.contentHash,
          type: inscription.contentType,
          size: inscription.size
        });
      } else if (inscription.content) {
        // Legacy format support
        let processedContent = inscription.readableContent || inscription.content;
        
        // For base64 content, convert appropriately
        if (typeof processedContent === 'string' && !processedContent.startsWith('data:')) {
          if (inscription.contentType.startsWith('text/')) {
            try {
              processedContent = Buffer.from(inscription.content, 'base64').toString('utf-8');
            } catch (e) {
              processedContent = inscription.content;
            }
          } else if (inscription.contentType.startsWith('image/')) {
            processedContent = `data:${inscription.contentType};base64,${inscription.content}`;
          }
        }
        
        setContent(processedContent);
      }
    } catch (err) {
      console.error('Error loading inscription content:', err);
      setError('Failed to load content');
    } finally {
      setLoading(false);
    }
  };

  const handleAddToCart = () => {
    if (inscription.isListed && !isOwner) {
      addToCart({
        id: inscription.address || inscription.inscriptionId,
        name: `Inscription ${inscription.contentHash?.substring(0, 8)}...`,
        price: inscription.price,
        currency: 'SOL',
        type: 'inscription',
        image: getPreviewImage(),
        inscriptionId: inscription.address || inscription.inscriptionId
      });
    }
  };

  const getPreviewImage = () => {
    if (inscription.contentType.startsWith('image/')) {
      return content || '/placeholder-inscription.png';
    }
    return '/inscription-icon.png'; // Generic inscription icon
  };

  const renderContent = () => {
    if (loading) {
      return (
        <div className={styles.contentLoading}>
          <div className={styles.spinner}></div>
          <span>Loading content...</span>
        </div>
      );
    }

    if (error) {
      return (
        <div className={styles.contentError}>
          <span>{error}</span>
        </div>
      );
    }

    // Blockchain inscription with hash only
    if (content && typeof content === 'object' && content.hash) {
      return (
        <div className={styles.genericContent}>
          <div className={styles.contentTypeIcon}>
            📄
          </div>
          <span className={styles.contentTypeLabel}>
            {content.type || inscription.contentType}
          </span>
          <div className={styles.hashPreview}>
            <small>Hash:</small>
            <code>{content.hash.substring(0, 16)}...</code>
          </div>
          <span className={styles.contentSize}>
            {content.size || inscription.size} bytes
          </span>
        </div>
      );
    }

    const contentType = inscription.contentType;

    // Image content
    if (contentType.startsWith('image/') && typeof content === 'string') {
      return (
        <div className={styles.imageContent}>
          <img 
            src={content} 
            alt={inscription.title || 'Inscription'} 
            className={styles.inscriptionImage}
            onError={() => setError('Failed to load image')}
          />
        </div>
      );
    }

    // Text content
    if (contentType.startsWith('text/plain') && typeof content === 'string') {
      return (
        <div className={styles.textContent}>
          <pre className={styles.textPreview}>
            {content?.length > 200 ? `${content.substring(0, 200)}...` : content}
          </pre>
        </div>
      );
    }

    // HTML content
    if (contentType === 'text/html' && typeof content === 'string') {
      return (
        <div className={styles.htmlContent}>
          <iframe 
            srcDoc={content}
            className={styles.htmlPreview}
            sandbox="allow-scripts"
            title="HTML Inscription"
          />
        </div>
      );
    }

    // JSON content
    if (contentType === 'application/json') {
      try {
        const jsonContent = typeof content === 'string' ? JSON.parse(content) : content;
        return (
          <div className={styles.jsonContent}>
            <pre className={styles.jsonPreview}>
              {JSON.stringify(jsonContent, null, 2).substring(0, 300)}
              {JSON.stringify(jsonContent, null, 2).length > 300 ? '...' : ''}
            </pre>
          </div>
        );
      } catch (e) {
        return (
          <div className={styles.contentError}>
            <span>Invalid JSON content</span>
          </div>
        );
      }
    }

    // SVG content
    if (contentType === 'image/svg+xml' && typeof content === 'string') {
      return (
        <div className={styles.svgContent}>
          <div 
            className={styles.svgPreview}
            dangerouslySetInnerHTML={{ __html: content }}
          />
        </div>
      );
    }

    // Other content types
    return (
      <div className={styles.genericContent}>
        <div className={styles.contentTypeIcon}>
          📄
        </div>
        <span className={styles.contentTypeLabel}>
          {contentType}
        </span>
        <span className={styles.contentSize}>
          {inscription.contentLength || inscription.size} bytes
        </span>
      </div>
    );
  };

  return (
    <div className={styles.inscriptionCard}>
      {/* Content Preview */}
      <div className={styles.contentPreview}>
        {renderContent()}
        
        {/* Content Type Badge */}
        <div className={styles.contentTypeBadge}>
          {inscription.contentType}
        </div>
        
        {/* Verified Badge */}
        {inscription.verified && (
          <div className={styles.verifiedBadge}>
            Verified
          </div>
        )}
      </div>

      {/* Inscription Info */}
      <div className={styles.inscriptionInfo}>
        <div className={styles.inscriptionHeader}>
          <h3 className={styles.title}>
            {inscription.contentHash ? 
              `Inscription ${inscription.contentHash.substring(0, 8)}...` : 
              inscription.title || `Inscription #${inscription.inscriptionNumber || 'N/A'}`
            }
          </h3>
          {inscription.inscriptionNumber && (
            <span className={styles.inscriptionNumber}>
              #{inscription.inscriptionNumber}
            </span>
          )}
        </div>

        {inscription.description && (
          <p className={styles.description}>
            {inscription.description}
          </p>
        )}

        {/* Tags */}
        {inscription.tags && inscription.tags.length > 0 && (
          <div className={styles.tags}>
            {inscription.tags.slice(0, 3).map((tag, index) => (
              <span key={index} className={styles.tag}>
                {tag}
              </span>
            ))}
            {inscription.tags.length > 3 && (
              <span className={styles.tag}>+{inscription.tags.length - 3}</span>
            )}
          </div>
        )}

        {/* Stats */}
        <div className={styles.stats}>
          <span className={styles.stat}>
            📏 {inscription.size || inscription.contentLength || 0} bytes
          </span>
          {inscription.royaltyPercentage !== undefined && (
            <span className={styles.stat}>
              💎 {inscription.royaltyPercentage}% royalty
            </span>
          )}
          {inscription.createdAt && (
            <span className={styles.stat}>
              📅 {new Date(inscription.createdAt).toLocaleDateString()}
            </span>
          )}
        </div>

        {/* Owner Info */}
        <div className={styles.ownerInfo}>
          <span className={styles.ownerLabel}>Owner:</span>
          <span className={styles.ownerAddress}>
            {(inscription.creator || inscription.ownerAddress)?.slice(0, 4)}...{(inscription.creator || inscription.ownerAddress)?.slice(-4)}
          </span>
        </div>

        {/* Price and Actions */}
        {inscription.isListed ? (
          <div className={styles.priceSection}>
            <div className={styles.price}>
              <span className={styles.priceAmount}>
                {inscription.price} {inscription.currency || 'SOL'}
              </span>
              <span className={styles.priceUsd}>
                ≈ ${(inscription.price * 20).toFixed(2)} USD
              </span>
            </div>

            <div className={styles.actions}>
              {!isOwner ? (
                <>
                  <button 
                    className={styles.buyButton}
                    onClick={() => onBuy && onBuy(inscription)}
                  >
                    Buy Now
                  </button>
                  <button 
                    className={styles.cartButton}
                    onClick={handleAddToCart}
                  >
                    Add to Cart
                  </button>
                </>
              ) : (
                <button 
                  className={styles.unlistButton}
                  onClick={() => onList && onList(inscription, false)}
                >
                  Unlist
                </button>
              )}
            </div>
          </div>
        ) : (
          <>
            {isOwner && showOwnerActions && (
              <div className={styles.actions}>
                <button 
                  className={styles.listButton}
                  onClick={() => onList && onList(inscription, true)}
                >
                  List for Sale
                </button>
              </div>
            )}
            {!isOwner && (
              <div className={styles.notListed}>
                Not for sale
              </div>
            )}
          </>
        )}

        {/* Royalty Info */}
        {inscription.royaltyPercentage > 0 && (
          <div className={styles.royaltyInfo}>
            <span className={styles.royaltyLabel}>
              Royalty: {inscription.royaltyPercentage}%
            </span>
          </div>
        )}
      </div>
    </div>
  );
}