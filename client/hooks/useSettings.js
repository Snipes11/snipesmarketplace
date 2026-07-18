import { useState, useEffect } from 'react';
import { loadSettings, saveSettings, getSetting } from '../utils/settings';

/**
 * Custom hook to access and update user settings
 */
export const useSettings = () => {
  const [settings, setSettings] = useState(loadSettings());

  // Listen for settings changes in localStorage
  useEffect(() => {
    const handleStorageChange = (e) => {
      if (e.key === 'snipes_settings') {
        setSettings(loadSettings());
      }
    };

    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);

  const updateSettings = (newSettings) => {
    const updated = { ...settings, ...newSettings };
    saveSettings(updated);
    setSettings(updated);
  };

  return {
    settings,
    updateSettings,
    language: settings.language || 'en',
    currency: settings.currency || 'SOL',
    theme: settings.theme || 'dark',
  };
};

/**
 * Format price with current currency setting
 */
export const useFormatPrice = () => {
  const { currency } = useSettings();

  return (amount, symbol = true) => {
    if (!amount || isNaN(amount)) return symbol ? `${currency} 0` : '0';
    
    const formatted = parseFloat(amount).toFixed(currency === 'SOL' ? 4 : 2);
    
    if (!symbol) return formatted;
    
    switch (currency) {
      case 'USD':
        return `$${formatted}`;
      case 'USDT':
        return `${formatted} USDT`;
      case 'EUR':
        return `€${formatted}`;
      case 'SOL':
      default:
        return `◎${formatted}`;
    }
  };
};

/**
 * Get localized text (basic i18n support)
 */
export const useTranslation = () => {
  const { language } = useSettings();

  // Basic translations - can be expanded
  const translations = {
    en: {
      welcome: 'Welcome',
      connect: 'Connect Wallet',
      disconnect: 'Disconnect',
      // Add more as needed
    },
    es: {
      welcome: 'Bienvenido',
      connect: 'Conectar Billetera',
      disconnect: 'Desconectar',
    },
    // Add more languages
  };

  const t = (key) => {
    return translations[language]?.[key] || translations.en[key] || key;
  };

  return { t, language };
};
