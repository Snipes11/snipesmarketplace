# SNP Arena - Hybrid On-Chain Upgrade

## Overview
Upgraded the SNP Arena program to support hybrid on-chain features while keeping practice modes off-chain for cost efficiency.

## New On-Chain Features

### 1. **Player Inventory System** ✅
- **Instruction**: `purchase_item(item_id, price)`
- **What it does**: Transfers real SNP tokens from player to store wallet, adds item to on-chain inventory
- **Account**: `PlayerInventory` PDA stores up to 50 items per player
- **Cost**: ~0.005 SOL rent + ~0.000005 SOL per transaction

### 2. **Equipment/Loadout System** ✅
- **Instruction**: `equip_items(weapon_id, armor_id, boost_id)`
- **What it does**: Equips items from inventory to 3 loadout slots (weapon, armor, boost)
- **Account**: `PlayerLoadout` PDA stores currently equipped items
- **Features**: Automatically unequips previous items, marks items as equipped/unequipped
- **Cost**: ~0.001 SOL rent + ~0.000005 SOL per transaction

### 3. **Battle Strategy System** ✅
- **Instruction**: `set_strategy(strategy)`
- **What it does**: Sets player's battle strategy (Aggressive/Defensive/Balanced)
- **Storage**: Stored in `PlayerStats` account
- **Strategies**:
  - **Aggressive**: +20% attack power
  - **Defensive**: +10% all stats
  - **Balanced**: +15% all stats (default)
- **Cost**: ~0.000005 SOL per transaction

### 4. **Initialization Instructions** ✅
- **`init_inventory()`**: Must be called once after registration to create inventory account
- **`init_loadout()`**: Must be called once after registration to create loadout account
- **Cost**: One-time rent costs (~0.006 SOL total)

## Updated Data Structures

### PlayerStats (Expanded)
```rust
pub struct PlayerStats {
    pub owner: Pubkey,
    pub exp: u64,
    pub level: u32,
    pub wins: u32,
    pub losses: u32,
    pub win_streak: u32,
    pub current_strategy: BattleStrategy,  // NEW
}
```

### PlayerInventory (NEW)
```rust
pub struct PlayerInventory {
    pub owner: Pubkey,
    pub items: Vec<InventoryItem>,  // Max 50 items
}

pub struct InventoryItem {
    pub item_id: u8,
    pub item_type: ItemType,
    pub equipped: bool,
    pub purchase_timestamp: i64,
}
```

### PlayerLoadout (NEW)
```rust
pub struct PlayerLoadout {
    pub owner: Pubkey,
    pub weapon_id: Option<u8>,
    pub armor_id: Option<u8>,
    pub boost_id: Option<u8>,
}
```

### BattleStrategy (NEW)
```rust
pub enum BattleStrategy {
    Aggressive,  // +20% attack
    Defensive,   // +10% all stats
    Balanced,    // +15% all stats
}
```

### ItemType (NEW)
```rust
pub enum ItemType {
    Powerup,   // IDs 1-11
    Weapon,    // IDs 19-24
    Armor,     // IDs 25-30
    Boost,     // IDs 4-5, 12-15
    Cosmetic,  // IDs 6-8, 16-18
}
```

## Deployment Steps

### 1. Build the Program
```bash
cd programe
anchor build
```

### 2. Deploy to Devnet
```bash
anchor deploy --provider.cluster devnet
```

### 3. Update IDL
```bash
# Copy new IDL to frontend
cp target/idl/snp_arena.json ../client/idl/
```

### 4. Frontend Integration Required
Update `client/utils/anchorClient.js` to add:
- `initInventoryOnChain()` - Initialize player inventory
- `initLoadoutOnChain()` - Initialize player loadout
- `purchaseItemOnChain()` - Already exists, should work with new instruction
- `equipItemsOnChain()` - Equip items from inventory
- `setStrategyOnChain()` - Set battle strategy

## Hybrid Approach: What's On-Chain vs Off-Chain

