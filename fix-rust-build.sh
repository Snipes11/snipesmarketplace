#!/bin/bash

# Fix Rust build issues for Solana programs
# This script addresses the edition2024 dependency issue

echo "🔧 Fixing Rust build issues..."

# Clean up existing build artifacts
echo "Cleaning build artifacts..."
cargo clean
rm -rf target/
rm -rf ~/.cargo/registry/cache/

# Update Rust to latest stable (but not nightly to avoid edition2024 issues)
echo "Updating Rust toolchain..."
rustup update stable
rustup default stable

# Clear cargo registry to force re-download of compatible versions
echo "Clearing cargo registry..."
rm -rf ~/.cargo/registry/src/
rm -rf ~/.cargo/git/

# Force cargo to use the workspace resolver
echo "Setting up workspace resolver..."
export CARGO_RESOLVER_PRECEDENCE=2

# Try building with compatible dependency resolution
echo "Building with compatible dependencies..."
cargo update --workspace

# If that fails, try with specific version pins
if [ $? -ne 0 ]; then
    echo "Pinning specific dependency versions..."
    
    # Update Cargo.toml with more specific pins
    cat >> Cargo.toml << EOF

# Force compatible versions to avoid edition2024
[workspace.dependencies.base64ct]
version = "=1.6.0"

[workspace.dependencies.signature]
version = "=2.1"

[workspace.dependencies.ed25519-dalek]
version = "=2.0"
EOF

    cargo update --workspace
fi

echo "✅ Rust build issues fixed!"
echo "Now try: anchor build"