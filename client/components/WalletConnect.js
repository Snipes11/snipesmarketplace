// client/components/WalletConnect.js
"use client";
import { useState } from "react";

export default function WalletConnect() {
  const [wallet, setWallet] = useState(null);

  const connectWallet = async (type) => {
    if (type === "solana") {
      const provider = window?.phantom?.solana;
      if (provider) {
        const resp = await provider.connect();
        setWallet(resp.publicKey.toString());
      }
    } else if (type === "ethereum") {
      if (window.ethereum) {
        const accounts = await window.ethereum.request({ method: "eth_requestAccounts" });
        setWallet(accounts[0]);
      }
    } else if (type === "xrp") {
      alert("Xaman Wallet integration coming soon!");
      // TODO: integrate xrpl.js + Xaman
    }
  };

  return (
    <div>
      {!wallet ? (
        <>
          <button onClick={() => connectWallet("solana")}>Connect Solana</button>
          <button onClick={() => connectWallet("ethereum")}>Connect Ethereum</button>
          <button onClick={() => connectWallet("xrp")}>Connect XRP</button>
        </>
      ) : (
        <span>Connected: {wallet.slice(0, 6)}...{wallet.slice(-4)}</span>
      )}
    </div>
  );
}

