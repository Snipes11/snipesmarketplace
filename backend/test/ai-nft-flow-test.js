// backend/test/ai-nft-flow-test.js
const axios = require('axios');
const FormData = require('form-data');
const fs = require('fs');
const path = require('path');

// Test configuration
const BASE_URL = 'http://localhost:5000';
const TEST_WALLET = 'HN7cABqLq46Es1jh92dQQisAq662SmxELLLsHHe4YWrH'; // Example wallet

class AINFTFlowTester {
  constructor() {
    this.testResults = [];
    this.generatedImageUrl = null;
    this.ipfsMetadata = null;
    this.nftMint = null;
  }

  log(message, status = 'info') {
    const timestamp = new Date().toISOString();
    const logEntry = { timestamp, message, status };
    this.testResults.push(logEntry);
    
    const statusEmoji = {
      info: '📝',
      success: '✅', 
      error: '❌',
      warning: '⚠️'
    };
    
    console.log(`${statusEmoji[status]} [${timestamp}] ${message}`);
  }

  async delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  // Test 1: Health Check
  async testHealthCheck() {
    this.log('Testing backend health check...', 'info');
    
    try {
      const response = await axios.get(`${BASE_URL}/api/health`);
      
      if (response.status === 200 && response.data.success) {
        this.log('✅ Backend health check passed', 'success');
        return true;
      } else {
        this.log('❌ Backend health check failed', 'error');
        return false;
      }
    } catch (error) {
      this.log(`❌ Health check error: ${error.message}`, 'error');
      return false;
    }
  }

  // Test 2: AI Image Generation
  async testAIImageGeneration() {
    this.log('Testing AI image generation...', 'info');
    
    const testPrompt = 'A majestic dragon with golden scales flying over a mystical forest';
    const testStyle = 'fantasy';
    
    try {
      const response = await axios.post(`${BASE_URL}/api/generate-nft`, {
        prompt: testPrompt,
        style: testStyle,
        width: 512,
        height: 512
      }, {
        timeout: 60000 // 60 second timeout for AI generation
      });

      if (response.status === 200 && response.data.success) {
        this.generatedImageUrl = response.data.imageUrl;
        this.log(`✅ AI image generated successfully: ${this.generatedImageUrl}`, 'success');
        this.log(`Generated metadata: ${JSON.stringify(response.data.metadata)}`, 'info');
        return true;
      } else {
        this.log(`❌ AI generation failed: ${response.data.error || 'Unknown error'}`, 'error');
        return false;
      }
    } catch (error) {
      this.log(`❌ AI generation error: ${error.message}`, 'error');
      if (error.response) {
        this.log(`Response status: ${error.response.status}`, 'error');
        this.log(`Response data: ${JSON.stringify(error.response.data)}`, 'error');
      }
      return false;
    }
  }

  // Test 3: IPFS Upload
  async testIPFSUpload() {
    this.log('Testing IPFS upload...', 'info');
    
    if (!this.generatedImageUrl) {
      this.log('❌ No generated image available for IPFS test', 'error');
      return false;
    }

    const testMetadata = {
      name: 'Test AI Dragon NFT',
      description: 'A test NFT generated using AI for the marketplace',
      image: this.generatedImageUrl,
      attributes: [
        { trait_type: 'Style', value: 'Fantasy' },
        { trait_type: 'Generation', value: 'AI' },
        { trait_type: 'Rarity', value: 'Legendary' }
      ],
      properties: {
        category: 'image',
        creators: [{
          address: TEST_WALLET,
          share: 100
        }]
      }
    };

    try {
      const response = await axios.post(`${BASE_URL}/api/upload-ai-nft`, {
        metadata: testMetadata,
        imageUrl: this.generatedImageUrl
      }, {
        timeout: 30000 // 30 second timeout for IPFS upload
      });

      if (response.status === 200 && response.data.success) {
        this.ipfsMetadata = response.data;
        this.log(`✅ IPFS upload successful!`, 'success');
        this.log(`Image IPFS: ${response.data.imageIpfs}`, 'info');
        this.log(`Metadata IPFS: ${response.data.metadataIpfs}`, 'info');
        return true;
      } else {
        this.log(`❌ IPFS upload failed: ${response.data.error || 'Unknown error'}`, 'error');
        return false;
      }
    } catch (error) {
      this.log(`❌ IPFS upload error: ${error.message}`, 'error');
      return false;
    }
  }

  // Test 4: Leaderboard API
  async testLeaderboardAPI() {
    this.log('Testing leaderboard API endpoints...', 'info');
    
    try {
      // Test getting leaderboard
      const leaderboardResponse = await axios.get(`${BASE_URL}/api/leaderboard`);
      
      if (leaderboardResponse.status === 200 && leaderboardResponse.data.success) {
        this.log('✅ Leaderboard API working', 'success');
        this.log(`Found ${leaderboardResponse.data.data.leaderboard.length} players`, 'info');
      } else {
        this.log('❌ Leaderboard API failed', 'error');
        return false;
      }

      // Test player stats update
      const updateResponse = await axios.post(`${BASE_URL}/api/leaderboard/player/${TEST_WALLET}/update`, {
        battleResult: 'win',
        experienceGained: 50,
        tokensEarned: 100,
        battleId: 'test-battle-' + Date.now()
      });

      if (updateResponse.status === 200 && updateResponse.data.success) {
        this.log('✅ Player stats update working', 'success');
      } else {
        this.log('❌ Player stats update failed', 'error');
        return false;
      }

      // Test getting specific player stats
      const playerResponse = await axios.get(`${BASE_URL}/api/leaderboard/player/${TEST_WALLET}`);
      
      if (playerResponse.status === 200 && playerResponse.data.success) {
        this.log('✅ Player stats retrieval working', 'success');
        this.log(`Player level: ${playerResponse.data.data.player.level}`, 'info');
      } else {
        this.log('❌ Player stats retrieval failed', 'error');
        return false;
      }

      return true;
    } catch (error) {
      this.log(`❌ Leaderboard API error: ${error.message}`, 'error');
      return false;
    }
  }

