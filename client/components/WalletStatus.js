"use client";
import { useWallet } from "@solana/wallet-adapter-react";
import styles from "../styles/WalletStatus.module.css";

export default function WalletStatus() {
  const { connected, publicKey, wallet } = useWallet();

  if (!connected) {
    return null;
  }

  return (
    <div className={styles.walletStatus}>
      <div className={styles.walletInfo}>
        <span className={styles.walletName}>
          {wallet?.adapter?.name || "Unknown Wallet"}
        </span>
        <span className={styles.walletAddress}>
          {publicKey?.toString().slice(0, 4)}...{publicKey?.toString().slice(-4)}
        </span>
      </div>
      <div className={styles.connectedIndicator}>
        <span className={styles.connectedDot}></span>
        Connected
      </div>
    </div>
  );
}