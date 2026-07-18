// utils/program-config.js
import { PublicKey } from '@solana/web3.js';

// Program Configuration
export const PROGRAM_CONFIG = {
  // Deployed Program IDs
  NFT_MARKETPLACE_PROGRAM_ID: new PublicKey('4XjHGsWrcAhj64scByLonsA1kc6SACDxGiYvgrVLk6TJ'),
  SNP_ARENA_PROGRAM_ID: new PublicKey('DpJnGz6GJXKpX2kPAn92Vd8qAebWbJMseUqALN2GtaMT'),
  
  // Token Configuration
  SNIPES_TOKEN_MINT: new PublicKey('CuieVDEDtLo7FypA9SbLM9saXFdb1dsshEkyErMqkRQq'),
  ADMIN_WALLET: new PublicKey('FQR4mZbcqUeZKqHmvj5wsHhCQNeFuKomjh4vtSmJGvdH'),
  
  // Arena Constants
  DECIMALS: 1_000_000,
  ENTRY_FEE: 10 * 1_000_000, // 10 SNP
  MIN_STAKE: 75 * 1_000_000, // 75 SNP
  
  // Marketplace Constants
  PLATFORM_FEE_PERCENT: 1.5, // 1.5%
  CREATOR_ROYALTY_PERCENT: 5.0, // 5%
  SNIPES_DISCOUNT_PERCENT: 0.5, // 0.5% discount for SNIPES holders
  
  // Network Configuration
  CLUSTER: 'devnet',
  RPC_ENDPOINT: process.env.NEXT_PUBLIC_RPC_ENDPOINT || 'https://api.devnet.solana.com'
};

export default PROGRAM_CONFIG;