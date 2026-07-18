module.exports = {
  reactStrictMode: true,
  experimental: {
    turbo: {
      root: __dirname,
    },
  },
  async rewrites() {
    return [
      {
        source: '/api/:path*',
        destination: 'http://localhost:5000/api/:path*',
      },
    ];
  },
};