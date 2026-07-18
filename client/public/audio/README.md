# Audio Assets for Battle Arena

This directory contains all audio files for the enhanced battle arena experience.

## Directory Structure

```
/audio/
├── music/
│   ├── battle-theme.mp3     # Main battle background music
│   ├── victory-theme.mp3    # Victory celebration music
│   └── menu-theme.mp3       # Menu/selection screen music
│
├── combat/
│   ├── sword-clash.mp3      # Sword vs sword combat
│   ├── sword-slash.mp3      # Single sword attack
│   ├── arrow-shot.mp3       # Bow/archer attack
│   ├── spell-cast.mp3       # Magic spell casting
│   ├── fire-blast.mp3       # Fire-based attacks
│   ├── lightning-bolt.mp3   # Lightning/electric attacks
│   └── explosion.mp3        # Explosive attacks
│
├── impacts/
│   ├── impact.mp3           # Generic hit sound
│   ├── shield-block.mp3     # Defensive block
│   └── critical-hit.mp3     # Critical damage sound
│
├── ui/
│   ├── button-click.mp3     # UI button press
│   ├── button-hover.mp3     # UI hover effect
│   ├── character-select.mp3 # Character selection
│   ├── battle-start.mp3     # Battle initiation
│   └── countdown.mp3        # Battle countdown
│
├── victory/
│   ├── victory-fanfare.mp3  # Victory celebration
│   ├── defeat-sound.mp3     # Defeat/loss sound
│   ├── level-up.mp3         # Character level up
│   └── coins-earned.mp3     # Token/reward sound
│
└── ambient/
    ├── arena-ambience.mp3   # Background arena sounds
    ├── crowd-cheer.mp3      # Victory crowd reaction
    └── crowd-boo.mp3        # Defeat crowd reaction
```

## Audio Specifications

- **Format**: MP3 (for broad compatibility)
- **Quality**: 128-192 kbps (balance of quality and file size)
- **Duration**: 
  - Music: 1-3 minutes (loopable)
  - SFX: 0.1-2 seconds
  - Ambient: 10-30 seconds (loopable)

## Fallback System

The AudioManager includes a fallback system that generates synthetic sounds using Web Audio API if audio files are not available. This ensures the application works even without audio assets.

## Usage

Audio files are automatically loaded by the AudioManager utility. The system will:

1. First attempt to load actual audio files
2. Fall back to synthetic sounds if files are missing
3. Cache loaded sounds for optimal performance
4. Respect user volume and audio preferences

## License Notes

Ensure all audio files are properly licensed for commercial use or are royalty-free. Consider using:

- Freesound.org (Creative Commons)
- Zapsplat (with subscription)
- Custom-generated sounds
- Royalty-free music libraries

## File Naming Convention

- Use lowercase with hyphens for separation
- Be descriptive but concise
- Group related sounds with prefixes when helpful
- Example: `fire-blast.mp3`, `sword-clash.mp3`