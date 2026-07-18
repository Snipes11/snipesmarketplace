// client/pages/index.js
import { useState } from "react";
import Layout from "../components/Layout";

export default function Home() {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <Layout collapsed={collapsed} setCollapsed={setCollapsed}>
      <div className="home-page">
        <div className="hero-banner">
          <div className="hero-image">
            <img 
              src="/assets/frontpage.jpg" 
              alt="Futuristic Digital Marketplace"
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                objectPosition: 'center'
              }}
            />
            <div className="hero-overlay"></div>
          </div>
          <div className="hero-content">
            <h1>Welcome to Snipes Marketplace</h1>
            <p>Discover, collect, and trade unique digital assets in the future</p>
            <div className="cta-buttons">
              <a href="/marketplace" className="btn-primary">
                Explore Marketplace
              </a>
              <a href="/mint" className="btn-secondary">
                Create NFT
              </a>
            </div>
          </div>
        </div>
        
        <style jsx>{`
          .home-page {
            min-height: 100vh;
            background: var(--bg);
            color: var(--text);
            padding: 0;
            margin: 0;
          }
          
          .hero-banner {
            position: relative;
            width: 100%;
            min-height: 70vh;
            display: flex;
            align-items: center;
            justify-content: center;
            overflow: hidden;
            margin-bottom: 3rem;
          }
          
          .hero-image {
            position: absolute;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            z-index: 1;
          }
          
          .hero-image img {
            width: 100%;
            height: 100%;
            object-fit: cover;
            object-position: center;
          }
          
          .hero-image.fallback-bg {
            background: linear-gradient(
              135deg,
              #667eea 0%,
              #764ba2 50%,
              #667eea 100%
            );
            background-size: 400% 400%;
            animation: gradientShift 8s ease infinite;
          }
          
          @keyframes gradientShift {
            0% { background-position: 0% 50%; }
            50% { background-position: 100% 50%; }
            100% { background-position: 0% 50%; }
          }
          
          .hero-overlay {
            position: absolute;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            background: linear-gradient(
              135deg,
              rgba(0, 0, 0, 0.4) 0%,
              rgba(0, 0, 0, 0.6) 50%,
              rgba(0, 0, 0, 0.4) 100%
            );
            z-index: 2;
          }
          
          .hero-content {
            position: relative;
            z-index: 3;
            text-align: center;
            max-width: 800px;
            padding: 0 2rem;
          }
          

          
          .hero-content h1 {
            font-size: 3.5rem;
            font-weight: 800;
            margin-bottom: 1.5rem;
            color: white;
            text-shadow: 
              2px 2px 4px rgba(0, 0, 0, 0.8),
              0 0 20px rgba(255, 255, 255, 0.3);
            line-height: 1.1;
          }
          
          .hero-content p {
            font-size: 1.3rem;
            margin-bottom: 2.5rem;
            color: rgba(255, 255, 255, 0.95);
            text-shadow: 1px 1px 3px rgba(0, 0, 0, 0.7);
            font-weight: 400;
            line-height: 1.5;
            max-width: 600px;
            margin-left: auto;
            margin-right: auto;
          }
          
          .cta-buttons {
            display: flex;
            gap: 20px;
            justify-content: center;
            flex-wrap: wrap;
          }
          
          .btn-primary, .btn-secondary {
            padding: 15px 30px;
            border-radius: 8px;
            text-decoration: none;
            font-weight: 600;
            transition: all 0.3s ease;
          }
          
          .btn-primary {
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            color: white;
            border: none;
            box-shadow: 0 4px 15px rgba(102, 126, 234, 0.4);
            text-shadow: none;
          }
          
          .btn-secondary {
            background: rgba(255, 255, 255, 0.1);
            color: white;
            border: 2px solid rgba(255, 255, 255, 0.3);
            backdrop-filter: blur(10px);
            box-shadow: 0 4px 15px rgba(0, 0, 0, 0.2);
            text-shadow: none;
          }
          
          .btn-primary:hover {
            transform: translateY(-3px);
            box-shadow: 0 8px 25px rgba(102, 126, 234, 0.5);
            background: linear-gradient(135deg, #7c8ef0 0%, #8b5ab8 100%);
          }
          
          .btn-secondary:hover {
            transform: translateY(-3px);
            box-shadow: 0 8px 25px rgba(255, 255, 255, 0.2);
            background: rgba(255, 255, 255, 0.2);
            border-color: rgba(255, 255, 255, 0.5);
          }
          
          @media (max-width: 768px) {
            .hero-content h1 {
              font-size: 2.5rem;
            }
            
            .hero-content p {
              font-size: 1.1rem;
            }
            
            .cta-buttons {
              flex-direction: column;
              gap: 15px;
            }
            
            .btn-primary, .btn-secondary {
              width: 100%;
              max-width: 300px;
            }
          }
        `}</style>
      </div>
    </Layout>
  );
}