/**
 * Settings utility functions
 * Access and manage user settings across the application
 */

// Default settings structure
export const DEFAULT_SETTINGS = {
  // Display preferences
  theme: 'dark',
  language: 'en',
  currency: 'SOL',
  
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
    musicVolume: 50
  },
  
  // Notification preferences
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
  showBattleHistory: true,
  
  // Bot settings
  rugProtection: true,
  tradingBotActive: false,
  autoMonitor: false
};

/**
 * Load settings from localStorage
 */
export const loadSettings = () => {
  if (typeof window === 'undefined') return DEFAULT_SETTINGS;
  
  try {
    const saved = localStorage.getItem('snipes_settings');
    if (!saved) return DEFAULT_SETTINGS;
    
    const parsed = JSON.parse(saved);
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      audio: { ...DEFAULT_SETTINGS.audio, ...(parsed.audio || {}) },
      notifications: { ...DEFAULT_SETTINGS.notifications, ...(parsed.notifications || {}) }
    };
  } catch (error) {
    console.error('Error loading settings:', error);
    return DEFAULT_SETTINGS;
  }
};

/**
 * Save settings to localStorage
 */
export const saveSettings = (settings) => {
  if (typeof window === 'undefined') return false;
  
  try {
    localStorage.setItem('snipes_settings', JSON.stringify(settings));
    return true;
  } catch (error) {
    console.error('Error saving settings:', error);
    return false;
  }
};

/**
 * Get a specific setting value
 */
export const getSetting = (key, defaultValue = null) => {
  const settings = loadSettings();
  
  // Handle nested keys like 'audio.masterVolume'
  if (key.includes('.')) {
    const parts = key.split('.');
    let value = settings;
    for (const part of parts) {
      value = value?.[part];
      if (value === undefined) return defaultValue;
    }
    return value;
  }
  
  return settings[key] ?? defaultValue;
};

/**
 * Update a specific setting
 */
export const updateSetting = (key, value) => {
  const settings = loadSettings();
  
  // Handle nested keys
  if (key.includes('.')) {
    const parts = key.split('.');
    const newSettings = { ...settings };
    let current = newSettings;
    
    for (let i = 0; i < parts.length - 1; i++) {
      current[parts[i]] = { ...current[parts[i]] };
      current = current[parts[i]];
    }
    
    current[parts[parts.length - 1]] = value;
    return saveSettings(newSettings);
  }
  
  return saveSettings({ ...settings, [key]: value });
};

/**
 * Apply theme to document
 */
export const applyTheme = (theme = null) => {
  if (typeof window === 'undefined') return;
  
  const themeToApply = theme || getSetting('theme', 'dark');
  
  // Handle auto theme
  if (themeToApply === 'auto') {
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    document.documentElement.setAttribute('data-theme', prefersDark ? 'dark' : 'light');
  } else {
    document.documentElement.setAttribute('data-theme', themeToApply);
  }
};

/**
 * Check if a notification type is enabled
 */
export const isNotificationEnabled = (type) => {
  return getSetting(`notifications.${type}`, false);
};

/**
 * Get audio volume for a specific category
 */
export const getAudioVolume = (category = 'master') => {
  if (category === 'master') {
    return getSetting('audio.masterVolume', 80) / 100;
  }
  
  const masterVolume = getSetting('audio.masterVolume', 80) / 100;
  const categoryVolume = getSetting(`audio.${category}Volume`, 70) / 100;
  const categoryEnabled = getSetting(`audio.${category}`, true);
  
  return categoryEnabled ? masterVolume * categoryVolume : 0;
};

/**
 * Check if a feature is enabled
 */
export const isFeatureEnabled = (feature) => {
  return getSetting(feature, false);
};

/**
 * Reset settings to defaults
 */
export const resetSettings = () => {
  return saveSettings(DEFAULT_SETTINGS);
};

/**
 * Export settings as JSON
 */
export const exportSettings = () => {
  const settings = loadSettings();
  const dataStr = JSON.stringify(settings, null, 2);
  const dataBlob = new Blob([dataStr], { type: 'application/json' });
  const url = URL.createObjectURL(dataBlob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'snipes-settings.json';
  link.click();
  URL.revokeObjectURL(url);
};

/**
 * Import settings from JSON
 */
export const importSettings = (jsonString) => {
  try {
    const settings = JSON.parse(jsonString);
    return saveSettings(settings);
  } catch (error) {
    console.error('Error importing settings:', error);
    return false;
  }
};
