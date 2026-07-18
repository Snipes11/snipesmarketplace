#!/bin/bash

# Debug script for Anchor build issues

echo "=== Current Directory ==="
pwd

echo -e "\n=== Listing files in current directory ==="
ls -la

echo -e "\n=== Checking for Cargo.toml files ==="
find . -name "Cargo.toml" -o -name "cargo.toml"

echo -e "\n=== Content of root Cargo.toml ==="
if [ -f "../Cargo.toml" ]; then
    echo "Found ../Cargo.toml:"
    cat ../Cargo.toml
elif [ -f "Cargo.toml" ]; then
    echo "Found ./Cargo.toml:"
    cat ./Cargo.toml
else
    echo "No Cargo.toml found in current or parent directory"
fi

echo -e "\n=== Checking Anchor.toml ==="
if [ -f "Anchor.toml" ]; then
    cat Anchor.toml
else
    echo "No Anchor.toml found"
fi

echo -e "\n=== Running anchor build with verbose output ==="
anchor build --verbose