### ✅ **ON-CHAIN** (Blockchain Transactions)
1. **Create Battle** - Real SNP stakes in escrow
2. **Join Battle** - Real SNP entry fee + stake
3. **End Battle** - Distribute prizes, update stats/XP
4. **Purchase Store Items** - Real SPL token transfers
5. **Equip Items** - Update on-chain loadout
6. **Set Strategy** - Store strategy preference
7. **Player Registration** - Initialize stats account
8. **Inventory Management** - Track owned items

### ❌ **OFF-CHAIN** (Simulated/Practice)
1. **Quick Match** - AI battles for practice (no real SNP cost)
2. **Auto-Battle** - Automated practice battles
3. **Training Modes** - Free XP grinding (simulated)
4. **Leaderboard** - Cached from on-chain data, displayed via backend
5. **Local Loadout Testing** - Try loadouts before equipping on-chain

## Cost Analysis

### One-Time Setup (Per Player):
- Register Player: ~0.002 SOL
- Initialize Inventory: ~0.005 SOL
- Initialize Loadout: ~0.001 SOL
- **Total: ~0.008 SOL** (~$1.60 at $200/SOL)

### Per-Transaction Costs:
- Purchase Item: ~0.000005 SOL + item price in SNP
- Equip Items: ~0.000005 SOL
- Set Strategy: ~0.000005 SOL
- Create Battle: ~0.00001 SOL + 85 SNP (75 stake + 10 fee)
- Join Battle: ~0.00001 SOL + 85 SNP
- End Battle: ~0.00001 SOL (called by winner)

## Security Features

1. **Store Validation**: Only admin wallet can receive store purchases
2. **Inventory Limits**: Max 50 items per player
3. **Ownership Checks**: Can only equip items you own
4. **Type Validation**: Items can only be equipped to correct slots
5. **Auto-Unequip**: Previous item automatically unequipped when equipping new one

## Item ID Mapping

The program automatically determines item type from ID:
- **1-11**: Powerups (Attack Boost, Defense Shield, Speed Potion, Critical Strike, Health Elixir, Fury Buff)
- **19-24**: Weapons (Iron Sword, Lightning Spear, Dragon Blade, Shadow Dagger, Holy Hammer, Void Staff)
- **25-30**: Armor (Leather Vest, Steel Plate, Dragon Scale, Crystal Guard, Shadow Armor, Titan Plate)
- **4-5, 12-15**: Boosts (XP Multiplier, Currency Booster, Mega XP, Lucky Charm, Victory Streak, Gem Generator)
- **6-8, 16-18**: Cosmetics (Golden Crown, Dragon Wings, Cyber Armor, Shadow Cloak, Phoenix Aura, Ice Crown)

## Testing Checklist

Before deploying to mainnet:
- [ ] Test player registration
- [ ] Test inventory initialization
- [ ] Test loadout initialization
- [ ] Test store purchase with real SNP transfer
- [ ] Test equipping items (weapon, armor, boost)
- [ ] Test unequipping previous items automatically
- [ ] Test strategy setting
- [ ] Test battle creation with equipped loadout
- [ ] Test inventory full error (50+ items)
- [ ] Test equipping unowned item error
- [ ] Verify admin wallet receives store payments
- [ ] Test leaderboard query from on-chain accounts

## Next Steps

1. **Build & Deploy**: `anchor build && anchor deploy`
2. **Update Frontend**: Add new instructions to `anchorClient.js`
3. **Test on Devnet**: Complete testing checklist
4. **Update UI**: Show on-chain inventory/loadout status
5. **Add Leaderboard Query**: Fetch PlayerStats accounts on-chain
6. **Document User Flow**: Guide players through registration → inventory → loadout → battles

## Future Enhancements (Optional)

- [ ] Add item stats (attack/defense values) on-chain
- [ ] Implement item trading between players
- [ ] Add achievements/badges system
- [ ] Create NFT versions of rare items
- [ ] Add seasonal leaderboard rewards
- [ ] Implement guild/team battles
- [ ] Add item crafting/upgrading

---

**Program ID**: `DpJnGz6GJXKpX2kPAn92Vd8qAebWbJMseUqALN2GtaMT`  
**Network**: Solana Devnet  
**Token**: SNP (6 decimals)  
**Store Wallet**: `FQR4mZbcqUeZKqHmvj5wsHhCQNeFuKomjh4vtSmJGvdH`
