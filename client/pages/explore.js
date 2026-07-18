import React from 'react';
import { useRouter } from 'next/router';
import styles from '../styles/Explore.module.css';
import Layout from '../components/Layout';
import { useSettings } from '../contexts/SettingsContext';
import { getTranslation } from '../utils/translations';

export default function Explore({ stats }) {
  const router = useRouter();
  const { settings } = useSettings();
  const t = (key) => getTranslation(key, settings.language);
  const safeStats = stats || { totalListings: 0, totalBattles: 0, activeBots: 0, totalVolume: 0 };

  const features = [
    {
      title: 'NFT Marketplace',
      description: 'Buy, sell, and trade unique digital assets on Solana',
      icon: '🎨',
      gradient: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
      link: '/marketplace',
      features: ['Trade NFTs with SOL', 'On-chain Inscriptions', 'Creator Royalties', 'Collection Browser'],
      badge: 'Live'
    },
    {
      title: 'AI NFT Generator',
      description: 'Create unique NFTs with AI-powered generation',
      icon: '🤖',
      gradient: 'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)',
      link: '/ai-mint',
      features: ['AI Art Generation', 'Custom Prompts', 'Instant Minting', 'Unique Collections'],
      badge: 'Hot'
    },
    {
      title: 'Trading Bots',
      description: 'Automated trading with advanced strategies and monitoring',
      icon: '⚡',
      gradient: 'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)',
      link: '/bot-dashboard',
      features: ['Rug Protection', 'Pump.fun Detection', 'Auto Trading', 'Real-time Alerts'],
      badge: 'Pro'
    },
    {
      title: 'SNP Arena',
      description: 'Battle other players and win SNP tokens',
      icon: '⚔️',
      gradient: 'linear-gradient(135deg, #fa709a 0%, #fee140 100%)',
      link: '/snp-arena',
      features: ['PvP Battles', 'Token Staking', 'Winner Takes All', 'NFT Power-ups'],
      badge: 'New'
    },
    {
      title: 'Inscriptions',
      description: 'Permanent on-chain data storage on Solana',
      icon: '📝',
      gradient: 'linear-gradient(135deg, #a8edea 0%, #fed6e3 100%)',
      link: '/inscriptions',
      features: ['Create Inscriptions', 'Browse Marketplace', 'Multiple Formats', 'Immutable Storage']
    },
    {
      title: 'Wallet Manager',
      description: 'Advanced portfolio tracking and management',
      icon: '💼',
      gradient: 'linear-gradient(135deg, #ffecd2 0%, #fcb69f 100%)',
      link: '/wallet-manager',
      features: ['Multi-Wallet', 'Token Tracking', 'Transaction History', 'Analytics Dashboard']
    }
  ];

  const quickActions = [
    { title: 'Mint NFT', icon: '✨', link: '/mint', color: '#667eea' },
    { title: 'Collections', icon: '🖼️', link: '/collections', color: '#764ba2' },
    { title: 'Activity', icon: '📊', link: '/activity', color: '#f5576c' },
    { title: 'Profile', icon: '👤', link: '/profile', color: '#4facfe' }
  ];

  return (
    <Layout>
      <div className={styles.explorePage}>
        {/* Hero Section */}
        <section className={styles.heroSection}>
          <div className={styles.heroContent}>
            <span className={styles.heroBadge}>🚀 Powered by Solana</span>
            <h1 className={styles.heroTitle}>Welcome to SnipesLabs</h1>
            <p className={styles.heroDescription}>
              The ultimate Web3 ecosystem for NFTs, Trading, Gaming, and more
            </p>
            
            {/* Platform Stats */}
            <div className={styles.statsContainer}>
              <div className={styles.statItem}>
                <div className={styles.statNumber}>{safeStats.totalListings}+</div>
                <div className={styles.statLabel}>Active Listings</div>
              </div>
              <div className={styles.statItem}>
                <div className={styles.statNumber}>{safeStats.activeBots}</div>
                <div className={styles.statLabel}>Trading Bots</div>
              </div>
              <div className={styles.statItem}>
                <div className={styles.statNumber}>{safeStats.totalBattles}+</div>
                <div className={styles.statLabel}>Battles</div>
              </div>
              <div className={styles.statItem}>
                <div className={styles.statNumber}>{safeStats.totalVolume.toFixed(1)} SOL</div>
                <div className={styles.statLabel}>Volume</div>
              </div>
            </div>
          </div>
        </section>

        {/* Features Grid */}
        <section className={styles.featuresSection}>
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>Explore Features</h2>
            <p className={styles.sectionSubtitle}>Everything you need in one powerful platform</p>
          </div>
          
          <div className={styles.featuresGrid}>
            {features.map((feature, index) => (
              <div 
                key={index} 
                className={styles.featureCard}
                onClick={() => router.push(feature.link)}
                style={{ '--gradient': feature.gradient }}
              >
                {feature.badge && (
                  <span className={styles.featureBadge}>{feature.badge}</span>
                )}
                <div className={styles.featureIcon} style={{ background: feature.gradient }}>
                  {feature.icon}
                </div>
                <h3 className={styles.featureTitle}>{feature.title}</h3>
                <p className={styles.featureDescription}>{feature.description}</p>
                <ul className={styles.featureList}>
                  {feature.features.map((item, i) => (
                    <li key={i}>
                      <span className={styles.checkIcon}>✓</span>
                      {item}
                    </li>
                  ))}
                </ul>
                <button className={styles.featureButton}>
                  Explore
                  <span className={styles.arrow}>→</span>
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* Quick Actions */}
        <section className={styles.quickActionsSection}>
          <h3 className={styles.quickActionsTitle}>Quick Actions</h3>
          <div className={styles.quickActionsGrid}>
            {quickActions.map((action, index) => (
              <button
                key={index}
                className={styles.quickActionCard}
                onClick={() => router.push(action.link)}
                style={{ '--action-color': action.color }}
              >
                <span className={styles.quickActionIcon}>{action.icon}</span>
                <span className={styles.quickActionTitle}>{action.title}</span>
              </button>
            ))}
          </div>
        </section>

        {/* CTA Section */}
        <section className={styles.ctaSection}>
          <div className={styles.ctaContent}>
            <h2 className={styles.ctaTitle}>Ready to Get Started?</h2>
            <p className={styles.ctaDescription}>
              Connect your wallet and explore the future of Web3
            </p>
            <div className={styles.ctaButtons}>
              <button 
                className={styles.ctaPrimary}
                onClick={() => router.push('/marketplace')}
              >
                Explore Marketplace
              </button>
              <button 
                className={styles.ctaSecondary}
                onClick={() => router.push('/mint')}
              >
                Create NFT
              </button>
            </div>
          </div>
        </section>
      </div>
    </Layout>
  );
}