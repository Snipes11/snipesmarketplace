// utils/solanaNetwork.js
import { clusterApiUrl, Connection } from "@solana/web3.js";

export function getSolanaConnection(network = "mainnet-beta") {
  return new Connection(clusterApiUrl(network));
}