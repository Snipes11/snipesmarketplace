// components/Sidebar.js
"use client";
import styles from "../styles/Sidebar.module.css";
import Link from "next/link";
import { useState } from "react";
import { useWallet } from "@solana/wallet-adapter-react";
import { WalletMultiButton } from "@solana/wallet-adapter-react-ui";
import { useSettings } from "../contexts/SettingsContext";
import { getTranslation } from "../utils/translations";

const MENU = [
  { href: "/", key: "home", icon: "home", featured: true },
  
  // Core Programs Section
  { href: "/marketplace", key: "marketplace", icon: "marketplace", featured: true, badge: "Live" },
  
  { href: "/explore", key: "explore", icon: "search" },
  { href: "/inscriptions", key: "inscriptions", icon: "inscriptions" },
  { href: "/create-inscription", key: "createInscription", icon: "create" },
  { href: "/mint", key: "mint", icon: "plus" },
  { href: "/ai-mint", key: "aiMint", icon: "robot" },
  
  // Trading Section
  { href: "/bot-dashboard", key: "botDashboard", icon: "bot", featured: true, badge: "New" },
  { href: "/wallet-manager", key: "wallet", icon: "wallet", featured: true, badge: "Pro" },
  
  // Gaming Section
  { href: "/snp-arena", key: "snpArena", icon: "battle", featured: true, badge: "Live" },
  
  { href: "/activity", key: "activity", icon: "activity" },
  { href: "/profile", key: "profile", icon: "user" },
  { href: "/tokens", key: "tokens", icon: "token" },
  { href: "/collections", key: "collections", icon: "collections" },
  { href: "/settings", key: "settings", icon: "settings" },
  { href: "/support", key: "support", icon: "support" },
];

function Icon({ name }) {
  switch (name) {
    case "home":
      return <svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" strokeWidth="1.8" fill="none"><path d="M3 11.5L12 4l9 7.5"/><path d="M5 21h14a1 1 0 0 0 1-1v-8.5"/></svg>;
    case "search":
      return <svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" strokeWidth="1.8" fill="none"><circle cx="11" cy="11" r="6"/><path d="M21 21l-4.35-4.35"/></svg>;
    case "marketplace":
      return <svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" strokeWidth="1.8" fill="none"><path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>;
    case "inscriptions":
      return <svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" strokeWidth="1.8" fill="none"><rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 8h8"/><path d="M8 12h8"/><path d="M8 16h6"/></svg>;
    case "create":
      return <svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" strokeWidth="1.8" fill="none"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14,2 14,8 20,8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10,9 9,9 8,9"/></svg>;
    case "plus":
      return <svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" strokeWidth="1.8" fill="none"><path d="M12 5v14M5 12h14"/></svg>;
    case "robot":
      return <svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" strokeWidth="1.8" fill="none"><rect x="3" y="11" width="8" height="10" rx="2"/><circle cx="7" cy="9" r="1"/><path d="M14 8V6a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v2"/><path d="M15 12v7a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2v-7a2 2 0 0 0-2-2h-2a2 2 0 0 0-2 2z"/></svg>;
    case "bot":
      return <svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" strokeWidth="1.8" fill="none"><path d="M12 8V4m0 0H8m4 0h4"/><rect x="4" y="8" width="16" height="12" rx="2"/><circle cx="9" cy="13" r="1"/><circle cx="15" cy="13" r="1"/><path d="M9 17h6"/></svg>;
    case "wallet":
      return <svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" strokeWidth="1.8" fill="none"><path d="M21 12V7H5a2 2 0 0 1 0-4h14v4"/><path d="M3 5v14a2 2 0 0 0 2 2h16v-5"/><path d="M18 12h.01"/></svg>;
    case "battle":
      return <svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" strokeWidth="1.8" fill="none"><path d="M14.5 12.5L21 6l-7-7-6.5 6.5M14.5 12.5L12 15l-3-3M14.5 12.5L10 8M3 21l3-3M16 8l2 2"/></svg>;
    case "treasure":
      return <svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" strokeWidth="1.8" fill="none"><rect x="2" y="8" width="20" height="12" rx="2"/><path d="M6 8V6c0-1.1.9-2 2-2h8c1.1 0 2 .9 2 2v2"/><circle cx="12" cy="14" r="2"/></svg>;
    case "craft":
      return <svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" strokeWidth="1.8" fill="none"><path d="M12.5 21.5a.5.5 0 0 1-.5-.5v-7.5a.5.5 0 0 1 .146-.354l6.5-6.5a.5.5 0 0 1 .708 0l2 2a.5.5 0 0 1 0 .708l-6.5 6.5a.5.5 0 0 1-.354.146z"/><path d="M8 12L3 7l1-1 5 5z"/><path d="M17 8l3-3-1-1-3 3z"/></svg>;
    case "activity":
      return <svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" strokeWidth="1.8" fill="none"><path d="M3 12h3l3-8 4 16 3-8h4"/></svg>;
    case "user":
      return <svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" strokeWidth="1.8" fill="none"><circle cx="12" cy="8" r="3"/><path d="M5.5 19a6.5 6.5 0 0 1 13 0"/></svg>;
    case "token":
      return <svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" strokeWidth="1.8" fill="none"><circle cx="12" cy="12" r="8"/><path d="M8 12h8"/></svg>;
    case "collections":
      return <svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" strokeWidth="1.8" fill="none"><rect x="3" y="4" width="7" height="7"/><rect x="14" y="4" width="7" height="7"/><rect x="3" y="13" width="7" height="7"/></svg>;
    case "settings":
      return <svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" strokeWidth="1.8" fill="none"><path d="M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06A2 2 0 0 1 7.5 2.5l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V2a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h.09a1.65 1.65 0 0 0 1.82-.33l.06-.06A2 2 0 0 1 21.5 7.5l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c0 .6.35 1.16.91 1.4z"/></svg>;
    case "support":
      return <svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" strokeWidth="1.8" fill="none"><path d="M22 12c0 5-4 9-9 9-1.9 0-3.6-.6-4.9-1.6L2 21l1.6-5.1C2.6 13.6 2 11.9 2 10c0-5 4-9 9-9s9 4 9 9z"/><path d="M12 8v4"/><circle cx="12" cy="16" r="1"/></svg>;
    case "wallet":
      return <svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" strokeWidth="1.8" fill="none"><rect x="1" y="3" width="15" height="13"/><path d="M16 8h4a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2h-4"/><circle cx="18" cy="12" r="1"/></svg>;
    default:
      return null;
  }
}

