import { useWallet } from '@solana/wallet-adapter-react';
import { useEffect, useState } from 'react';

export default function Dashboard() {
  const { publicKey } = useWallet();
  const [earnings, setEarnings] = useState(0);
  const [royalties, setRoyalties] = useState([]);

  useEffect(() => {
    if (publicKey) {
      // Fetch from backend (placeholder)
      setEarnings(5.2); // Example SOL earned
      setRoyalties([{ nft: 'Art #001', royalty: 0.25 }]);
    }
  }, [publicKey]);

  return (
    <div className="container mx-auto p-4 bg-gray-900 text-white min-h-screen">
      <h1 className="text-4xl font-bold mb-6">Creator Dashboard</h1>
      <p>Total Earnings: {earnings} SOL</p>
      <h2 className="text-2xl mt-4">Royalties</h2>
      <ul>
        {royalties.map((r, i) => <li key={i}>{r.nft}: {r.royalty} SOL</li>)}
      </ul>
      <div className="mt-6">
        <h2 className="text-2xl">Premium Features</h2>
        <button className="bg-purple-600 text-white p-2 rounded mr-2">Buy Featured Listing (0.1 SOL)</button>
        <button className="bg-purple-600 text-white p-2 rounded mr-2">Get Analytics</button>
        <button className="bg-purple-600 text-white p-2 rounded">Get Verified Badge (0.05 SOL)</button>
      </div>
    </div>
  );
}