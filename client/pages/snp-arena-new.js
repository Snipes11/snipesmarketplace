// pages/snp-arena.js
import { useState } from 'react';
import { useWallet } from '@solana/wallet-adapter-react';
import Layout from '../components/Layout';
import ArenaManager from '../components/ArenaManager';

export default function SNPArenaPage() {
  const { connected } = useWallet();
  const [collapsed, setCollapsed] = useState(false);

  return (
    <Layout collapsed={collapsed} setCollapsed={setCollapsed}>
      <div className="arena-page">
        <ArenaManager />
        
        <style jsx>{`
          .arena-page {
            min-height: 100vh;
            background: #f8fafc;
          }
        `}</style>
      </div>
    </Layout>
  );
}