import { useState, useEffect } from 'react';
import { useWallet } from '@solana/wallet-adapter-react';
import { useTheme } from '../components/ThemeContext';
import { useSettings as useSettingsContext } from '../contexts/SettingsContext';
import { getTranslation } from '../utils/translations';
import Layout from '../components/Layout';
import styles from '../styles/Settings.module.css';
import { 
  FaUser, FaPalette, FaBell, FaLock, FaDollarSign, 
  FaGamepad, FaShieldAlt, FaCog, FaGlobe, FaEye,
  FaSignOutAlt, FaSave, FaCheck, FaTimes, FaVolumeUp
} from 'react-icons/fa';

const NOTIFICATION_TYPES = [
  { id: 'purchases', labelKey: 'purchaseNotifications', descKey: 'purchaseNotificationsDesc' },
  { id: 'bids', labelKey: 'bidNotifications', descKey: 'bidNotificationsDesc' },
  { id: 'battles', labelKey: 'battleNotifications', descKey: 'battleNotificationsDesc' },
  { id: 'newsletter', labelKey: 'newsletter', descKey: 'newsletterDesc' },
  { id: 'marketing', labelKey: 'marketingEmails', descKey: 'marketingEmailsDesc' }
];

const THEMES = [
  { id: 'dark', name: 'Dark Mode', preview: '#1a1a2e' },
  { id: 'light', name: 'Light Mode', preview: '#ffffff' },
  { id: 'auto', name: 'Auto (System)', preview: 'linear-gradient(45deg, #1a1a2e 50%, #ffffff 50%)' }
];

const LANGUAGES = [
  { code: 'en', name: 'English', region: 'US', flag: '🇺🇸' },
  { code: 'es', name: 'Español', region: 'ES', flag: '🇪🇸' },
  { code: 'fr', name: 'Français', region: 'FR', flag: '🇫🇷' },
  { code: 'de', name: 'Deutsch', region: 'DE', flag: '🇩🇪' },
  { code: 'ja', name: '日本語', region: 'JP', flag: '🇯🇵' },
  { code: 'ko', name: '한국어', region: 'KR', flag: '🇰🇷' }
];

