import { useState, useEffect, useRef } from 'react';
import Layout from '../components/Layout';
import styles from '../styles/Support.module.css';

const SUPPORT_CATEGORIES = [
  {
    id: 'general',
    title: 'General Help',
    icon: '❓',
    description: 'Basic questions about the platform'
  },
  {
    id: 'wallet',
    title: 'Wallet Issues',
    icon: '👛',
    description: 'Connection and transaction problems'
  },
  {
    id: 'nft',
    title: 'NFT & Trading',
    icon: '🎨',
    description: 'Buying, selling, and minting NFTs'
  },
  {
    id: 'gaming',
    title: 'SNP Arena',
    icon: '⚔️',
    description: 'Battle arena and gaming features'
  },
  {
    id: 'technical',
    title: 'Technical Support',
    icon: '🔧',
    description: 'Bug reports and technical issues'
  }
];

const FAQ_DATA = {
  general: [
    {
      q: "How do I get started on Snipes Marketplace?",
      a: "Connect your Solana wallet, browse collections, and start trading NFTs. Check out our getting started guide for detailed steps."
    },
    {
      q: "What wallets are supported?",
      a: "We support Phantom, Solflare, Backpack, and other Solana-compatible wallets."
    }
  ],
  wallet: [
    {
      q: "My wallet won't connect. What should I do?",
      a: "Try refreshing the page, clearing browser cache, or switching to a different browser. Make sure your wallet extension is updated."
    },
    {
      q: "Transaction failed. Why?",
      a: "Check if you have enough SOL for gas fees and ensure your wallet is connected to the mainnet."
    }
  ],
  nft: [
    {
      q: "How do I buy an NFT?",
      a: "Browse collections, click on an NFT you like, and click 'Buy Now'. Confirm the transaction in your wallet."
    },
    {
      q: "How much are the fees?",
      a: "Platform fee is 2.5% of the sale price, plus Solana network fees."
    }
  ],
  gaming: [
    {
      q: "What is SNP Arena?",
      a: "SNP Arena is our battle system where you can use your NFTs to compete in battles and earn rewards."
    },
    {
      q: "How do I join a battle?",
      a: "You need at least 75 SNP tokens to participate. Select your NFT and join an available battle."
    }
  ],
  technical: [
    {
      q: "The page is loading slowly. What can I do?",
      a: "Check your internet connection, try a different browser, or clear your browser cache."
    },
    {
      q: "I found a bug. How do I report it?",
      a: "Use the live chat or contact us directly with detailed information about the issue."
    }
  ]
};

const BOT_RESPONSES = {
  greeting: [
    "Hello! 👋 I'm here to help you with Snipes Marketplace. What can I assist you with today?",
    "Hi there! 🎉 Welcome to Snipes support. How can I help you?",
    "Hey! 👨‍💻 I'm your support bot. What questions do you have?"
  ],
  wallet: [
    "For wallet issues, try these steps:\n1. Refresh the page\n2. Check if your wallet is unlocked\n3. Make sure you're on Solana mainnet\n4. Clear browser cache if needed",
    "Wallet troubles? Let's fix that! 🔧\n• Ensure your wallet extension is updated\n• Try disconnecting and reconnecting\n• Check if you have enough SOL for gas fees"
  ],
  nft: [
    "NFT questions? I've got you covered! 🎨\n• Browse our collections in the Explore section\n• Make sure you have enough SOL in your wallet\n• Platform fee is 2.5% + network fees",
    "For NFT trading:\n✅ Connect your wallet first\n✅ Check the item's authenticity\n✅ Confirm all details before buying"
  ],
  gaming: [
    "SNP Arena is awesome! ⚔️\n• You need 75+ SNP tokens to play\n• Choose your best NFT for battle\n• Winner takes all the staked tokens!",
    "Gaming help:\n🎮 Make sure you have SNP tokens\n🎮 Your NFT stats matter in battles\n🎮 Check the leaderboard for top players"
  ],
  general: [
    "I'm here to help with anything! Some popular topics:\n• Wallet connection\n• NFT trading\n• SNP Arena battles\n• Technical issues\n\nWhat would you like to know?",
    "Need help? I can assist with:\n📱 Platform navigation\n💰 Trading questions\n🎮 Gaming features\n🔧 Technical support"
  ],
  goodbye: [
    "Thanks for using Snipes support! 🙏 Feel free to come back anytime.",
    "Glad I could help! 😊 Have a great time on Snipes Marketplace!",
    "See you later! 👋 Don't hesitate to reach out if you need more help."
  ]
};

