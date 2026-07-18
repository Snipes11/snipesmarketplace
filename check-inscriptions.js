const { Connection, PublicKey } = require('@solana/web3.js');

const connection = new Connection('https://api.devnet.solana.com', 'confirmed');
const PROGRAM_ID = new PublicKey('bnKEnMnBa5SYqCJWFVZcfv3MxWf6LkdpRHogvUHh5Ge');

async function checkInscriptions() {
  try {
    console.log('Program ID:', PROGRAM_ID.toString());
    console.log('Fetching all accounts owned by program...\n');
    
    const accounts = await connection.getProgramAccounts(PROGRAM_ID);
    
    console.log(`Found ${accounts.length} total accounts`);
    console.log('-----------------------------------\n');
    
    if (accounts.length === 0) {
      console.log('No accounts found. This could mean:');
      console.log('1. The program has no accounts yet');
      console.log('2. The program ID is incorrect');
      console.log('3. You\'re on the wrong network');
      return;
    }
    
    for (const { pubkey, account } of accounts) {
      console.log('Account:', pubkey.toString());
      console.log('Data length:', account.data.length);
      console.log('Owner:', account.owner.toString());
      console.log('Lamports:', account.lamports);
      
      // Show first 8 bytes (discriminator)
      if (account.data.length >= 8) {
        const discriminator = Array.from(account.data.slice(0, 8));
        console.log('Discriminator:', discriminator);
      }
      
      // Try to decode as inscription (127 bytes)
      if (account.data.length === 127) {
        console.log('-> This looks like an Inscription account (127 bytes)');
        
        try {
          let offset = 8;
          const creator = new PublicKey(account.data.slice(offset, offset + 32));
          offset += 32;
          
          const contentHash = Array.from(account.data.slice(offset, offset + 32))
            .map(b => b.toString(16).padStart(2, '0')).join('');
          offset += 32;
          
          const contentTypeBytes = account.data.slice(offset, offset + 32);
          const contentTypeEnd = contentTypeBytes.indexOf(0);
          const contentType = Buffer.from(
            contentTypeBytes.slice(0, contentTypeEnd === -1 ? 32 : contentTypeEnd)
          ).toString('utf8');
          offset += 32;
          
          const size = account.data.readUInt32LE(offset);
          offset += 4;
          
          const timestamp = Number(account.data.readBigInt64LE(offset));
          offset += 8;
          
          const royalty = account.data.readUInt16LE(offset);
          offset += 2;
          
          const isListed = account.data.readUInt8(offset) !== 0;
          offset += 1;
          
          const price = Number(account.data.readBigUInt64LE(offset));
          
          console.log('   Creator:', creator.toString());
          console.log('   Content Hash:', contentHash.substring(0, 32) + '...');
          console.log('   Content Type:', contentType);
          console.log('   Size:', size, 'bytes');
          console.log('   Timestamp:', new Date(timestamp * 1000).toISOString());
          console.log('   Royalty:', (royalty / 100) + '%');
          console.log('   Is Listed:', isListed);
          console.log('   Price:', (price / 1e9), 'SOL');
        } catch (err) {
          console.log('   Error decoding:', err.message);
        }
      }
      // Try to decode as Marketplace PDA (78 bytes)
      else if (account.data.length === 78) {
        console.log('-> This looks like a Marketplace account (78 bytes)');
      }
      
      console.log('-----------------------------------\n');
    }
  } catch (error) {
    console.error('Error:', error);
  }
}

checkInscriptions();