export default function Sidebar({ collapsed = false, setCollapsed = () => {} }) {
  const { connected, disconnect } = useWallet();
  const [showWalletModal, setShowWalletModal] = useState(false);
  const { settings } = useSettings();
  const t = (key) => getTranslation(key, settings.language);

  function toggleCollapse() {
    setCollapsed((c) => !c);
  }

  const handleLogin = () => {
    setShowWalletModal(true);
  };

  const handleLogout = () => {
    if (connected) {
      disconnect();
    }
    // Add any additional logout logic here (clear local storage, etc.)
    console.log('User logged out');
  };

  const closeWalletModal = () => {
    setShowWalletModal(false);
  };

  return (
    <>
      {/* Desktop */}
      <aside className={`${styles.sidebar} ${collapsed ? styles.collapsed : ""}`}>
        <div className={styles.header}>
          <div className={styles.brandWrap}>
            <div className={styles.logoSm}>
              <img src="/assets/snipes.png" alt="Snipes Logo" className={styles.logoImg} />
            </div>
            {!collapsed && <div className={styles.brand}>Snipes</div>}
          </div>

          <button className={styles.collapseBtn} onClick={toggleCollapse} aria-label="Collapse sidebar">
            {collapsed ? (
              <svg width="18" height="18" viewBox="0 0 24 24"><path d="M9 6l6 6-6 6" stroke="currentColor" strokeWidth="2" fill="none" /></svg>
            ) : (
              <svg width="18" height="18" viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6" stroke="currentColor" strokeWidth="2" fill="none" /></svg>
            )}
          </button>
        </div>

        <nav className={styles.nav}>
          {MENU.map((m, index) => {
            // Add section headers
            const showGamingHeader = m.isGaming && (index === 0 || !MENU[index - 1]?.isGaming);
            
            return (
              <div key={m.href}>
                {showGamingHeader && !collapsed && (
                  <div className={styles.sectionHeader}>
                    <span className={styles.sectionTitle}>Gaming</span>
                  </div>
                )}
                <Link href={m.href} className={`${styles.item} ${m.isGaming ? styles.gamingItem : ''} ${m.featured ? styles.featuredItem : ''}`} title={collapsed ? t(m.key) : undefined}>
                  <span className={styles.icon}><Icon name={m.icon} /></span>
                  {!collapsed && (
                    <span className={styles.labelContainer}>
                      <span className={styles.label}>{t(m.key)}</span>
                      {m.badge && <span className={styles.badge}>{m.badge}</span>}
                    </span>
                  )}
                </Link>
              </div>
            );
          })}
        </nav>

        {/* Login/Logout Section at Bottom */}
        <div className={styles.authSection}>
          {connected ? (
            <button 
              onClick={handleLogout}
              className={styles.logoutBtn}
              title="Logout"
            >
              <span className={styles.icon}>
                <svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" strokeWidth="1.8" fill="none">
                  <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9"/>
                </svg>
              </span>
            </button>
          ) : (
            <button 
              onClick={handleLogin}
              className={styles.loginBtn}
              title="Login"
            >
              <span className={styles.icon}>
                <svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" strokeWidth="1.8" fill="none">
                  <path d="M15 3h4a2 2 0 012 2v14a2 2 0 01-2 2h-4M10 17l5-5-5-5M21 12H3"/>
                </svg>
              </span>
            </button>
          )}
        </div>

        {/* Social Media Icons */}
        <div className={styles.socialSection}>

          <a href="https://discord.gg/StGesQpz" target="_blank" rel="noopener noreferrer" className={styles.socialIcon} title="Discord">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
              <path d="M20.317 4.37a19.791 19.791 0 00-4.885-1.515.074.074 0 00-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 00-5.487 0 12.64 12.64 0 00-.617-1.25.077.077 0 00-.079-.037A19.736 19.736 0 003.677 4.37a.07.07 0 00-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 00.031.057 19.9 19.9 0 005.993 3.03.078.078 0 00.084-.028 14.09 14.09 0 001.226-1.994.076.076 0 00-.041-.106 13.107 13.107 0 01-1.872-.892.077.077 0 01-.008-.128 10.2 10.2 0 00.372-.292.074.074 0 01.077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 01.078.01c.12.098.246.198.373.292a.077.077 0 01-.006.127 12.299 12.299 0 01-1.873.892.077.077 0 00-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 00.084.028 19.839 19.839 0 006.002-3.03.077.077 0 00.032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 00-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z"/>
            </svg>
          </a>
          <a href="https://t.me/+Swljbj9haOthZjA0" target="_blank" rel="noopener noreferrer" className={styles.socialIcon} title="Telegram">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
              <path d="M11.944 0A12 12 0 000 12a12 12 0 0012 12 12 12 0 0012-12A12 12 0 0011.944 0zM4.5 12.5l13-4.5L12 13.5l-2.5 4.5-5-5.5z"/>
            </svg>
          </a>
          <a href="https://x.com/snipesdcampbot?s=21" target="_blank" rel="noopener noreferrer" className={styles.socialIcon} title="X (Twitter)">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
              <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
            </svg>
          </a>
        </div>

        {/* Wallet Connect Modal */}
        {showWalletModal && (
          <div className={styles.walletModalOverlay} onClick={closeWalletModal}>
            <div className={styles.walletModal} onClick={(e) => e.stopPropagation()}>
              <div className={styles.walletModalHeader}>
                <h3>Connect Wallet</h3>
                <button onClick={closeWalletModal} className={styles.closeModalBtn}>
                  <svg width="20" height="20" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" fill="none">
                    <line x1="18" y1="6" x2="6" y2="18"/>
                    <line x1="6" y1="6" x2="18" y2="18"/>
                  </svg>
                </button>
              </div>
              <div className={styles.walletModalContent}>
                <p>Choose a wallet to connect to Snipes Marketplace</p>
                <WalletMultiButton className={styles.walletConnectBtn} />
              </div>
            </div>
          </div>
        )}
      </aside>
    </>
  );
}