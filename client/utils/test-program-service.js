// Test program-service.js initialization
// test-program-service.js

import { Connection, PublicKey } from '@solana/web3.js';
import ProgramService from './program-service.js';

// Mock wallet for testing
const mockWallet = {
  publicKey: new PublicKey('11111111111111111111111111111111'),
  signTransaction: async (tx) => tx,
  signAllTransactions: async (txs) => txs
};

async function testProgramService() {
  console.log('🧪 Testing ProgramService initialization...');
  
  try {
    const connection = new Connection('https://api.devnet.solana.com', 'confirmed');
    console.log('✅ Connection created');
    
    const programService = new ProgramService(connection, mockWallet);
    console.log('✅ ProgramService created successfully');
    console.log('Program IDs:', programService.getProgramIds());
    
    console.log('✅ Test passed: No "Cannot read properties of undefined" error!');
    
  } catch (error) {
    console.error('❌ Test failed:', error.message);
    if (error.message.includes("Cannot read properties of undefined (reading 'size')")) {
      console.error('This is the IDL structure error we were trying to fix');
    }
  }
}

testProgramService();