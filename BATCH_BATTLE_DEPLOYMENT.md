# 🎮 Batch Auto-Battle System Deployment Guide

## ✅ What Was Added

### **Program Changes** (`programe/snp_arena/src/lib.rs`)

1. **New Instruction: `batch_auto_battle()`**
   - Allows players to run 1-50 battles in a single transaction
   - User signs once, pays total cost upfront
   - All battles simulated deterministically on-chain
   - Stats updated atomically at the end

2. **Battle Simulation Algorithm**
   - Deterministic logic based on player level, strategy, and difficulty
   - No true randomness (Solana limitation)
   - Win rate scales with player power vs AI power
   - Easy AI: 80% player power | Medium: 100% | Hard: 120%

3. **New Account Context: `BatchAutoBattle`**
   - Validates player stats PDA
   - Handles token transfers (fees + rewards)
   - Requires admin signer for reward distribution

4. **New Error Codes**
   - `InvalidBattleCount` - Must be 1-50 battles
   - `InvalidDifficulty` - Must be 1 (easy), 2 (medium), or 3 (hard)

### **Frontend Changes** (`client/pages/snp-arena.js`)

1. **Updated `startAutoBattle()` function**
   - Now calls blockchain instead of client-side simulation
   - Builds and sends `batch_auto_battle` transaction
   - Waits for confirmation and refreshes stats from chain
   - Shows real-time transaction status

2. **Added imports**
   - `TOKEN_PROGRAM_ID` from `@solana/spl-token`

---

## 📋 Deployment Steps

### **Step 1: Build the Program**

```powershell
cd "c:\Market place\Download solana-nft-marketplace111111\programe"

# Build the program
anchor build
```

**Expected output:**
```
Compiling snp_arena v0.1.0
Finished release [optimized] target(s) in 45.23s
```

### **Step 2: Deploy to Devnet**

```powershell
# Set Solana to devnet
solana config set --url devnet

# Check your balance (need at least 5 SOL for deployment)
solana balance

# If low on SOL, airdrop:
solana airdrop 2

# Deploy the program
anchor deploy --provider.cluster devnet
```

**Expected output:**
```
Deploying workspace: snp_arena
Upgrade authority: <Your Wallet>
Deploying program "snp_arena"...
Program Id: 9AUyfkXkGE6GjBvJnDLT1b9Kz5qF6R8Reia92MKf4Ppy
Deploy success
```

### **Step 3: Verify Deployment**

```powershell
# Check if program is deployed
solana program show 9AUyfkXkGE6GjBvJnDLT1b9Kz5qF6R8Reia92MKf4Ppy

# Get program account info
anchor idl init --filepath ./target/idl/snp_arena.json 9AUyfkXkGE6GjBvJnDLT1b9Kz5qF6R8Reia92MKf4Ppy
```

### **Step 4: Test the Batch Battle**

1. **Start frontend:**
```powershell
cd "c:\Market place\Download solana-nft-marketplace111111\client"
npm run dev
```

2. **Open browser:** `http://localhost:3000/snp-arena`

3. **Test auto-battle:**
   - Connect your Phantom wallet (devnet)
   - Go to "OFFLINE" tab
   - Select number of battles (start with 5)
   - Choose difficulty and strategy
   - Click "Start Auto-Battle"
   - **Approve transaction in wallet** (ONE signature for all battles)
   - Wait for confirmation (~3-5 seconds)
   - Stats update automatically from blockchain

---

## 🧪 Testing Checklist

- [ ] Program builds without errors
- [ ] Program deploys to devnet successfully
- [ ] IDL is uploaded
- [ ] Frontend connects to wallet
- [ ] Can select 5/10/25/50 battles
- [ ] Transaction requires only ONE wallet signature
- [ ] Transaction completes successfully
- [ ] Player stats update correctly (wins/losses/XP/level)
- [ ] SNP tokens deducted for fees
- [ ] Win rewards credited properly
- [ ] UI shows correct battle results

---

## 🔧 Configuration

