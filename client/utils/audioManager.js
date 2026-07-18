// utils/audioManager.js
class AudioManager {
  constructor() {
    this.sounds = new Map();
    this.isEnabled = true;
    this.masterVolume = 0.7;
    this.musicVolume = 0.5;
    this.sfxVolume = 0.8;
    this.currentMusic = null;
    this.preloadedSounds = false;
    
    // Initialize from localStorage
    this.loadSettings();
  }

  /**
   * Load audio settings from localStorage
   */
  loadSettings() {
    try {
      const settings = localStorage.getItem('battleArenaAudioSettings');
      if (settings) {
        const parsed = JSON.parse(settings);
        this.isEnabled = parsed.isEnabled !== false;
        this.masterVolume = parsed.masterVolume || 0.7;
        this.musicVolume = parsed.musicVolume || 0.5;
        this.sfxVolume = parsed.sfxVolume || 0.8;
      }
    } catch (error) {
      console.warn('Could not load audio settings:', error);
    }
  }

  /**
   * Save audio settings to localStorage
   */
  saveSettings() {
    try {
      const settings = {
        isEnabled: this.isEnabled,
        masterVolume: this.masterVolume,
        musicVolume: this.musicVolume,
        sfxVolume: this.sfxVolume
      };
      localStorage.setItem('battleArenaAudioSettings', JSON.stringify(settings));
    } catch (error) {
      console.warn('Could not save audio settings:', error);
    }
  }

  /**
   * Preload all battle arena sound effects
   */
  async preloadSounds() {
    if (this.preloadedSounds) return;

    const soundFiles = {
      // Background Music
      'battle-theme': '/audio/battle-theme.mp3',
      'victory-theme': '/audio/victory-theme.mp3',
      'menu-theme': '/audio/menu-theme.mp3',
      
      // Combat Sounds
      'sword-clash': '/audio/sword-clash.mp3',
      'sword-slash': '/audio/sword-slash.mp3',
      'arrow-shot': '/audio/arrow-shot.mp3',
      'spell-cast': '/audio/spell-cast.mp3',
      'magic-cast': '/audio/magic-cast.mp3',
      'fire-blast': '/audio/fire-blast.mp3',
      'lightning-bolt': '/audio/lightning-bolt.mp3',
      'explosion': '/audio/explosion.mp3',
      
      // Impact Sounds
      'impact': '/audio/impact.mp3',
      'shield-block': '/audio/shield-block.mp3',
      'critical-hit': '/audio/critical-hit.mp3',
      
      // UI Sounds
      'button-click': '/audio/button-click.mp3',
      'button-hover': '/audio/button-hover.mp3',
      'character-select': '/audio/character-select.mp3',
      'battle-start': '/audio/battle-start.mp3',
      'countdown': '/audio/countdown.mp3',
      
      // Victory/Defeat
      'victory-fanfare': '/audio/victory-fanfare.mp3',
      'defeat-sound': '/audio/defeat-sound.mp3',
      'level-up': '/audio/level-up.mp3',
      'coins-earned': '/audio/coins-earned.mp3',
      
      // Ambient
      'arena-ambience': '/audio/arena-ambience.mp3',
      'crowd-cheer': '/audio/crowd-cheer.mp3',
      'crowd-boo': '/audio/crowd-boo.mp3'
    };

    // Create fallback sounds using Web Audio API for missing files
    const fallbackSounds = this.createFallbackSounds();

    for (const [name, url] of Object.entries(soundFiles)) {
      try {
        const audio = new Audio();
        audio.preload = 'auto';
        audio.volume = 0.1; // Low volume for preload
        
        // Try to load the actual file first
        await new Promise((resolve, reject) => {
          audio.oncanplaythrough = resolve;
          audio.onerror = reject;
          audio.src = url;
          
          // Timeout after 2 seconds
          setTimeout(() => reject(new Error('Timeout')), 2000);
        });
        
        this.sounds.set(name, audio);
      } catch (error) {
        // Use fallback sound if file doesn't exist
        console.warn(`Using fallback for ${name}:`, error.message);
        this.sounds.set(name, fallbackSounds[name] || fallbackSounds.default);
      }
    }

    this.preloadedSounds = true;
    console.log(`Preloaded ${this.sounds.size} battle arena sounds`);
  }

  /**
   * Create fallback sounds using Web Audio API
   */
  createFallbackSounds() {
    const audioContext = new (window.AudioContext || window.webkitAudioContext)();
    
    const createTone = (frequency, duration, type = 'sine', volume = 0.3) => {
      return {
        play: () => {
          if (!this.isEnabled) return;
          
          const oscillator = audioContext.createOscillator();
          const gainNode = audioContext.createGain();
          
          oscillator.connect(gainNode);
          gainNode.connect(audioContext.destination);
          
          oscillator.frequency.value = frequency;
          oscillator.type = type;
          
          gainNode.gain.setValueAtTime(0, audioContext.currentTime);
          gainNode.gain.linearRampToValueAtTime(volume * this.masterVolume * this.sfxVolume, audioContext.currentTime + 0.01);
          gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + duration);
          
          oscillator.start();
          oscillator.stop(audioContext.currentTime + duration);
        },
        volume: 1,
        currentTime: 0,
        duration: duration
      };
    };

