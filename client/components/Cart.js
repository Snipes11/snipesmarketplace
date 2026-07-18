import { useState } from 'react';
import { useCart } from './CartContext';
import { useWallet } from '@solana/wallet-adapter-react';
import styles from '../styles/Cart.module.css';

export default function Cart({ isOpen, onClose }) {
  const { cart, removeFromCart, updateQuantity, clearCart, getCartTotal } = useCart();
  const { connected, publicKey } = useWallet();
  const [isCheckingOut, setIsCheckingOut] = useState(false);

  const handleCheckout = async () => {
    if (!connected || !publicKey) {
      alert('Please connect your wallet to checkout');
      return;
    }

    if (cart.items.length === 0) {
      alert('Your cart is empty');
      return;
    }

    setIsCheckingOut(true);
    
    try {
      // Here you would implement the actual purchase logic
      // For now, we'll simulate a purchase
      console.log('Processing checkout for items:', cart.items);
      console.log('Total price:', getCartTotal(), 'SOL');
      
      // Simulate API call delay
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      // Clear cart after successful purchase
      clearCart();
      alert('Purchase successful! NFTs will be transferred to your wallet.');
      onClose();
      
    } catch (error) {
      console.error('Checkout error:', error);
      alert('Purchase failed. Please try again.');
    } finally {
      setIsCheckingOut(false);
    }
  };

  const formatPrice = (price) => {
    return parseFloat(price || 0).toFixed(4);
  };

  if (!isOpen) return null;

  return (
    <div className={styles.cartOverlay} onClick={onClose}>
      <div className={styles.cartSidebar} onClick={(e) => e.stopPropagation()}>
        {/* Cart Header */}
        <div className={styles.cartHeader}>
          <h2>Shopping Cart</h2>
          <button className={styles.closeBtn} onClick={onClose}>
            ×
          </button>
        </div>

        {/* Cart Content */}
        <div className={styles.cartContent}>
          {cart.items.length === 0 ? (
            <div className={styles.emptyCart}>
              <div className={styles.emptyIcon}>CART</div>
              <h3>Your cart is empty</h3>
              <p>Add some NFTs to get started</p>
            </div>
          ) : (
            <>
              {/* Cart Items */}
              <div className={styles.cartItems}>
                {cart.items.map((item) => (
                  <div key={item.id} className={styles.cartItem}>
                    <div className={styles.itemImage}>
                      {item.image ? (
                        <img src={item.image} alt={item.name} />
                      ) : (
                        <div className={styles.imagePlaceholder}>NFT</div>
                      )}
                    </div>
                    
                    <div className={styles.itemDetails}>
                      <h4>{item.name}</h4>
                      <p className={styles.itemCollection}>
                        {item.collection || 'Unknown Collection'}
                      </p>
                      <p className={styles.itemPrice}>
                        {formatPrice(item.price)} SOL
                      </p>
                    </div>

                    <div className={styles.itemActions}>
                      <button
                        className={styles.removeBtn}
                        onClick={() => removeFromCart(item.id)}
                        title="Remove from cart"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Cart Summary */}
              <div className={styles.cartSummary}>
                <div className={styles.summaryRow}>
                  <span>Items ({cart.totalItems})</span>
                  <span>{formatPrice(getCartTotal())} SOL</span>
                </div>
                <div className={styles.summaryRow}>
                  <span>Marketplace Fee (1.5%)</span>
                  <span>{formatPrice(getCartTotal() * 0.015)} SOL</span>
                </div>
                <div className={styles.summaryDivider}></div>
                <div className={`${styles.summaryRow} ${styles.total}`}>
                  <span>Total</span>
                  <span>{formatPrice(getCartTotal() * 1.015)} SOL</span>
                </div>
              </div>

              {/* Cart Actions */}
              <div className={styles.cartActions}>
                <button 
                  className={styles.clearBtn}
                  onClick={clearCart}
                  disabled={isCheckingOut}
                >
                  Clear Cart
                </button>
                <button 
                  className={styles.checkoutBtn}
                  onClick={handleCheckout}
                  disabled={isCheckingOut || !connected}
                >
                  {isCheckingOut ? (
                    <>
                      <span className={styles.spinner}></span>
                      Processing...
                    </>
                  ) : (
                    <>
                      Secure Checkout ({formatPrice(getCartTotal() * 1.015)} SOL)
                    </>
                  )}
                </button>
              </div>

              {!connected && (
                <div className={styles.walletWarning}>
                  Connect your wallet to checkout
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}