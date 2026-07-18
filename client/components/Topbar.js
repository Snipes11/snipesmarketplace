"use client";

import dynamic from "next/dynamic";
import ThemeToggle from "./ThemeToggle";
import { useCart } from "./CartContext";
import { useSidebar } from "../contexts/SidebarContext";
import styles from "../styles/Topbar.module.css";

const WalletMultiButtonDynamic = dynamic(
  () =>
    import("@solana/wallet-adapter-react-ui").then(
      (m) => m.WalletMultiButton
    ),
  { ssr: false }
);

export default function Topbar({
  onSearch = () => {},
  onMint = () => {},
  onCartToggle = () => {},
}) {
  const { getCartItemCount } = useCart();
  const { collapsed } = useSidebar();
  const cartItemCount = getCartItemCount();

  return (
    <header className={`${styles.topbar} ${collapsed ? styles.collapsed : styles.expanded}`}> 
      <div className={styles.topbarContent}>
        {/* LEFT */}
        <div className={styles.left}>
          <h3 className={styles.logo}>SnipesLabs</h3>
        </div>

        {/* CENTER */}
        <input
          className={styles.search}
          placeholder="Search collections, NFTs..."
          onChange={(e) => onSearch(e.target.value)}
        />

        {/* RIGHT */}
        <div className={styles.right}>
          <button
            className={styles.cartButton}
            onClick={onCartToggle}
          >
            🛒
            {cartItemCount > 0 && (
              <span className={styles.badge}>{cartItemCount}</span>
            )}
          </button>

          <WalletMultiButtonDynamic />
          <ThemeToggle />

          <button className={styles.mintButton} onClick={onMint}>
            <span className={styles.mintIcon}>✨</span>
            Mint
          </button>
        </div>
      </div>
    </header>
  );
}
