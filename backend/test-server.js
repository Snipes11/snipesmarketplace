const http = require('http');

http.get('http://localhost:5000/api/collections?tab=Top', (res) => {
  let data = '';
  res.on('data', (chunk) => data += chunk);
  res.on('end', () => {
    console.log('Response:', data);
    process.exit(0);
  });
}).on('error', (err) => {
  console.error('Error:', err.message);
  process.exit(1);
});

setTimeout(() => {
  console.log('Timeout - server not responding');
  process.exit(1);
}, 5000);
