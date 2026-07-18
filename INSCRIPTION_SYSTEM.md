# Inscription System Documentation

## Overview

The inscription system allows users to create permanent, immutable content on the Solana blockchain with full ownership, royalties, and marketplace functionality.

## Features

✅ **On-Chain Content Storage** - Content hash (SHA-256) stored permanently on-chain  
✅ **Multiple Content Types** - Support for text, HTML, JSON, CSS, JavaScript, and SVG  
✅ **Royalty System** - Creators earn 0-50% royalties on secondary sales  
✅ **Marketplace Integration** - List, unlist, buy, and update prices  
✅ **Fee Distribution** - Platform fees go to admin, royalties to creators  
✅ **Size Validation** - Content limited to 1-1000 bytes for efficiency  

## Program Structure

### Smart Contract: `programe/nft_marketplace/src/lib.rs`

#### Instructions

1. **create_inscription**
   - Creates a new inscription with content hash
   - Parameters: `content_hash`, `content_type`, `size`, `royalty_percentage`, `creation_fee`
   - Fee: 0.001 SOL (goes to marketplace admin)
   - Validation: Size 1-1000 bytes, royalty 0-50%

2. **list_inscription**
   - Lists inscription for sale on marketplace
   - Only creator can list
   - Sets price in lamports

3. **unlist_inscription**
   - Removes inscription from marketplace
   - Only creator can unlist
   - Resets price to 0

4. **buy_inscription**
   - Purchases listed inscription
   - Transfers ownership to buyer
   - Fee distribution:
     - Platform fee (1.5%) → admin wallet
     - Royalty (creator-defined %) → original creator
     - Remaining → seller

5. **update_inscription_price**
   - Updates price of listed inscription
   - Only creator can update

### Frontend: `client/pages/create-inscription.js`

#### UI Components

- **Content Type Selector** - Choose from 6 supported types
- **Content Editor** - Textarea with real-time size validation
- **File Upload** - Drag-drop support (max 1000 bytes)
- **Metadata Form** - Title, description, tags, royalty %
- **Preview** - Live preview for HTML, SVG, JSON
- **Cost Estimation** - Real-time cost breakdown

#### Features

- Real-time validation
- SHA-256 content hashing
- Wallet connection required
- Transaction confirmation with explorer links
- Form reset after successful creation

## Setup & Deployment

### 1. Build the Program

```bash
cd programe/nft_marketplace
anchor build
```

### 2. Deploy to Devnet

```bash
anchor deploy --provider.cluster devnet
```

### 3. Initialize Marketplace

```bash
cd programe
node initialize-marketplace.js
```

This creates the marketplace PDA with:
- Admin wallet: `FQR4mZbcqUeZKqHmvj5wsHhCQNeFuKomjh4vtSmJGvdH`
- Seller fee: 1.5%
- Creator royalty: 5%
- SNP holder discount: 10%

### 4. Update Frontend (if program ID changes)

Edit `client/pages/create-inscription.js`:
```javascript
const PROGRAM_ID = new PublicKey("YOUR_NEW_PROGRAM_ID");
```

### 5. Start Frontend

```bash
cd client
npm run dev
```

Visit: `http://localhost:3001/create-inscription`

## Usage Flow

### Creating an Inscription

1. **Connect Wallet** - Use Phantom or Solflare wallet
2. **Select Content Type** - Choose from 6 types
3. **Add Content** - Type or upload file (max 1000 bytes)
4. **Set Metadata** - Title, description, tags (optional)
5. **Set Royalty** - 0-50% for secondary sales
6. **Review Cost** - ~0.002 SOL (creation fee + rent)
7. **Create** - Sign transaction
8. **Confirm** - View on Solana Explorer

### Listing an Inscription

```javascript
// TODO: Add listing UI
// For now, inscriptions are created but not automatically listed
// Future: Add list button on inscription details page
```

### Buying an Inscription

```javascript
// TODO: Add marketplace browsing UI
// Future: Display all listed inscriptions with buy buttons
```

