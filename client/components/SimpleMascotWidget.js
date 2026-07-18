// components/SimpleMascotWidget.js
import React, { useState, useEffect } from 'react';

export default function SimpleMascotWidget() {
  
  // Debug logging
  useEffect(() => {
    console.log('🎮 MASCOT WIDGET IS RENDERING!');
  }, []);
  const [showMessage, setShowMessage] = useState(false);
  const [messageText, setMessageText] = useState('');

  const messages = [
    "Welcome to the NFT Marketplace! 🎨",
    "Ready to create some amazing NFTs? ✨", 
    "Check out our AI NFT generator! 🤖",
    "Don't forget to connect your wallet! 👛",
    "Battle arena is waiting for you! ⚔️"
  ];

  const handleClick = () => {
    const randomMessage = messages[Math.floor(Math.random() * messages.length)];
    setMessageText(randomMessage);
    setShowMessage(true);
    
    setTimeout(() => {
      setShowMessage(false);
    }, 3000);
  };

  return (
    <>
      {/* Speech bubble */}
      {showMessage && (
        <div 
          style={{
            position: 'fixed',
            bottom: '140px',
            right: '20px',
            background: 'white',
            padding: '12px 16px',
            borderRadius: '20px',
            boxShadow: '0 4px 20px rgba(0, 0, 0, 0.15)',
            zIndex: 1001,
            maxWidth: '200px',
            fontSize: '12px',
            color: '#333',
            border: '2px solid #f0f0f0',
            animation: 'fadeInUp 0.3s ease'
          }}
        >
          {messageText}
          <div style={{
            position: 'absolute',
            bottom: '-8px',
            right: '20px',
            width: 0,
            height: 0,
            borderLeft: '8px solid transparent',
            borderRight: '8px solid transparent',
            borderTop: '8px solid white'
          }} />
        </div>
      )}

      {/* Simple mascot with image/emoji fallback */}
      <div 
        onClick={handleClick}
        style={{
          position: 'fixed',
          bottom: '20px',
          left: '20px',
          width: '100px',
          height: '100px',
          zIndex: 999999,
          borderRadius: '50%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          boxShadow: '0 4px 20px rgba(0, 0, 0, 0.5)',
          background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
          border: '3px solid rgba(255, 255, 255, 0.2)',
          transition: 'transform 0.3s ease, box-shadow 0.3s ease',
          cursor: 'pointer',
          fontSize: '40px',
          color: 'white'
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.transform = 'scale(1.1)';
          e.currentTarget.style.boxShadow = '0 6px 25px rgba(0, 0, 0, 0.3)';
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.transform = 'scale(1)';
          e.currentTarget.style.boxShadow = '0 4px 20px rgba(0, 0, 0, 0.2)';
        }}
        title="Click me for tips! - Snipes, your NFT companion"
      >
        🎯
        
        {/* Status indicator */}
        <div
          style={{
            position: 'absolute',
            top: '5px',
            right: '5px',
            width: '10px',
            height: '10px',
            borderRadius: '50%',
            background: '#00ff88',
            animation: 'pulse 2s infinite'
          }}
        />
        
        {/* Click hint */}
        <div
          style={{
            position: 'absolute',
            bottom: '-25px',
            left: '50%',
            transform: 'translateX(-50%)',
            background: 'rgba(0, 0, 0, 0.7)',
            color: 'white',
            padding: '2px 6px',
            borderRadius: '8px',
            fontSize: '8px',
            whiteSpace: 'nowrap'
          }}
        >
          Snipes
        </div>
      </div>
      
      <style jsx>{`
        @keyframes pulse {
          0% {
            box-shadow: 0 0 0 0 rgba(0, 255, 136, 0.7);
          }
          70% {
            box-shadow: 0 0 0 6px rgba(0, 255, 136, 0);
          }
          100% {
            box-shadow: 0 0 0 0 rgba(0, 255, 136, 0);
          }
        }
        
        @keyframes fadeInUp {
          0% {
            opacity: 0;
            transform: translateY(10px);
          }
          100% {
            opacity: 1;
            transform: translateY(0);
          }
        }
        
        @media (max-width: 768px) {
          div[style*="position: fixed"] {
            width: 80px !important;
            height: 80px !important;
            font-size: 30px !important;
          }
        }
      `}</style>
    </>
  );
}