export default function Settings() {
  const { connected, publicKey, disconnect } = useWallet();
  const { theme: currentTheme, toggleTheme } = useTheme();
  const { settings: globalSettings, updateSettings, updateAudioSetting, updateNotificationSetting } = useSettingsContext();
  const t = (key) => getTranslation(key, globalSettings.language);
  
  // Local settings state (synced with context)
  const [settings, setSettings] = useState({
    // Display preferences
    theme: currentTheme || 'dark',
    language: globalSettings.language || 'en',
    currency: globalSettings.currency || 'SOL',
    
    // Audio settings
    audio: {
      masterVolume: 80,
      uiSounds: true,
      uiVolume: 70,
      notificationSounds: true,
      notificationVolume: 60,
      gameAudio: true,
      gameVolume: 75,
      backgroundMusic: false,
      musicVolume: 40
    },
    
    // Notifications
    notifications: {
      purchases: true,
      bids: true,
      battles: true,
      newsletter: false,
      marketing: false,
      discord: true,
      email: false
    },
    
    // Privacy settings
    showWallet: false,
    showActivity: true,
    showCollection: true,
    
    // Trading settings
    slippageTolerance: 1.0,
    priorityFee: 0.0001,
    
    // Gaming settings
    autoJoinBattles: false,
    battleNotifications: true,
    showBattleHistory: true
  });

  const [activeSection, setActiveSection] = useState('display');
  const [isSaving, setIsSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');

  // Sync with global settings context on mount
  useEffect(() => {
    setSettings(prev => ({
      ...prev,
      theme: currentTheme,
      language: globalSettings.language || prev.language,
      currency: globalSettings.currency || prev.currency,
      audio: { ...prev.audio, ...globalSettings.audio },
      notifications: { ...prev.notifications, ...globalSettings.notifications },
      showWallet: globalSettings.showWallet ?? prev.showWallet,
      showActivity: globalSettings.showActivity ?? prev.showActivity,
      showCollection: globalSettings.showCollection ?? prev.showCollection,
      slippageTolerance: globalSettings.slippageTolerance ?? prev.slippageTolerance,
      priorityFee: globalSettings.priorityFee ?? prev.priorityFee,
      autoJoinBattles: globalSettings.autoJoinBattles ?? prev.autoJoinBattles,
      battleNotifications: globalSettings.battleNotifications ?? prev.battleNotifications,
      showBattleHistory: globalSettings.showBattleHistory ?? prev.showBattleHistory
    }));
  }, [currentTheme, globalSettings]);

  // Auto-save settings whenever they change (debounced)
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const timeoutId = setTimeout(() => {
        localStorage.setItem('snipes_settings', JSON.stringify(settings));
        console.log('Settings auto-saved');
      }, 500); // Debounce for 500ms
      
      return () => clearTimeout(timeoutId);
    }
  }, [settings]);

  // Save settings to localStorage (manual save button)
  const saveSettings = async () => {
    setIsSaving(true);
    try {
      if (typeof window !== 'undefined') {
        localStorage.setItem('snipes_settings', JSON.stringify(settings));
      }
      setSaveMessage('Settings saved successfully!');
      setTimeout(() => setSaveMessage(''), 3000);
    } catch (error) {
      setSaveMessage('Error saving settings. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  // Handle input changes
  const handleInputChange = (section, field, value) => {
    // Update local state
    setSettings(prev => {
      if (field === null) {
        return { ...prev, [section]: value };
      }
      return {
        ...prev,
        [section]: { ...prev[section], [field]: value }
      };
    });
    
    // Update global context immediately
    if (section === 'audio' && field !== null) {
      updateAudioSetting(field, value);
    } else if (section === 'notifications' && field !== null) {
      updateNotificationSetting(field, value);
    } else if (field === null) {
      updateSettings({ [section]: value });
    }
  };

  // Handle notification toggle
  const handleNotificationToggle = (type) => {
    const newValue = !settings.notifications[type];
    setSettings(prev => ({
      ...prev,
      notifications: {
        ...prev.notifications,
        [type]: newValue
      }
    }));
    updateNotificationSetting(type, newValue);
  };

  const SETTING_SECTIONS = [
    { id: 'display', key: 'display', icon: FaPalette },
    { id: 'audio', key: 'audio', icon: FaVolumeUp },
    { id: 'notifications', key: 'notifications', icon: FaBell },
    { id: 'privacy', key: 'privacy', icon: FaLock },
    { id: 'trading', key: 'trading', icon: FaDollarSign },
    { id: 'gaming', key: 'gaming', icon: FaGamepad },
    { id: 'advanced', key: 'advanced', icon: FaCog }
  ];

  const formatWalletAddress = (address) => {
    if (!address) return t('notConnected');
    const str = address.toString();
    return `${str.slice(0, 6)}...${str.slice(-6)}`;
  };

  const renderDisplaySection = () => (
    <div className={styles.section}>
      <h2>{t('displayPreferences')}</h2>
      
      <div className={styles.formGroup}>
        <label>{t('theme')}</label>
        <div className={styles.themeSelector}>
          {THEMES.map(theme => (
            <div 
              key={theme.id}
              className={`${styles.themeOption} ${settings.theme === theme.id ? styles.active : ''}`}
              onClick={() => {
                // Toggle theme using ThemeContext
                if (theme.id !== currentTheme && theme.id !== 'auto') {
                  toggleTheme();
                }
                handleInputChange('theme', null, theme.id);
              }}
            >
              <div 
                className={styles.themePreview}
                style={{ background: theme.preview }}
              />
              <span>{theme.name}</span>
              {settings.theme === theme.id && <FaCheck className={styles.checkmark} />}
            </div>
          ))}
        </div>
      </div>

      <div className={styles.formGroup}>
        <label>{t('language')}</label>
        <select 
          value={settings.language}
          onChange={(e) => handleInputChange('language', null, e.target.value)}
        >
          {LANGUAGES.map(lang => (
            <option key={lang.code} value={lang.code}>
              {lang.flag} {lang.name}
            </option>
          ))}
        </select>
      </div>

      <div className={styles.formGroup}>
        <label>{t('currency')}</label>
        <select 
          value={settings.currency}
          onChange={(e) => handleInputChange('currency', null, e.target.value)}
        >
          <option value="SOL">SOL (Solana)</option>
          <option value="USD">USD (US Dollar)</option>
          <option value="USDT">USDT (Tether)</option>
          <option value="EUR">EUR (Euro)</option>
        </select>
      </div>
    </div>
  );

  const renderAudioSection = () => (
    <div className={styles.section}>
      <h2>{t('audioSoundSettings')}</h2>
      <p className={styles.sectionDescription}>
        {t('controlVolumeLevels')}
      </p>
      
      {/* Master Volume */}
      <div className={styles.formGroup}>
        <label>{t('masterVolume')}</label>
        <div className={styles.volumeControl}>
          <input
            type="range"
            min="0"
            max="100"
            value={settings.audio.masterVolume}
            onChange={(e) => handleInputChange('audio', 'masterVolume', parseInt(e.target.value))}
            className={styles.volumeSlider}
          />
          <span className={styles.volumeValue}>{settings.audio.masterVolume}%</span>
        </div>
      </div>

      {/* UI Sounds */}
      <div className={styles.audioItem}>
        <div className={styles.audioInfo}>
          <h3>{t('uiSoundEffects')}</h3>
          <p>{t('uiSoundDesc')}</p>
        </div>
        <div className={styles.audioControls}>
          <label className={styles.toggle}>
            <input
              type="checkbox"
              checked={settings.audio.uiSounds}
              onChange={(e) => handleInputChange('audio', 'uiSounds', e.target.checked)}
            />
            <span className={styles.toggleSlider}></span>
          </label>
          {settings.audio.uiSounds && (
            <div className={styles.volumeControl}>
              <input
                type="range"
                min="0"
                max="100"
                value={settings.audio.uiVolume}
                onChange={(e) => handleInputChange('audio', 'uiVolume', parseInt(e.target.value))}
                className={styles.volumeSlider}
              />
              <span className={styles.volumeValue}>{settings.audio.uiVolume}%</span>
            </div>
          )}
        </div>
      </div>

      {/* Notification Sounds */}
      <div className={styles.audioItem}>
        <div className={styles.audioInfo}>
          <h3>{t('notificationSounds')}</h3>
          <p>{t('notificationSoundsDesc')}</p>
        </div>
        <div className={styles.audioControls}>
          <label className={styles.toggle}>
            <input
              type="checkbox"
              checked={settings.audio.notificationSounds}
              onChange={(e) => handleInputChange('audio', 'notificationSounds', e.target.checked)}
            />
            <span className={styles.toggleSlider}></span>
          </label>
          {settings.audio.notificationSounds && (
            <div className={styles.volumeControl}>
              <input
                type="range"
                min="0"
                max="100"
                value={settings.audio.notificationVolume}
                onChange={(e) => handleInputChange('audio', 'notificationVolume', parseInt(e.target.value))}
                className={styles.volumeSlider}
              />
              <span className={styles.volumeValue}>{settings.audio.notificationVolume}%</span>
            </div>
          )}
        </div>
      </div>

      {/* Game Audio */}
      <div className={styles.audioItem}>
        <div className={styles.audioInfo}>
          <h3>{t('gameAudio')}</h3>
          <p>{t('gameAudioDesc')}</p>
        </div>
        <div className={styles.audioControls}>
          <label className={styles.toggle}>
            <input
              type="checkbox"
              checked={settings.audio.gameAudio}
              onChange={(e) => handleInputChange('audio', 'gameAudio', e.target.checked)}
            />
            <span className={styles.toggleSlider}></span>
          </label>
          {settings.audio.gameAudio && (
            <div className={styles.volumeControl}>
              <input
                type="range"
                min="0"
                max="100"
                value={settings.audio.gameVolume}
                onChange={(e) => handleInputChange('audio', 'gameVolume', parseInt(e.target.value))}
                className={styles.volumeSlider}
              />
              <span className={styles.volumeValue}>{settings.audio.gameVolume}%</span>
            </div>
          )}
        </div>
      </div>

      {/* Background Music */}
      <div className={styles.audioItem}>
        <div className={styles.audioInfo}>
          <h3>{t('backgroundMusic')}</h3>
          <p>{t('backgroundMusicDesc')}</p>
        </div>
        <div className={styles.audioControls}>
          <label className={styles.toggle}>
            <input
              type="checkbox"
              checked={settings.audio.backgroundMusic}
              onChange={(e) => handleInputChange('audio', 'backgroundMusic', e.target.checked)}
            />
            <span className={styles.toggleSlider}></span>
          </label>
          {settings.audio.backgroundMusic && (
            <div className={styles.volumeControl}>
              <input
                type="range"
                min="0"
                max="100"
                value={settings.audio.musicVolume}
                onChange={(e) => handleInputChange('audio', 'musicVolume', parseInt(e.target.value))}
                className={styles.volumeSlider}
              />
              <span className={styles.volumeValue}>{settings.audio.musicVolume}%</span>
            </div>
          )}
        </div>
      </div>

      {/* Test Audio Button */}
      <div className={styles.formGroup}>
        <button 
          className={styles.testAudioBtn}
          onClick={() => {
            // Play a test sound
            if (settings.audio.uiSounds && settings.audio.masterVolume > 0) {
              // This would play a test beep sound
              const audioContext = new (window.AudioContext || window.webkitAudioContext)();
              const oscillator = audioContext.createOscillator();
              const gainNode = audioContext.createGain();
              
              oscillator.connect(gainNode);
              gainNode.connect(audioContext.destination);
              
              oscillator.frequency.value = 800;
              oscillator.type = 'sine';
              
              gainNode.gain.setValueAtTime(0, audioContext.currentTime);
              gainNode.gain.linearRampToValueAtTime(
                (settings.audio.masterVolume * settings.audio.uiVolume) / 10000, 
                audioContext.currentTime + 0.01
              );
              gainNode.gain.linearRampToValueAtTime(0, audioContext.currentTime + 0.3);
              
              oscillator.start(audioContext.currentTime);
              oscillator.stop(audioContext.currentTime + 0.3);
            }
          }}
        >
          <FaVolumeUp /> Test Audio
        </button>
      </div>
    </div>
  );

  const renderNotificationsSection = () => (
    <div className={styles.section}>
      <h2>Notification Settings</h2>
      <p className={styles.sectionDescription}>
        Choose what notifications you'd like to receive
      </p>
      
      <div className={styles.notificationsList}>
        {NOTIFICATION_TYPES.map(notification => (
          <div key={notification.id} className={styles.notificationItem}>
            <div className={styles.notificationInfo}>
              <h3>{t(notification.labelKey)}</h3>
              <p>{t(notification.descKey)}</p>
            </div>
            <label className={styles.toggle}>
              <input
                type="checkbox"
                checked={settings.notifications[notification.id]}
                onChange={() => handleNotificationToggle(notification.id)}
              />
              <span className={styles.toggleSlider}></span>
            </label>
          </div>
        ))}
      </div>
    </div>
  );

  const renderPrivacySection = () => (
    <div className={styles.section}>
      <h2>Privacy Settings</h2>
      
      <div className={styles.privacyOptions}>
        <div className={styles.privacyItem}>
          <div className={styles.privacyInfo}>
            <h3>Show Wallet Address</h3>
            <p>Display your wallet address on your public profile</p>
          </div>
          <label className={styles.toggle}>
            <input
              type="checkbox"
              checked={settings.showWallet}
              onChange={(e) => handleInputChange('showWallet', null, e.target.checked)}
            />
            <span className={styles.toggleSlider}></span>
          </label>
        </div>

        <div className={styles.privacyItem}>
          <div className={styles.privacyInfo}>
            <h3>Show Trading Activity</h3>
            <p>Make your trading history visible to others</p>
          </div>
          <label className={styles.toggle}>
            <input
              type="checkbox"
              checked={settings.showActivity}
              onChange={(e) => handleInputChange('showActivity', null, e.target.checked)}
            />
            <span className={styles.toggleSlider}></span>
          </label>
        </div>

        <div className={styles.privacyItem}>
          <div className={styles.privacyInfo}>
            <h3>Show Collection</h3>
            <p>Display your NFT collection on your profile</p>
          </div>
          <label className={styles.toggle}>
            <input
              type="checkbox"
              checked={settings.showCollection}
              onChange={(e) => handleInputChange('showCollection', null, e.target.checked)}
            />
            <span className={styles.toggleSlider}></span>
          </label>
        </div>
      </div>
    </div>
  );

  const renderTradingSection = () => (
    <div className={styles.section}>
      <h2>Trading Settings</h2>
      
      <div className={styles.formGroup}>
        <label>Slippage Tolerance (%)</label>
        <input
          type="number"
          step="0.1"
          min="0.1"
          max="5"
          value={settings.slippageTolerance}
          onChange={(e) => handleInputChange('slippageTolerance', null, parseFloat(e.target.value) || 0.5)}
        />
        <p className={styles.fieldDescription}>
          Maximum price difference you&apos;re willing to accept (0.1% - 5%)
        </p>
      </div>

      <div className={styles.formGroup}>
        <label>Priority Fee (SOL)</label>
        <input
          type="number"
          step="0.0001"
          min="0.0001"
          max="0.01"
          value={settings.priorityFee}
          onChange={(e) => handleInputChange('priorityFee', null, parseFloat(e.target.value) || 0.0005)}
        />
        <p className={styles.fieldDescription}>
          Additional fee to prioritize your transaction (0.0001 - 0.01 SOL)
        </p>
      </div>
    </div>
  );

  const renderGamingSection = () => (
    <div className={styles.section}>
      <h2>Gaming Settings</h2>
      
      <div className={styles.gamingOptions}>
        <div className={styles.privacyItem}>
          <div className={styles.privacyInfo}>
            <h3>Auto-join Battles</h3>
            <p>Automatically join available SNP Arena battles</p>
          </div>
          <label className={styles.toggle}>
            <input
              type="checkbox"
              checked={settings.autoJoinBattles}
              onChange={(e) => handleInputChange('autoJoinBattles', null, e.target.checked)}
            />
            <span className={styles.toggleSlider}></span>
          </label>
        </div>

        <div className={styles.privacyItem}>
          <div className={styles.privacyInfo}>
            <h3>Battle Notifications</h3>
            <p>Get notified about battle results and invitations</p>
          </div>
          <label className={styles.toggle}>
            <input
              type="checkbox"
              checked={settings.battleNotifications}
              onChange={(e) => handleInputChange('battleNotifications', null, e.target.checked)}
            />
            <span className={styles.toggleSlider}></span>
          </label>
        </div>

        <div className={styles.privacyItem}>
          <div className={styles.privacyInfo}>
            <h3>Show Battle History</h3>
            <p>Display your battle history on your profile</p>
          </div>
          <label className={styles.toggle}>
            <input
              type="checkbox"
              checked={settings.showBattleHistory}
              onChange={(e) => handleInputChange('showBattleHistory', null, e.target.checked)}
            />
            <span className={styles.toggleSlider}></span>
          </label>
        </div>
      </div>
    </div>
  );

  const renderSecuritySection = () => (
    <div className={styles.section}>
      <h2>Security Settings</h2>
      
      <div className={styles.securityOptions}>
        <div className={styles.securityItem}>
          <div className={styles.sectionIcon}><FaLock /></div>
          <h3>Wallet Security</h3>
          <p>Configure wallet connection security and permissions</p>
          <button className={styles.securityBtn}>Configure</button>
        </div>

        <div className={styles.securityItem}>
          <div className={styles.sectionIcon}><FaShieldAlt /></div>
          <h3>Two-Factor Authentication</h3>
          <p>Add an extra layer of security to your account</p>
          <button className={styles.securityBtn}>Enable 2FA</button>
        </div>

        <div className={styles.securityItem}>
          <div className={styles.sectionIcon}><FaEye /></div>
          <h3>Activity Log</h3>
          <p>View recent account activity and login history</p>
          <button className={styles.securityBtn}>View Activity</button>
        </div>
      </div>
    </div>
  );

  const renderAdvancedSection = () => (
    <div className={styles.section}>
      <h2>Advanced Settings</h2>
      
      <div className={styles.advancedOptions}>
        <div className={styles.advancedItem}>
          <div className={styles.sectionIcon}><FaCog /></div>
          <h3>Performance Mode</h3>
          <p>Optimize the platform for better performance</p>
          <button className={styles.advancedBtn}>Enable</button>
        </div>

        <div className={styles.advancedItem}>
          <div className={styles.sectionIcon}><FaCog /></div>
          <h3>Developer Options</h3>
          <p>Access developer tools and debugging features</p>
          <button className={styles.advancedBtn}>Enable</button>
        </div>

        <div className={styles.advancedItem}>
          <div className={styles.sectionIcon}><FaGlobe /></div>
          <h3>Analytics</h3>
          <p>Help improve the platform by sharing usage data</p>
          <button className={styles.advancedBtn}>Settings</button>
        </div>

        <div className={styles.dangerZone}>
          <div className={styles.sectionIcon}><FaTimes /></div>
          <h3>Danger Zone</h3>
          <p>Irreversible actions that affect your account</p>
          <div className={styles.dangerActions}>
            <button 
              className={styles.dangerBtn}
              onClick={() => {
                const dataStr = JSON.stringify(settings, null, 2);
                const dataBlob = new Blob([dataStr], { type: 'application/json' });
                const url = URL.createObjectURL(dataBlob);
                const link = document.createElement('a');
                link.href = url;
                link.download = 'snipes-settings.json';
                link.click();
                URL.revokeObjectURL(url);
                setSaveMessage('Settings exported successfully!');
                setTimeout(() => setSaveMessage(''), 3000);
              }}
            >
              Export Data
            </button>
            <button 
              className={styles.dangerBtn}
              onClick={() => {
                if (window.confirm('Are you sure you want to reset all settings to defaults? This cannot be undone.')) {
                  // Reset to initial state
                  const defaultSettings = {
                    theme: 'dark',
                    language: 'en',
                    currency: 'SOL',
                    audio: {
                      masterVolume: 80,
                      uiSounds: true,
                      uiVolume: 70,
                      notificationSounds: true,
                      notificationVolume: 60,
                      gameAudio: true,
                      gameVolume: 75,
                      backgroundMusic: false,
                      musicVolume: 50
                    },
                    notifications: {
                      purchases: true,
                      bids: true,
                      battles: true,
                      newsletter: false,
                      marketing: false,
                      discord: true,
                      email: false
                    },
                    showWallet: false,
                    showActivity: true,
                    showCollection: true,
                    slippageTolerance: 1.0,
                    priorityFee: 0.0001,
                    autoJoinBattles: false,
                    battleNotifications: true,
                    showBattleHistory: true,
                    rugProtection: true,
                    tradingBotActive: false,
                    autoMonitor: false
                  };
                  setSettings(defaultSettings);
                  localStorage.setItem('snipes_settings', JSON.stringify(defaultSettings));
                  setSaveMessage('Settings reset to defaults!');
                  setTimeout(() => setSaveMessage(''), 3000);
                }
              }}
            >
              Reset Settings
            </button>
            <button 
              className={styles.dangerBtn}
              onClick={() => {
                if (window.confirm('This will disconnect your wallet and clear all local data. Are you sure?')) {
                  localStorage.clear();
                  if (disconnect) disconnect();
                  setSaveMessage('Account data cleared. Please refresh the page.');
                }
              }}
            >
              Clear Data
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <Layout>
      <div className={styles.container}>
        <div className={styles.header}>
          <h1>Settings</h1>
          <p>Customize your Snipes Marketplace experience</p>
          <p className={styles.autoSaveInfo}>
            <FaCheck style={{ color: '#4CAF50', marginRight: '8px' }} />
            Changes are automatically saved
          </p>
        </div>

        <div className={styles.content}>
          {/* Settings Navigation */}
          <div className={styles.sidebar}>
            <nav className={styles.nav}>
              {SETTING_SECTIONS.map(section => {
                const IconComponent = section.icon;
                return (
                  <button
                    key={section.id}
                    className={`${styles.navItem} ${activeSection === section.id ? styles.active : ''}`}
                    onClick={() => setActiveSection(section.id)}
                  >
                    <span className={styles.navIcon}><IconComponent /></span>
                    <span className={styles.navLabel}>{t(section.key)}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Settings Content */}
          <div className={styles.main}>
            {activeSection === 'display' && renderDisplaySection()}
            {activeSection === 'audio' && renderAudioSection()}
            {activeSection === 'notifications' && renderNotificationsSection()}
            {activeSection === 'privacy' && renderPrivacySection()}
            {activeSection === 'trading' && renderTradingSection()}
            {activeSection === 'gaming' && renderGamingSection()}
            {activeSection === 'security' && renderSecuritySection()}
            {activeSection === 'advanced' && renderAdvancedSection()}

            {/* Save Button */}
            <div className={styles.saveSection}>
              <button 
                className={styles.saveBtn}
                onClick={saveSettings}
                disabled={isSaving}
              >
                <FaSave />
                {isSaving ? 'Saving...' : 'Save Changes'}
              </button>
              {saveMessage && (
                <p className={`${styles.saveMessage} ${saveMessage.includes('Error') ? styles.error : styles.success}`}>
                  {saveMessage}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
}