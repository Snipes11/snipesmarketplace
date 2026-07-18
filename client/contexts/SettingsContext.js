"use client";
import { createContext, useContext, useEffect, useState, useMemo } from 'react';

const SettingsContext = createContext();

export const SettingsProvider = ({ children }) => {
  const [settings, setSettings] = useState({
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
      musicVolume: 40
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
    showBattleHistory: true
  });

  // Load settings on mount
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('snipes_settings');
      if (saved) {
        try {
          const parsed = JSON.parse(saved);
          setSettings(prev => ({
            ...prev,
            ...parsed,
            audio: { ...prev.audio, ...(parsed.audio || {}) },
            notifications: { ...prev.notifications, ...(parsed.notifications || {}) }
          }));
        } catch (e) {
          console.error('Error loading settings:', e);
        }
      }
    }
  }, []);

  // Save settings whenever they change
  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('snipes_settings', JSON.stringify(settings));
      console.log('Settings saved:', settings);
    }
  }, [settings]);

  const updateSettings = (newSettings) => {
    setSettings(prev => {
      if (typeof newSettings === 'function') {
        return newSettings(prev);
      }
      return { ...prev, ...newSettings };
    });
  };

  const updateAudioSetting = (key, value) => {
    setSettings(prev => ({
      ...prev,
      audio: { ...prev.audio, [key]: value }
    }));
  };

  const updateNotificationSetting = (key, value) => {
    setSettings(prev => ({
      ...prev,
      notifications: { ...prev.notifications, [key]: value }
    }));
  };

  const contextValue = useMemo(() => ({ 
    settings, 
    updateSettings, 
    updateAudioSetting,
    updateNotificationSetting 
  }), [settings]);

  return (
    <SettingsContext.Provider value={contextValue}>
      {children}
    </SettingsContext.Provider>
  );
};

export const useSettings = () => {
  const context = useContext(SettingsContext);
  if (!context) {
    throw new Error('useSettings must be used within SettingsProvider');
  }
  return context;
};
