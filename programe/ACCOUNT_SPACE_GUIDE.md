# Account Space Calculation Guide

## Fixed Sizes Reference
- **Discriminator**: 8 bytes (always)
- **Pubkey**: 32 bytes
- **u64**: 8 bytes
- **u32**: 4 bytes
- **u16**: 2 bytes
- **u8**: 1 byte
- **bool**: 1 byte
- **Option<T>**: 1 byte + size_of(T)
- **Enum (simple)**: 1 byte

## Variable Sizes
- **String**: 4 bytes (length) + max UTF-8 bytes
- **Vec<T>**: 4 bytes (length) + (max_elements × size_of(T))

## Account Space Calculations

### NFT Marketplace Accounts

#### Marketplace
```rust
pub struct Marketplace {
    pub admin: Pubkey,        // 32 bytes
    pub seller_fee: u16,      // 2 bytes
    pub creator_royalty: u16, // 2 bytes
    pub token_discount: u16,  // 2 bytes
    pub token_mint: Pubkey,   // 32 bytes
}
// Total: 8 + 32 + 2 + 2 + 2 + 32 = 78 bytes
// Allocation: space = 8 + 32 + 2 + 2 + 2 + 32 = 78 ✅
```

#### Listing
```rust
pub struct Listing {
    pub nft_mint: Pubkey,  // 32 bytes
    pub seller: Pubkey,    // 32 bytes
    pub price: u64,        // 8 bytes
    pub is_active: bool,   // 1 byte
}
// Total: 8 + 32 + 32 + 8 + 1 = 81 bytes
// Allocation: space = 8 + 32 + 32 + 8 + 1 = 81 ✅
```

### SNP Arena Accounts

#### BattleState
```rust
pub struct BattleState {
    pub player1: Pubkey,      // 32 bytes
    pub player2: Pubkey,      // 32 bytes
    pub winner: Pubkey,       // 32 bytes
    pub stake_amount: u64,    // 8 bytes
    pub entry_fee: u64,       // 8 bytes
    pub status: BattleStatus, // 1 byte (enum)
    pub bump: u8,             // 1 byte
}
// Total: 8 + 32 + 32 + 32 + 8 + 8 + 1 + 1 = 122 bytes
// Allocation: space = 8 + 32 + 32 + 32 + 8 + 8 + 1 + 1 + 50 = 172 bytes ✅
// (50 byte buffer for future fields)
```

#### PlayerStats
```rust
pub struct PlayerStats {
    pub owner: Pubkey,      // 32 bytes
    pub exp: u64,           // 8 bytes
    pub level: u32,         // 4 bytes
    pub wins: u32,          // 4 bytes
    pub losses: u32,        // 4 bytes
    pub win_streak: u32,    // 4 bytes
}
// Total: 8 + 32 + 8 + 4 + 4 + 4 + 4 = 64 bytes
// Allocation: space = 8 + 32 + 8 + 4 + 4 + 4 + 4 + 50 = 114 bytes ✅
// (50 byte buffer for badges, achievements, etc.)
```

## Best Practices

### 1. Always Add Buffer Space
For accounts that might grow in the future, add 50-200 bytes buffer:
```rust
space = calculated_size + buffer_size
```

### 2. Common Buffer Sizes
- **Simple accounts**: +50 bytes
- **Game accounts**: +100-200 bytes  
- **Complex accounts with vectors**: +200-500 bytes

### 3. Double-Check Dynamic Fields
For any `Vec<T>` or `String`:
- Estimate maximum realistic size
- Add extra buffer for safety
- Consider growth over time

### 4. Validation Checklist
Before deployment:
- [ ] Calculate exact byte size for each field
- [ ] Add appropriate buffer space
- [ ] Test with maximum realistic data
- [ ] Verify no "account data too small" errors

## Common Mistakes

❌ **Under-allocating dynamic fields**
```rust
pub description: String, // Could be any length!
space = 8 + 4  // Only 4 bytes for length, no content
```

✅ **Proper dynamic field allocation**
```rust
pub description: String, // Max 256 chars
space = 8 + 4 + 256  // 4 bytes length + 256 content
```

❌ **Forgetting discriminator**
```rust
space = 32 + 8 + 4  // Missing the +8 for discriminator
```

✅ **Including discriminator**
```rust
space = 8 + 32 + 8 + 4  // +8 discriminator at start
```

❌ **No buffer for future updates**
```rust
space = exact_calculated_size  // No room to grow
```

✅ **Buffer for future fields**
```rust
space = exact_calculated_size + 100  // Room for new fields
```