# AI NFT Generator Setup Guide

## Overview
This AI NFT Generator allows users to create unique NFTs using artificial intelligence. It integrates with your existing Solana marketplace contract and supports DALL·E image generation, GPT-powered metadata creation, and IPFS storage.

## Features

### ✅ Implemented Features
- **AI Image Generation**: DALL·E 3 integration with 8 artistic styles
- **AI Metadata Generation**: GPT-4 powered name and description creation
- **IPFS Storage**: Automatic upload of images and metadata to IPFS via Pinata
- **Trait Customization**: Edit generated attributes before minting
- **Progress Tracking**: 4-step user flow with visual progress indicator
- **Marketplace Integration**: Uses existing `mintNftOnSolana` function
- **Professional UI**: Consistent with marketplace design system

### 🎨 Available Art Styles
1. **Realistic** - Photo-realistic imagery
2. **Anime** - Japanese animation style
3. **Digital Art** - Modern digital artwork
4. **3D Render** - Three-dimensional renders
5. **Oil Painting** - Classical art style
6. **Cyberpunk** - Futuristic neon aesthetic
7. **Fantasy** - Magical and mystical themes
8. **Minimalist** - Clean and simple design

## Setup Instructions

### 1. Install Dependencies

#### Backend
```bash
cd backend
npm install openai form-data node-fetch
```

#### Frontend
No additional dependencies needed - uses existing marketplace dependencies.

### 2. Configure Environment Variables

Create `backend/.env` from the provided template:

```bash
cp backend/.env.example backend/.env
```

#### Required API Keys

**OpenAI (Primary)**
1. Visit [OpenAI Platform](https://platform.openai.com/api-keys)
2. Create an API key
3. Add to `.env`: `OPENAI_API_KEY=your_key_here`

**Pinata IPFS (Storage)**
1. Visit [Pinata](https://www.pinata.cloud/)
2. Create account and get API keys
3. Add to `.env`:
   ```
   PINATA_API_KEY=your_api_key_here
   PINATA_SECRET_KEY=your_secret_key_here
   ```

**Stability AI (Backup)**
Optional backup provider:
1. Visit [Stability AI](https://platform.stability.ai/)
2. Get API key
3. Add to `.env`: `STABILITY_API_KEY=your_key_here`

### 3. Usage Flow

#### User Experience
1. **Describe**: User enters prompt and selects art style
2. **Generate**: AI creates image and metadata (30-60 seconds)
3. **Preview**: User reviews and can edit traits/attributes
4. **Mint**: NFT is uploaded to IPFS and minted on Solana

#### Technical Flow
1. Frontend sends prompt to `/api/generate-nft`
2. Backend calls OpenAI DALL·E 3 for image generation
3. Backend calls GPT-4 for metadata generation
4. User reviews and can customize traits
5. Frontend calls `/api/upload-ai-nft` for IPFS upload
6. Frontend calls existing `mintNftOnSolana` function
7. NFT is minted and listed on marketplace

## API Endpoints

### POST `/api/generate-nft`
Generate AI image and metadata.

**Request:**
```json
{
  "prompt": "A majestic dragon flying over mountains",
  "style": "fantasy",
  "generateMetadata": true
}
```

**Response:**
```json
{
  "success": true,
  "imageUrl": "https://oaidalleapi...",
  "metadata": {
    "name": "Mystic Dragon Soar",
    "description": "A powerful dragon...",
    "attributes": [...]
  },
  "revisedPrompt": "Enhanced prompt used..."
}
```

### POST `/api/upload-ai-nft`
Upload image and metadata to IPFS.

**Request:**
```json
{
  "imageUrl": "https://generated-image-url",
  "metadata": {
    "name": "NFT Name",
    "description": "Description",
    "attributes": []
  }
}
```

**Response:**
```json
{
  "success": true,
  "imageHash": "QmHash...",
  "imageUrl": "https://gateway.pinata.cloud/ipfs/QmHash...",
  "metadataHash": "QmMetaHash...",
  "metadataUrl": "https://gateway.pinata.cloud/ipfs/QmMetaHash..."
}
```

## Cost Considerations

### AI Generation Costs
- **DALL·E 3 HD**: ~$0.08 per image
- **GPT-4**: ~$0.01 per metadata generation
- **Total per NFT**: ~$0.09

### Storage Costs
- **Pinata IPFS**: Free tier includes 1GB storage
- **Ongoing**: ~$0.15/month per GB

### Solana Costs
- **Minting**: ~0.01-0.02 SOL per NFT
- **User configurable mint fee**: Default 0.01 SOL

## Error Handling

### Common Issues
1. **OpenAI API Limits**: Automatic fallback to Stability AI
2. **Content Policy**: Clear error messages for policy violations
3. **IPFS Upload Failures**: Retry mechanism included
4. **Network Issues**: Proper error states in UI

### Monitoring
- All errors logged to console
- User-friendly error messages
- Progress indicators during long operations

## Security Features

### Content Safety
- OpenAI built-in content filtering
- Prompt validation on backend
- User-facing error messages for policy violations

### API Security
- Environment variables for all sensitive keys
- CORS configuration for allowed origins
- Input validation on all endpoints

## Future Enhancements

### Potential Additions
1. **Multiple Images**: Generate 2-4 options per prompt
2. **Style Mixing**: Combine multiple art styles
3. **Batch Generation**: Create collections in bulk
4. **AI Upscaling**: Enhance image resolution
5. **Smart Pricing**: Dynamic mint fees based on generation cost
6. **Generation History**: Save user's previous creations
7. **Collaborative Generation**: Multi-user prompt building

### Integration Opportunities
1. **SNP Token Integration**: Use SNIPES tokens for generation fees
2. **Marketplace Features**: Featured AI collections
3. **Gaming Integration**: AI-generated game assets
4. **Social Features**: Share and remix prompts

## Navigation

The AI Mint page is accessible via:
- **Sidebar**: "AI Mint" menu item with robot icon
- **Direct URL**: `/ai-mint`
- **Mobile**: Responsive design included

## Testing

### Test Generation
1. Use simple prompts like "a cute cat"
2. Try different art styles
3. Verify IPFS uploads work
4. Test minting with connected wallet
5. Check marketplace listing

### Development Mode
For testing without API costs, you can:
1. Mock the OpenAI responses
2. Use local image files
3. Test IPFS uploads separately

## Support

For issues:
1. Check console logs for detailed errors
2. Verify API keys are correctly set
3. Ensure wallet is connected
4. Check network connection
5. Try different prompts if content policy violations occur