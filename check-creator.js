// Simple script to check your marketplace listings for collection creator
// This version works without installing new dependencies

console.log('🔍 Checking your marketplace for collection creator...');
console.log('');

// Check if you have any listings data
const fs = require('fs');

// Check client/data/listings.json if it exists
try {
  const listingsPath = './client/data/listings.json';
  if (fs.existsSync(listingsPath)) {
    const listingsData = JSON.parse(fs.readFileSync(listingsPath, 'utf8'));
    console.log('📋 Found listings data in client/data/listings.json');
    console.log(`   Total listings: ${listingsData.length}`);
    
    if (listingsData.length > 0) {
      // Group by seller to find who has the most listings
      const sellers = {};
      listingsData.forEach(listing => {
        const seller = listing.seller || listing.creator || listing.owner;
        if (seller) {
          sellers[seller] = (sellers[seller] || 0) + 1;
        }
      });
      
      console.log('\n👥 Sellers found in listings:');
      Object.entries(sellers)
        .sort(([,a], [,b]) => b - a)  // Sort by count desc
        .forEach(([seller, count], index) => {
          console.log(`   ${index + 1}. ${seller} (${count} listings)`);
        });
      
      const topSeller = Object.entries(sellers)
        .sort(([,a], [,b]) => b - a)[0];
      
      if (topSeller) {
        console.log('\n🎯 RECOMMENDED COLLECTION CREATOR:');
        console.log(`   Address: ${topSeller[0]}`);
        console.log(`   Reason: Has ${topSeller[1]} listings (most on marketplace)`);
        
        console.log('\n🚀 USE THIS ADDRESS IN YOUR PROGRAM:');
        console.log('='.repeat(60));
        console.log('COLLECTION CREATOR:', topSeller[0]);
        console.log('='.repeat(60));
      }
    }
  } else {
    console.log('❌ No listings.json found in client/data/');
    console.log('');
    console.log('💡 Alternative ways to find your collection creator:');
    console.log('');
    console.log('1. 🔍 Check Solana Explorer:');
    console.log('   - Go to https://explorer.solana.com');
    console.log('   - Search for one of your NFT mint addresses');
    console.log('   - Look for "Update Authority" in metadata');
    console.log('');
    console.log('2. 👤 Check Your Wallet:');
    console.log('   - If you created the NFTs, use your wallet address');
    console.log('   - Check transaction history for NFT creation');
    console.log('');
    console.log('3. 🎨 Check NFT Marketplace:');
    console.log('   - Look at who listed most of the NFTs');
    console.log('   - That person is likely the creator');
    console.log('');
    console.log('4. ⚡ Quick Test:');
    console.log('   - Use your own wallet address as creator for testing');
    console.log('   - You can always change it later');
  }
  
} catch (error) {
  console.log('❌ Error reading listings:', error.message);
  
  console.log('\n💡 Manual Methods to Find Collection Creator:');
  console.log('');
  console.log('🔸 Method 1: Your Wallet Address');
  console.log('   If you created the NFT collection, use your wallet address');
  console.log('');
  console.log('🔸 Method 2: Solana Explorer');
  console.log('   1. Go to https://explorer.solana.com');
  console.log('   2. Search for any NFT from your collection');
  console.log('   3. Check "Update Authority" field');
  console.log('');
  console.log('🔸 Method 3: NFT Metadata');
  console.log('   1. Find NFT on marketplace/wallet');
  console.log('   2. Check "Created by" or "Collection" info');
  console.log('   3. Use that address as creator');
}

console.log('\n📝 Once you have the creator address:');
console.log('');
console.log('1. Replace "YourCollectionCreatorAddressHere" in:');
console.log('   📄 programe/snp_arena/src/lib.rs (line 17)');
console.log('   📄 client/utils/program-service.js (line 16)');
console.log('');
console.log('2. Redeploy your SNP Arena program');
console.log('3. Test NFT battles with your collection!');