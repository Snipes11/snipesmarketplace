// backend/test/run-tests.js
const AINFTFlowTester = require('./ai-nft-flow-test');

console.log('🚀 AI NFT Marketplace Test Suite');
console.log('================================');
console.log('');
console.log('This test suite will validate:');
console.log('1. Backend API health');
console.log('2. AI image generation (DALL-E 3)');
console.log('3. IPFS upload functionality');
console.log('4. Leaderboard API endpoints');
console.log('5. Database operations');
console.log('6. Complete NFT metadata flow');
console.log('');
console.log('⚠️ Make sure your backend server is running on http://localhost:5000');
console.log('⚠️ Ensure you have valid OpenAI and Pinata API keys configured');
console.log('⚠️ MongoDB should be accessible (local or cloud)');
console.log('');

// Wait for user confirmation
const readline = require('readline');
const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

rl.question('Press Enter to start tests (or Ctrl+C to exit)...', async () => {
  rl.close();
  
  console.log('\n🧪 Starting tests...\n');
  
  const tester = new AINFTFlowTester();
  await tester.runAllTests();
  
  console.log('\n✨ Test suite completed!');
  process.exit(0);
});