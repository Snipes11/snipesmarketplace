// Simple test script for AI generation API
const https = require('http');

// Test health endpoint
const testHealth = () => {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: 'localhost',
      port: 5000,
      path: '/api/health',
      method: 'GET',
      headers: {
        'Content-Type': 'application/json'
      }
    };

    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => {
        data += chunk;
      });
      res.on('end', () => {
        resolve({ status: res.statusCode, data: JSON.parse(data) });
      });
    });

    req.on('error', (error) => {
      reject(error);
    });

    req.end();
  });
};

// Test AI generation endpoint
const testAIGeneration = () => {
  return new Promise((resolve, reject) => {
    const postData = JSON.stringify({
      prompt: "a futuristic robot warrior",
      style: "digital-art"
    });

    const options = {
      hostname: 'localhost',
      port: 5000,
      path: '/api/ai/generate',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(postData)
      }
    };

    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => {
        data += chunk;
      });
      res.on('end', () => {
        resolve({ status: res.statusCode, data: JSON.parse(data) });
      });
    });

    req.on('error', (error) => {
      reject(error);
    });

    req.write(postData);
    req.end();
  });
};

// Run tests
async function runTests() {
  console.log('🧪 Testing Backend API Endpoints...\n');
  
  try {
    console.log('1. Testing Health Endpoint...');
    const healthResult = await testHealth();
    console.log('✅ Health Status:', healthResult.status);
    console.log('📋 Health Data:', healthResult.data);
    console.log('');
    
    console.log('2. Testing AI Generation Endpoint...');
    const aiResult = await testAIGeneration();
    console.log('✅ AI Generation Status:', aiResult.status);
    console.log('📋 AI Generation Data:', aiResult.data);
    
  } catch (error) {
    console.error('❌ Test failed:', error.message);
  }
}

runTests();