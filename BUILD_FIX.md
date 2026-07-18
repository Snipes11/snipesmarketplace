# Solana Build Fix for Ubuntu

## Current Issue
```
Error: Failed to list installed `solana` versions
```

This happens when Anchor can't detect your Solana installation through `solana-install`.

## Solution Steps

### 1. Check Your Current Solana Installation
```bash
# Check if solana is in PATH
which solana

# Check version
solana --version

# Check config
solana config get
```

### 2. Install Solana via solana-install (Recommended)
```bash
# Install using the official installer
sh -c "$(curl -sSfL https://release.solana.com/v2.1.0/install)"

# Add to PATH if not already
export PATH="/root/.local/share/solana/install/active_release/bin:$PATH"

# Add to .bashrc for persistence
echo 'export PATH="/root/.local/share/solana/install/active_release/bin:$PATH"' >> ~/.bashrc
source ~/.bashrc

# Verify installation
solana --version
```

### 3. Alternative: Use System Solana Version
If you want to keep your current installation, update Anchor.toml:

```toml
[toolchain]
# Comment out solana_version to use system version
# solana_version = "2.1.0"
anchor_version = "0.31.1"
```

### 4. Set Anchor to Use Specific Solana Version
```bash
# Install specific Solana version via solana-install
solana-install init 2.1.0

# Or use your current version
solana-install init 2.3.10
```

### 5. Alternative Build Method (if above doesn't work)
```bash
# Try building with cargo directly
cargo build-sbf --manifest-path=Cargo.toml

# Or build each program separately
cd /mnt/c/Market\ place/Download\ solana-nft-marketplace111111/programe
cargo build-sbf

cd snp_arena
cargo build-sbf
```

### 6. Update Anchor.toml for System Solana
```toml
[provider]
cluster = "devnet"
wallet = "~/.config/solana/id.json"

[toolchain]
anchor_version = "0.31.1"
# Remove solana_version to use system installation
```

## Quick Fix Commands

Try these in order:

```bash
# 1. Install Solana via official installer
curl -sSfL https://release.solana.com/v2.1.0/install | sh
export PATH="/root/.local/share/solana/install/active_release/bin:$PATH"

# 2. Verify and try building
solana --version
anchor build

# 3. If still fails, try without solana_version in Anchor.toml
# Edit Anchor.toml to comment out solana_version line

# 4. Last resort - direct cargo build
cargo build-sbf
```

## Expected Output After Fix
```
anchor build
    Finished release [optimized] target(s)
    
Program nft_marketplace: /path/to/target/deploy/nft_marketplace.so
Program snp_arena: /path/to/target/deploy/snp_arena.so
```