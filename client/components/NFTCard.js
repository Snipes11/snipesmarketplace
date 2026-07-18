import { useState } from 'react';
import { useCart } from './CartContext';
import styles from '../styles/NFTCard.module.css';

export default function NFTCard({ 
  nft, 
  name, 
  image, 
  price, 
  creator, 
  collection, 
  views, 
  likes, 
  isAuction, 
  auctionEnd, 
  onAddToCart, 
  showAddToCart = true 
}) {
  const { addToCart, removeFromCart, isInCart } = useCart();
  const [isHovered, setIsHovered] = useState(false);

  // Support both nft object and individual props
  const nftData = nft || {
    name,
    image,
    price,
    creator,
    collection,
    views,
    likes,
    isAuction,
    auctionEnd
  };

  const handleCartAction = () => {
    if (onAddToCart) {
      onAddToCart();
    } else if (nft) {
      if (isInCart(nft.id)) {
        removeFromCart(nft.id);
      } else {
        addToCart({
          id: nft.id || nft.mint || nft.address,
          name: nft.name || nft.title || 'Untitled NFT',
          image: nft.image || nft.image_url || nft.media,
          price: nft.price || '0.01',
          collection: nft.collection || nft.symbol || 'Unknown',
          description: nft.description || ''
        });
      }
    }
  };

  const inCart = nft ? isInCart(nft.id || nft.mint || nft.address) : false;

  return (
    <div 
      className={styles.nftCard}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <div className={styles.imageContainer}>
        <img 
          src={nftData.image || nft?.image_url || nft?.media || '/placeholder.png'} 
          alt={nftData.name || nft?.title || 'NFT'} 
          className={styles.nftImage}
        />
        
        {/* Auction badge */}
        {nftData.isAuction && (
          <div className={styles.auctionBadge}>
            <span>AUCTION</span>
            {nftData.auctionEnd && (
              <div className={styles.auctionTime}>
                Ends {new Date(nftData.auctionEnd).toLocaleDateString()}
              </div>
            )}
          </div>
        )}
        
        {/* Overlay actions - shown on hover */}
        {showAddToCart && (
          <div className={`${styles.overlay} ${isHovered ? styles.visible : ''}`}>
            <button
              className={`${styles.cartBtn} ${inCart ? styles.inCart : ''}`}
              onClick={handleCartAction}
              title={inCart ? 'Remove from cart' : 'Add to cart'}
            >
              {inCart ? (
                <>
                  <span>VERIFIED</span>
                  In Cart
                </>
              ) : (
                <>
                  <span>CART</span>
                  Add to Cart
                </>
              )}
            </button>
            
            <button className={styles.quickBuyBtn}>
              Quick Buy
            </button>
          </div>
        )}
      </div>

      <div className={styles.nftInfo}>
        <h3 className={styles.nftName}>
          {nftData.name || nft?.title || 'Untitled NFT'}
        </h3>
        
        <p className={styles.nftCollection}>
          {nftData.collection || nft?.symbol || 'Unknown Collection'}
        </p>

        {nftData.creator && (
          <p className={styles.nftCreator}>
            by {nftData.creator}
          </p>
        )}
        
        <div className={styles.priceSection}>
          <span className={styles.priceLabel}>Price</span>
          <span className={styles.price}>
            {nftData.price || nft?.price || '0.01'} {nftData.currency || 'SOL'}
          </span>
        </div>

        {/* Mobile cart button - always visible on mobile */}
        {showAddToCart && (
          <div className={styles.mobileActions}>
            <button
              className={`${styles.mobileCartBtn} ${inCart ? styles.inCart : ''}`}
              onClick={handleCartAction}
            >
              {inCart ? 'In Cart' : 'Add to Cart'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}