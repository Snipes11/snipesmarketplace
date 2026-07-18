// components/MascotWidget.js
import React, { useState } from 'react';
import Snipes3D from './Snipes3D';

export default function MascotWidget() {
  const [showMessage, setShowMessage] = useState(false);
  const [messageText, setMessageText] = useState('');

  console.log('🎯 MascotWidget is rendering!');
  const [modelLoaded, setModelLoaded] = useState(false);
  const [modelError, setModelError] = useState(null);

  const messages = [
    "Welcome to the NFT Marketplace! 🎨",
    "Ready to create some amazing NFTs? ✨", 
    "Check out our AI NFT generator! 🤖",
    "Don't forget to connect your wallet! 👛",
    "Battle arena is waiting for you! ⚔️"
  ];

  const handleClick = () => {
    console.log('🐕 Mascot clicked!');
    const randomMessage = messages[Math.floor(Math.random() * messages.length)];
    setMessageText(randomMessage);
    setShowMessage(true);
    
    // Hide message after 3 seconds
    setTimeout(() => {
      setShowMessage(false);
    }, 3000);
  };

  // Debug logging
  React.useEffect(() => {
    console.log('🐕 MascotWidget mounted!');
    console.log('🐕 Model loaded:', modelLoaded);
    console.log('🐕 Model error:', modelError);
  }, [modelLoaded, modelError]);

  return (
    <div 
      onClick={handleClick}
      style={{
        position: 'fixed',
        bottom: '20px',
        right: '20px',
        width: '100px',
        height: '100px',
        zIndex: 999999,
        cursor: 'pointer'
      }}
      title="Click me! - Snipes"
    >
      <Snipes3D url="/assets/snipes.glb" height={100} />
    </div>
  );
}