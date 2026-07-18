// client/components/WalletConnectModal.js
import { useContext } from "react";
import { MultiWalletContext } from "../pages/_app";
import { ethers } from "ethers";
import * as xrpl from "xrpl";

export default function WalletConnectModal({ onClose }) {
  const { setWalletState } = useContext(MultiWalletContext);

  // Phantom
  const connectPhantom = async () => {
    if (window.solana && window.solana.isPhantom) {
      const resp = await window.solana.connect();
      setWalletState({ type: "phantom", address: resp.publicKey.toString(), provider: window.solana });
      onClose();
    } else {
      alert("Phantom not installed.");
    }
  };

  // MetaMask
  const connectMetaMask = async () => {
    if (window.ethereum) {
      const provider = new ethers.BrowserProvider(window.ethereum);
      const accounts = await provider.send("eth_requestAccounts", []);
      setWalletState({ type: "metamask", address: accounts[0], provider });
      onClose();
    } else {
      alert("MetaMask not installed.");
    }
  };

  // Xaman (XRP)
  const connectXaman = async () => {
    try {
      const client = new xrpl.Client("wss://s.altnet.rippletest.net:51233");
      await client.connect();
      // Normally you’d scan QR in Xaman, here just mock/test
      const wallet = xrpl.Wallet.generate();
      setWalletState({ type: "xaman", address: wallet.address, provider: client });
      onClose();
    } catch (err) {
      console.error(err);
      alert("Xaman connection failed.");
    }
  };

  return (
    <div style={styles.backdrop}>
      <div style={styles.modal}>
        <h2>Connect a Wallet</h2>
        <button onClick={connectPhantom}>Phantom (Solana)</button>
        <button onClick={connectMetaMask}>MetaMask (Ethereum)</button>
        <button onClick={connectXaman}>Xaman (XRP)</button>
        <button onClick={onClose} style={{ marginTop: "10px" }}>Cancel</button>
      </div>
    </div>
  );
}

const styles = {
  backdrop: {
    position: "fixed", top: 0, left: 0, width: "100%", height: "100%",
    background: "rgba(0,0,0,0.5)", display: "flex", justifyContent: "center", alignItems: "center"
  },
  modal: {
    background: "#fff", padding: "20px", borderRadius: "8px", textAlign: "center"
  }
};