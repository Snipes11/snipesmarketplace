// Script to find collection creator from your marketplace listings
const { Connection, PublicKey } = require('@solana/web3.js');
const { Program, AnchorProvider } = require('@coral-xyz/anchor');
const nftMarketplaceIdl = require('./client/idl/nft_marketplace.json');

const NFT_MARKETPLACE_PROGRAM_ID = new PublicKey('4XjHGsWrcAhj64scByLonsA1kc6SACDxGiYvgrVLk6TJ');
const connection = new Connection('https://api.devnet.solana.com'); // or mainnet-beta

async function getCreatorFromMarketplace() {
  try {
    console.log('🔍 Checking your NFT marketplace for collection creator...');
    
    // Create a dummy provider for read-only operations
    const provider = {
      connection,
      publicKey: null,
    };
    
    // Initialize program
    const program = new Program(nftMarketplaceIdl, NFT_MARKETPLACE_PROGRAM_ID, provider);
    
    // Get all listings from your marketplace
    console.log('📋 Fetching all marketplace listings...');
    const listings = await program.account.listing.all();
    
    if (listings.length === 0) {
      console.log('❌ No listings found on your marketplace');
      return null;
    }
    
    console.log(`✅ Found ${listings.length} listings on your marketplace`);
    
    // Get metadata for the first few NFTs to find creator
    for (let i = 0; i < Math.min(listings.length, 3); i++) {
      const listing = listings[i];
      const nftMint = listing.account.nftMint;
      
      console.log(`\n🎯 Checking NFT #${i + 1}: ${nftMint.toString()}`);
      
      try {
        // Get metadata PDA
        const [metadataPda] = PublicKey.findProgramAddressSync(
          [
            Buffer.from('metadata'),
            new PublicKey('metaqbxxUerdq28cj1RbAWkYQm3ybzjb6a8bt518x1s').toBuffer(),
            nftMint.toBuffer()
          ],
          new PublicKey('metaqbxxUerdq28cj1RbAWkYQm3ybzjb6a8bt518x1s')
        );
        
        // Fetch metadata account
        const accountInfo = await connection.getAccountInfo(metadataPda);
        if (accountInfo) {
          // Parse basic metadata (simplified)
          console.log('   ✅ NFT has metadata');
          console.log('   📄 Metadata PDA:', metadataPda.toString());
          
          // The update authority is usually at a specific offset in the metadata
          // For a quick check, let's look at the seller (they might be the creator)
          console.log('   👤 Listed by:', listing.account.seller.toString());
          console.log('   💰 Price:', (listing.account.price / 1000000).toFixed(2), 'SNP');
          
          // Check if this seller appears in multiple listings (likely the creator)
          const sellerListings = listings.filter(l => 
            l.account.seller.toString() === listing.account.seller.toString()
          );
          console.log(`   📊 This seller has ${sellerListings.length} listings`);
          
          if (sellerListings.length >= 2) {
            console.log('\n🎯 LIKELY COLLECTION CREATOR FOUND:');
            console.log('   Address:', listing.account.seller.toString());
            console.log('   Reason: Has multiple NFT listings (likely creator selling collection)');
            return listing.account.seller.toString();
          }
        }
      } catch (error) {
        console.log('   ❌ Error checking metadata:', error.message);
      }
    }
    
    // If no obvious creator found, show all unique sellers
    console.log('\n📊 All sellers on your marketplace:');
    const uniqueSellers = [...new Set(listings.map(l => l.account.seller.toString()))];
    uniqueSellers.forEach((seller, index) => {
      const sellerListings = listings.filter(l => l.account.seller.toString() === seller);
      console.log(`   ${index + 1}. ${seller} (${sellerListings.length} listings)`);
    });
    
    // Return the seller with the most listings (likely creator)
    const topSeller = uniqueSellers.reduce((top, seller) => {
      const sellerCount = listings.filter(l => l.account.seller.toString() === seller).length;
      const topCount = listings.filter(l => l.account.seller.toString() === top).length;
      return sellerCount > topCount ? seller : top;
    });
    
    console.log('\n🎯 RECOMMENDED COLLECTION CREATOR:');
    console.log('   Address:', topSeller);
    console.log('   Reason: Has the most listings on your marketplace');
    
    return topSeller;
    
  } catch (error) {
    console.error('❌ Error checking marketplace:', error);
    throw error;
  }
}

// Run the function
getCreatorFromMarketplace()
  .then(creator => {
    if (creator) {
      console.log('\n🚀 UPDATE YOUR PROGRAM WITH THIS ADDRESS:');
      console.log('='.repeat(60));
      console.log('COLLECTION CREATOR:', creator);
      console.log('='.repeat(60));
      console.log('\n📝 Next steps:');
      console.log('1. Copy this address');
      console.log('2. Replace "YourCollectionCreatorAddressHere" in:');
      console.log('   - programe/snp_arena/src/lib.rs (line 17)');
      console.log('   - client/utils/program-service.js (line 16)');
      console.log('3. Redeploy your SNP Arena program');
    } else {
      console.log('\n❌ Could not determine collection creator automatically');
      console.log('💡 Try checking your wallet address if you created the NFTs');
    }
  })
  .catch(console.error);

module.exports = { getCreatorFromMarketplace };