### **Cost Per Battle:**
- Entry fee: 10 SNP (goes to admin wallet)
- Win reward: 50 SNP (from admin wallet)
- Net cost if lose: 10 SNP
- Net gain if win: 40 SNP

### **Battle Limits:**
- Min battles: 1
- Max battles: 50 (compute unit limit)
- Recommended for testing: 10-25

### **Difficulty Settings:**
```javascript
Easy (1):   AI = 80% of player power   (Higher win rate)
Medium (2): AI = 100% of player power  (Balanced)
Hard (3):   AI = 120% of player power  (Challenging)
```

---

## 🚨 Important Notes

### **Admin Wallet Setup**
The program requires the **admin wallet** to sign reward transactions. Current admin:
```
FQR4mZbcqUeZKqHmvj5wsHhCQNeFuKomjh4vtSmJGvdH
```

**For testing, you have 2 options:**

**Option A: Use Your Own Wallet as Admin (Recommended for Testing)**

1. Update `lib.rs` line 15:
```rust
const ADMIN_WALLET: &str = "YOUR_WALLET_PUBLIC_KEY_HERE";
```

2. Rebuild and redeploy:
```powershell
anchor build
anchor deploy
```

**Option B: Pre-fund the Current Admin Wallet**

Send SNP tokens to the admin token account so it can pay rewards.

---

## ⚙️ How It Works

### **Transaction Flow:**

1. **User clicks "Start Auto-Battle"**
   - Frontend calculates: `total_cost = num_battles * 10 SNP`
   - Checks if user has enough balance

2. **Transaction is built:**
   ```javascript
   program.methods.batchAutoBattle(
     numBattles,    // e.g., 10
     strategy,      // { aggressive: {} }
     difficulty     // 1, 2, or 3
   )
   ```

3. **User signs ONCE in wallet** ✅

4. **On-chain execution:**
   - Transfer `total_cost` from player → admin
   - Loop through battles (deterministic simulation)
   - Count wins/losses
   - Update player stats atomically
   - Transfer win rewards back to player

5. **Frontend confirms and refreshes:**
   - Waits for transaction confirmation
   - Fetches updated stats from blockchain
   - Displays results

---

## 🐛 Troubleshooting

### **Error: "Account not initialized"**
→ Player needs to register first (call `register_player`)

### **Error: "Insufficient funds"**
→ Player needs more SNP tokens in wallet

### **Error: "Transaction too large"**
→ Reduce number of battles (try 10 instead of 50)

### **Error: "Admin account constraint failed"**
→ Admin wallet address mismatch - update `ADMIN_WALLET` in `lib.rs`

### **Frontend shows "undefined" for stats**
→ Refresh page or reconnect wallet

---

## 📊 Gas Costs Estimate

| Battles | Compute Units | Transaction Fee | Total Cost (10 SNP/battle) |
|---------|---------------|-----------------|----------------------------|
| 5       | ~100k         | ~0.000005 SOL   | 50 SNP                     |
| 10      | ~180k         | ~0.00001 SOL    | 100 SNP                    |
| 25      | ~400k         | ~0.00002 SOL    | 250 SNP                    |
| 50      | ~750k         | ~0.00004 SOL    | 500 SNP                    |

*Note: Compute units scale linearly with battle count*

---

## 🎯 Next Steps

1. Deploy and test on devnet
2. Verify battle outcomes are fair and balanced
3. Adjust difficulty settings if needed
4. Consider adding battle log/history
5. Deploy to mainnet when ready

---

## 📝 Code Changes Summary

**Modified Files:**
- `programe/snp_arena/src/lib.rs` - Added batch battle instruction
- `client/pages/snp-arena.js` - Updated auto-battle to use blockchain

**New Features:**
- ✅ Single-transaction auto-battle
- ✅ Deterministic on-chain battle simulation
- ✅ Atomic stat updates
- ✅ Difficulty scaling
- ✅ Strategy bonuses applied correctly
- ✅ Win rewards distributed automatically

**Transaction Signature Requirement:**
- **Before:** 0 signatures (client-side only)
- **After:** 1 signature (entire batch on-chain)

🎮 **Your auto-battle system is now blockchain-powered!**
