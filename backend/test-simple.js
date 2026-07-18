// Test the simplified server
const http = require('http');

const testEndpoint = (path, method = 'GET', data = null) => {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: 'localhost',
      port: 5001,
      path: path,
      method: method,
      headers: {
        'Content-Type': 'application/json'
      }
    };

    const req = http.request(options, (res) => {
      let responseData = '';
      res.on('data', (chunk) => {
        responseData += chunk;
      });
      res.on('end', () => {
        resolve({ 
          status: res.statusCode, 
          data: JSON.parse(responseData) 
        });
      });
    });

    req.on('error', (error) => {
      console.error('❌ Request error for', path, ':', error.message);
      reject(error);
    });

    if (data) {
      req.write(JSON.stringify(data));
    }
    req.end();
  });
};

async function runTests() {
  console.log('🧪 Testing Simplified Backend...\n');
  
  // Wait a moment for server to fully start
  await new Promise(resolve => setTimeout(resolve, 1000));
  
  try {
    // Test health endpoint
    console.log('1. Testing Health Endpoint...');
    const health = await testEndpoint('/api/health');
    console.log('✅ Status:', health.status);
    console.log('📋 Response:', health.data);
    console.log('');
    
    // Test AI generation endpoint
    console.log('2. Testing AI Generation Endpoint...');
    const ai = await testEndpoint('/api/ai/generate', 'POST', {
      prompt: 'a futuristic robot warrior',
      style: 'digital-art'
    });
    console.log('✅ Status:', ai.status);
    console.log('📋 Response:', ai.data);
    
  } catch (error) {
    console.error('❌ Test failed:', error.message);
  }
}

runTests();