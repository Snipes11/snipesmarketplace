// utils/multiChain.js
import { ethers } from "ethers";
import { Connection, clusterApiUrl } from "@solana/web3.js";
import { xumm } from "xumm-sdk"; // Xaman (XUMM) SDK

// 🔹 Ethereum / EVM chains
export async function getEthereumNetwork() {
  if (!window.ethereum) return null;

  const provider = new ethers.BrowserProvider(window.ethereum);
  const network = await provider.getNetwork();

  return {
    chain: "EVM",
    chainId: "0x" + network.chainId.toString(16),
    name: network.name,
    icon: "🟦", // replace with SVG later
  };
}

export async function switchEthereumNetwork(chainId = "0x1") {
  if (!window.ethereum) return false;

  try {
    await window.ethereum.request({
      method: "wallet_switchEthereumChain",
      params: [{ chainId }],
    });
    return true;
  } catch (e) {
    console.error("Switch error:", e);
    return false;
  }
}

// 🔹 Solana
export async function getSolanaNetwork() {
  try {
    const connection = new Connection(clusterApiUrl("mainnet-beta"), "confirmed");
    const version = await connection.getVersion();

    return {
      chain: "Solana",
      cluster: "mainnet-beta",
      name: "Solana",
      version,
      icon: "☀", // or Solana logo SVG
    };
  } catch (e) {
    console.error("Solana error:", e);
    return null;
  }
}

// 🔹 XRP (via Xaman/XUMM SDK)
export async function getXrpNetwork() {
  try {
    // Requires you to configure your XUMM API keys
    const xummClient = new xumm(process.env.NEXT_PUBLIC_XUMM_API_KEY);
    const pong = await xummClient.ping();

    return {
      chain: "XRP",
      name: "XRP Ledger",
      cluster: pong.applicationuuidv4 ? "mainnet" : "testnet",
      icon: "💠", // replace with XRP logo SVG
    };
  } catch (e) {
    console.error("XRP error:", e);
    return null;
  }
}

// 🔹 Unified fetcher
export async function getNetworkStatus(chain = "EVM") {
  switch (chain) {
    case "EVM":
      return await getEthereumNetwork();
    case "Solana":
      return await getSolanaNetwork();
    case "XRP":
      return await getXrpNetwork();
    default:
      return null;
  }
}