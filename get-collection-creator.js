// Script to find your NFT collection creator address
import { Connection, PublicKey } from '@solana/web3.js';
import { Metaplex } from '@metaplex-foundation/js';

// Replace with your RPC endpoint
const connection = new Connection('https://api.mainnet-beta.solana.com'); // or devnet
const metaplex = Metaplex.make(connection);

async function getCollectionCreator(nftMintAddress) {
  try {
    console.log('Fetching NFT metadata for:', nftMintAddress);
    
    // Get NFT metadata
    const nft = await metaplex.nfts().findByMint({ mintAddress: new PublicKey(nftMintAddress) });
    
    console.log('\n=== NFT DETAILS ===');
    console.log('Name:', nft.name);
    console.log('Symbol:', nft.symbol);
    console.log('Update Authority:', nft.updateAuthorityAddress.toString());
    
    // The update authority is usually the collection creator
    console.log('\n=== COLLECTION CREATOR ===');
    console.log('Creator Address:', nft.updateAuthorityAddress.toString());
    
    // Check if there's a collection field
    if (nft.collection) {
      console.log('Collection Address:', nft.collection.address.toString());
      console.log('Collection Verified:', nft.collection.verified);
    }
    
    // Check creators array
    if (nft.creators && nft.creators.length > 0) {
      console.log('\n=== ALL CREATORS ===');
      nft.creators.forEach((creator, index) => {
        console.log(`Creator ${index + 1}:`, creator.address.toString(), `(${creator.share}%)`);
      });
      
      // Usually the first creator with 100% or highest share is the main creator
      const mainCreator = nft.creators.find(c => c.share === 100) || nft.creators[0];
      console.log('\nMain Creator (use this):', mainCreator.address.toString());
    }
    
    return nft.updateAuthorityAddress.toString();
    
  } catch (error) {
    console.error('Error fetching NFT metadata:', error);
    throw error;
  }
}

// USAGE: Replace with one of your NFT mint addresses
const YOUR_NFT_MINT = 'YourNFTMintAddressHere'; // Replace with actual NFT mint

// Uncomment to run:
// getCollectionCreator(YOUR_NFT_MINT)
//   .then(creator => {
//     console.log('\n🎯 USE THIS ADDRESS IN YOUR PROGRAM:', creator);
//   })
//   .catch(console.error);

export { getCollectionCreator };