  // Test 5: Database Connection
  async testDatabaseOperations() {
    this.log('Testing database operations...', 'info');
    
    try {
      // Test leaderboard stats endpoint (requires DB)
      const statsResponse = await axios.get(`${BASE_URL}/api/leaderboard/stats`);
      
      if (statsResponse.status === 200 && statsResponse.data.success) {
        this.log('✅ Database connection working', 'success');
        this.log(`Total players in DB: ${statsResponse.data.data.statistics.totalPlayers}`, 'info');
        return true;
      } else {
        this.log('❌ Database connection failed', 'error');
        return false;
      }
    } catch (error) {
      this.log(`❌ Database error: ${error.message}`, 'error');
      return false;
    }
  }

  // Test 6: End-to-End NFT Metadata
  async testCompleteNFTFlow() {
    this.log('Testing complete NFT metadata flow...', 'info');
    
    if (!this.ipfsMetadata) {
      this.log('❌ No IPFS metadata available for complete flow test', 'error');
      return false;
    }

    try {
      // Simulate checking if metadata is accessible
      const metadataUrl = `https://gateway.pinata.cloud/ipfs/${this.ipfsMetadata.metadataIpfs}`;
      const imageUrl = `https://gateway.pinata.cloud/ipfs/${this.ipfsMetadata.imageIpfs}`;

      this.log(`Testing metadata accessibility: ${metadataUrl}`, 'info');
      this.log(`Testing image accessibility: ${imageUrl}`, 'info');

      // Note: We can't actually test IPFS propagation immediately, but we can verify the response structure
      if (this.ipfsMetadata.metadataIpfs && this.ipfsMetadata.imageIpfs) {
        this.log('✅ Complete NFT flow metadata structure is valid', 'success');
        this.log('ℹ️ IPFS propagation may take a few minutes', 'info');
        return true;
      } else {
        this.log('❌ Invalid metadata structure', 'error');
        return false;
      }
    } catch (error) {
      this.log(`❌ Complete flow error: ${error.message}`, 'error');
      return false;
    }
  }

  // Run all tests
  async runAllTests() {
    this.log('🚀 Starting AI NFT Flow Tests...', 'info');
    this.log('=' * 50, 'info');

    const tests = [
      { name: 'Health Check', func: this.testHealthCheck.bind(this) },
      { name: 'AI Image Generation', func: this.testAIImageGeneration.bind(this) },
      { name: 'IPFS Upload', func: this.testIPFSUpload.bind(this) },
      { name: 'Leaderboard API', func: this.testLeaderboardAPI.bind(this) },
      { name: 'Database Operations', func: this.testDatabaseOperations.bind(this) },
      { name: 'Complete NFT Flow', func: this.testCompleteNFTFlow.bind(this) }
    ];

    let passed = 0;
    let failed = 0;

    for (const test of tests) {
      this.log(`\n🧪 Running test: ${test.name}`, 'info');
      
      try {
        const result = await test.func();
        if (result) {
          passed++;
        } else {
          failed++;
        }
      } catch (error) {
        this.log(`❌ Test ${test.name} threw error: ${error.message}`, 'error');
        failed++;
      }

      await this.delay(1000); // Brief pause between tests
    }

    this.log('\n' + '=' * 50, 'info');
    this.log(`📊 Test Results: ${passed} passed, ${failed} failed`, 'info');
    
    if (failed === 0) {
      this.log('🎉 All tests passed! AI NFT system is ready!', 'success');
    } else {
      this.log(`⚠️ ${failed} test(s) failed. Check the logs above.`, 'warning');
    }

    return { passed, failed, results: this.testResults };
  }

  // Generate test report
  generateReport() {
    const report = {
      timestamp: new Date().toISOString(),
      summary: {
        totalTests: this.testResults.length,
        passed: this.testResults.filter(r => r.status === 'success').length,
        failed: this.testResults.filter(r => r.status === 'error').length
      },
      details: this.testResults,
      generatedAssets: {
        imageUrl: this.generatedImageUrl,
        ipfsMetadata: this.ipfsMetadata
      }
    };

    const reportPath = path.join(__dirname, `ai-nft-test-report-${Date.now()}.json`);
    fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
    
    this.log(`📋 Test report saved to: ${reportPath}`, 'info');
    return report;
  }
}

// Main execution
async function main() {
  const tester = new AINFTFlowTester();
  
  try {
    await tester.runAllTests();
    const report = tester.generateReport();
    
    console.log('\n📋 Final Test Report:');
    console.log(JSON.stringify(report.summary, null, 2));
    
  } catch (error) {
    console.error('💥 Test suite failed:', error.message);
    process.exit(1);
  }
}

// Run if called directly
if (require.main === module) {
  main();
}

module.exports = AINFTFlowTester;