    return {
      'default': createTone(440, 0.2),
      'sword-clash': createTone(800, 0.3, 'square'),
      'impact': createTone(200, 0.2, 'square'),
      'button-click': createTone(600, 0.1),
      'victory-fanfare': createTone(523, 0.5),
      'spell-cast': createTone(1000, 0.4, 'triangle'),
      'explosion': createTone(100, 0.6, 'sawtooth')
    };
  }

  /**
   * Play a sound effect
   */
  playSound(soundName, volume = 1) {
    if (!this.isEnabled) return;

    const sound = this.sounds.get(soundName);
    if (!sound) {
      console.warn(`Sound '${soundName}' not found`);
      return;
    }

    try {
      // Clone the audio for multiple simultaneous plays
      const audio = sound.cloneNode();
      audio.volume = Math.min(1, volume * this.masterVolume * this.sfxVolume);
      audio.currentTime = 0;
      
      // Clean up after playing
      audio.addEventListener('ended', () => {
        audio.remove();
      });
      
      audio.play().catch(error => {
        console.warn(`Could not play sound '${soundName}':`, error);
      });
    } catch (error) {
      // Fallback to original sound object
      if (sound.play) {
        sound.play();
      }
    }
  }

  /**
   * Play background music
   */
  playMusic(musicName, loop = true) {
    if (!this.isEnabled) return;

    // Stop current music
    this.stopMusic();

    const music = this.sounds.get(musicName);
    if (!music) {
      console.warn(`Music '${musicName}' not found`);
      return;
    }

    try {
      music.volume = this.masterVolume * this.musicVolume;
      music.loop = loop;
      music.currentTime = 0;
      
      music.play().catch(error => {
        console.warn(`Could not play music '${musicName}':`, error);
      });
      
      this.currentMusic = music;
    } catch (error) {
      console.warn(`Error playing music '${musicName}':`, error);
    }
  }

  /**
   * Stop current background music
   */
  stopMusic() {
    if (this.currentMusic) {
      try {
        this.currentMusic.pause();
        this.currentMusic.currentTime = 0;
      } catch (error) {
        console.warn('Error stopping music:', error);
      }
      this.currentMusic = null;
    }
  }

  /**
   * Set master volume (0-1)
   */
  setMasterVolume(volume) {
    this.masterVolume = Math.max(0, Math.min(1, volume));
    this.saveSettings();
    
    // Update current music volume
    if (this.currentMusic) {
      this.currentMusic.volume = this.masterVolume * this.musicVolume;
    }
  }

  /**
   * Set music volume (0-1)
   */
  setMusicVolume(volume) {
    this.musicVolume = Math.max(0, Math.min(1, volume));
    this.saveSettings();
    
    // Update current music volume
    if (this.currentMusic) {
      this.currentMusic.volume = this.masterVolume * this.musicVolume;
    }
  }

  /**
   * Set SFX volume (0-1)
   */
  setSFXVolume(volume) {
    this.sfxVolume = Math.max(0, Math.min(1, volume));
    this.saveSettings();
  }

  /**
   * Toggle audio on/off
   */
  toggleAudio() {
    this.isEnabled = !this.isEnabled;
    this.saveSettings();
    
    if (!this.isEnabled) {
      this.stopMusic();
    }
  }

  /**
   * Play a sequence of sounds for battle actions
   */
  playBattleSequence(sequence) {
    if (!this.isEnabled) return;

    sequence.forEach((item, index) => {
      setTimeout(() => {
        if (typeof item === 'string') {
          this.playSound(item);
        } else {
          this.playSound(item.sound, item.volume);
        }
      }, index * (item.delay || 500));
    });
  }

  /**
   * Play context-aware sounds based on NFT attributes
   */
  playNFTBattleSound(nft, action) {
    const nftSounds = this.getNFTBattleSounds(nft);
    const soundName = nftSounds[action] || action;
    this.playSound(soundName);
  }

  /**
   * Get appropriate sounds for an NFT based on its attributes
   */
  getNFTBattleSounds(nft) {
    const attributes = nft.attributes || [];
    const sounds = {
      attack: 'sword-slash',
      hit: 'impact',
      defend: 'shield-block',
      special: 'magic-cast',
      victory: 'victory-fanfare',
      defeat: 'defeat-sound'
    };

    // Customize sounds based on NFT traits
    attributes.forEach(attr => {
      const trait = attr.trait_type?.toLowerCase();
      const value = attr.value?.toLowerCase();

      if (trait?.includes('weapon') || trait?.includes('class')) {
        if (value?.includes('sword') || value?.includes('blade')) {
          sounds.attack = 'sword-clash';
        } else if (value?.includes('bow') || value?.includes('archer')) {
          sounds.attack = 'arrow-shot';
        } else if (value?.includes('magic') || value?.includes('wizard')) {
          sounds.attack = 'spell-cast';
          sounds.special = 'lightning-bolt';
        } else if (value?.includes('fire') || value?.includes('flame')) {
          sounds.attack = 'fire-blast';
          sounds.special = 'explosion';
        }
      }
    });

    return sounds;
  }

  /**
   * Get current settings
   */
  getSettings() {
    return {
      isEnabled: this.isEnabled,
      masterVolume: this.masterVolume,
      musicVolume: this.musicVolume,
      sfxVolume: this.sfxVolume
    };
  }
}

// Create singleton instance
const audioManager = new AudioManager();

export default audioManager;