## Technical Details

### Account Structure

```rust
pub struct Inscription {
    pub creator: Pubkey,              // 32 bytes - current owner
    pub content_hash: [u8; 32],       // 32 bytes - SHA-256 hash
    pub content_type: [u8; 32],       // 32 bytes - MIME type
    pub size: u32,                    // 4 bytes - content size
    pub timestamp: i64,               // 8 bytes - creation time
    pub royalty_percentage: u16,      // 2 bytes - 0-5000 (0-50%)
    pub is_listed: bool,              // 1 byte - marketplace status
    pub price: u64,                   // 8 bytes - listing price
}
// Total: 119 bytes + 8 byte discriminator = 127 bytes
```

### Marketplace PDA

- Seed: `"marketplace"`
- Program ID: `4XjHGsWrcAhj64scByLonsA1kc6SACDxGiYvgrVLk6TJ`
- Derived: `PublicKey.findProgramAddress([Buffer.from("marketplace")], PROGRAM_ID)`

### Content Hashing

```javascript
const contentBytes = new TextEncoder().encode(content);
const hashBuffer = await crypto.subtle.digest('SHA-256', contentBytes);
const contentHash = Array.from(new Uint8Array(hashBuffer));
```

### Fee Distribution

| Action | Platform Fee | Royalty | Creator Receives |
|--------|-------------|---------|-----------------|
| Create | 0.001 SOL → Admin | - | - |
| First Sale | 1.5% → Admin | 0% | 98.5% |
| Resale | 1.5% → Admin | Creator % | Seller receives rest |

## Error Codes

| Code | Name | Description |
|------|------|-------------|
| 0x1770 | InvalidContentSize | Size not in 1-1000 bytes range |
| 0x1771 | InvalidRoyaltyPercentage | Royalty > 50% |
| 0x1772 | InvalidContentType | Content type too long or invalid |
| 0x1773 | AlreadyListed | Inscription already listed |
| 0x1774 | NotListed | Inscription not listed |
| 0x1775 | UnauthorizedCreator | Only creator can perform action |
| 0x1776 | InvalidCreationFee | Creation fee incorrect |

## Security Considerations

1. **Content Hash Verification** - Only hash stored on-chain, actual content stored off-chain
2. **Size Limits** - Max 1000 bytes prevents spam and high costs
3. **Royalty Cap** - Max 50% prevents excessive fees
4. **Creator Authorization** - Only creator can list/unlist/update
5. **Fee Validation** - Creation fee must match exact amount

## Future Enhancements

- [ ] Inscription browsing page
- [ ] Marketplace listing UI
- [ ] Buy inscription functionality in frontend
- [ ] Inscription details page with metadata
- [ ] IPFS/Arweave integration for content storage
- [ ] Batch inscription creation
- [ ] Inscription collections
- [ ] Search and filter by content type
- [ ] Analytics dashboard
- [ ] Creator profiles

## Testing

### Manual Testing Checklist

- [ ] Create inscription with each content type
- [ ] Verify content hash matches SHA-256
- [ ] Test size validation (1-1000 bytes)
- [ ] Test royalty validation (0-50%)
- [ ] Verify creation fee transfer to admin
- [ ] Test listing inscription
- [ ] Test unlisting inscription
- [ ] Test buying inscription
- [ ] Test update price
- [ ] Verify fee distribution on purchase

### Test Accounts

- Admin: `FQR4mZbcqUeZKqHmvj5wsHhCQNeFuKomjh4vtSmJGvdH`
- Program: `4XjHGsWrcAhj64scByLonsA1kc6SACDxGiYvgrVLk6TJ`
- Marketplace PDA: (Derive with seed "marketplace")

## Support & Resources

- Solana Explorer (Devnet): https://explorer.solana.com/?cluster=devnet
- Anchor Documentation: https://www.anchor-lang.com/
- Frontend: http://localhost:3001/create-inscription

## License

MIT
