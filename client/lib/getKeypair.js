import { Keypair } from '@solana/web3.js';
import fs from 'fs';
import path from 'path';

export function getKeypairFromEnvironment() {
  // Try to get keypair from environment variable (base58 encoded)
  const privateKeyEnv = process.env.SOLANA_PRIVATE_KEY;
  
  if (privateKeyEnv) {
    try {
      // If it's a JSON array (common format)
      if (privateKeyEnv.startsWith('[')) {
        const secretKey = Uint8Array.from(JSON.parse(privateKeyEnv));
        return Keypair.fromSecretKey(secretKey);
      }
      
      // If it's base58 encoded
      const { decode } = require('bs58');
      const secretKey = decode(privateKeyEnv);
      return Keypair.fromSecretKey(secretKey);
    } catch (error) {
      console.error('Error parsing private key from environment:', error);
    }
  }

  // Fallback: Try to read from file (development only)
  try {
    const keyfilePath = path.join(process.cwd(), 'keypair.json');
    if (fs.existsSync(keyfilePath)) {
      const secretKeyString = fs.readFileSync(keyfilePath, 'utf8');
      const secretKey = Uint8Array.from(JSON.parse(secretKeyString));
      return Keypair.fromSecretKey(secretKey);
    }
  } catch (error) {
    console.error('Error reading keypair file:', error);
  }

  // Final fallback: generate a random keypair (not recommended for production)
  console.warn('No private key found in environment or file, generating random keypair');
  return Keypair.generate();
}

export default getKeypairFromEnvironment;