export default function Support() {
  const [activeCategory, setActiveCategory] = useState('general');
  const [chatMessages, setChatMessages] = useState([]);
  const [chatInput, setChatInput] = useState('');
  const [isChatOpen, setIsChatOpen] = useState(false);
  const chatMessagesRef = useRef(null);

  useEffect(() => {
    // Welcome message when chat opens
    if (isChatOpen && chatMessages.length === 0) {
      const welcomeMessage = {
        id: Date.now(),
        text: BOT_RESPONSES.greeting[Math.floor(Math.random() * BOT_RESPONSES.greeting.length)],
        isBot: true,
        timestamp: new Date()
      };
      setChatMessages([welcomeMessage]);
    }
  }, [isChatOpen]);

  useEffect(() => {
    // Scroll to bottom when new messages are added
    if (chatMessagesRef.current) {
      chatMessagesRef.current.scrollTop = chatMessagesRef.current.scrollHeight;
    }
  }, [chatMessages]);

  const getBotResponse = (userMessage) => {
    const message = userMessage.toLowerCase();
    
    if (message.includes('wallet') || message.includes('connect') || message.includes('transaction')) {
      return BOT_RESPONSES.wallet[Math.floor(Math.random() * BOT_RESPONSES.wallet.length)];
    }
    if (message.includes('nft') || message.includes('buy') || message.includes('sell') || message.includes('trade')) {
      return BOT_RESPONSES.nft[Math.floor(Math.random() * BOT_RESPONSES.nft.length)];
    }
    if (message.includes('arena') || message.includes('battle') || message.includes('gaming') || message.includes('snp')) {
      return BOT_RESPONSES.gaming[Math.floor(Math.random() * BOT_RESPONSES.gaming.length)];
    }
    if (message.includes('bye') || message.includes('thanks') || message.includes('thank you')) {
      return BOT_RESPONSES.goodbye[Math.floor(Math.random() * BOT_RESPONSES.goodbye.length)];
    }
    
    return BOT_RESPONSES.general[Math.floor(Math.random() * BOT_RESPONSES.general.length)];
  };

  const sendMessage = () => {
    if (!chatInput.trim()) return;

    const userMessage = {
      id: Date.now(),
      text: chatInput,
      isBot: false,
      timestamp: new Date()
    };

    setChatMessages(prev => [...prev, userMessage]);
    setChatInput('');

    // Bot response after a short delay
    setTimeout(() => {
      const botResponse = {
        id: Date.now() + 1,
        text: getBotResponse(chatInput),
        isBot: true,
        timestamp: new Date()
      };
      setChatMessages(prev => [...prev, botResponse]);
    }, 1000);
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  return (
    <Layout>
      <div className={styles.container}>
        <div className={styles.header}>
          <h1>Support Center</h1>
          <p>Get help with Snipes Marketplace</p>
        </div>

        <div className={styles.content}>
          {/* Support Categories */}
          <div className={styles.categories}>
            <h2>Help Categories</h2>
            <div className={styles.categoryGrid}>
              {SUPPORT_CATEGORIES.map(category => (
                <div 
                  key={category.id}
                  className={`${styles.categoryCard} ${activeCategory === category.id ? styles.active : ''}`}
                  onClick={() => setActiveCategory(category.id)}
                >
                  <span className={styles.categoryIcon}>{category.icon}</span>
                  <h3>{category.title}</h3>
                  <p>{category.description}</p>
                </div>
              ))}
            </div>
          </div>

          {/* FAQ Section */}
          <div className={styles.faqSection}>
            <h2>Frequently Asked Questions - {SUPPORT_CATEGORIES.find(c => c.id === activeCategory)?.title}</h2>
            <div className={styles.faqList}>
              {FAQ_DATA[activeCategory]?.map((faq, index) => (
                <div key={index} className={styles.faqItem}>
                  <h3 className={styles.question}>{faq.q}</h3>
                  <p className={styles.answer}>{faq.a}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Contact Options */}
          <div className={styles.contactSection}>
            <h2>Still Need Help?</h2>
            <div className={styles.contactOptions}>
              <div className={styles.contactCard}>
                <span className={styles.contactIcon}>💬</span>
                <h3>Live Chat</h3>
                <p>Get instant help from our AI assistant</p>
                <button 
                  className={styles.contactBtn}
                  onClick={() => setIsChatOpen(true)}
                >
                  Start Chat
                </button>
              </div>
              <div className={styles.contactCard}>
                <span className={styles.contactIcon}>📧</span>
                <h3>Email Support</h3>
                <p>Send us a detailed message</p>
                <button className={styles.contactBtn}>
                  Send Email
                </button>
              </div>
              <div className={styles.contactCard}>
                <span className={styles.contactIcon}>📱</span>
                <h3>Discord Community</h3>
                <p>Join our community for help</p>
                <button className={styles.contactBtn}>
                  Join Discord
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Live Chat Bot */}
        {isChatOpen && (
          <div className={styles.chatOverlay}>
            <div className={styles.chatBot}>
              <div className={styles.chatHeader}>
                <div className={styles.chatTitle}>
                  <span className={styles.botAvatar}>🤖</span>
                  <div>
                    <h3>Snipes Support Bot</h3>
                    <span className={styles.onlineStatus}>● Online</span>
                  </div>
                </div>
                <button 
                  className={styles.closeChat}
                  onClick={() => setIsChatOpen(false)}
                >
                  ✕
                </button>
              </div>

              <div className={styles.chatMessages} ref={chatMessagesRef}>
                {chatMessages.map(message => (
                  <div 
                    key={message.id} 
                    className={`${styles.message} ${message.isBot ? styles.botMessage : styles.userMessage}`}
                  >
                    {message.isBot && <span className={styles.messageAvatar}>🤖</span>}
                    <div className={styles.messageContent}>
                      <p>{message.text}</p>
                      <span className={styles.messageTime}>
                        {message.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              <div className={styles.chatInput}>
                <input
                  type="text"
                  placeholder="Type your message..."
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  onKeyPress={handleKeyPress}
                />
                <button onClick={sendMessage} disabled={!chatInput.trim()}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M2 21l21-9L2 3v7l15 2-15 2v7z"/>
                  </svg>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}