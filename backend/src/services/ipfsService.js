const FormData = require('form-data');
const fetch = require('node-fetch');

class IPFSService {
  constructor() {
    this.pinataApiKey = process.env.PINATA_API_KEY;
    this.pinataSecretKey = process.env.PINATA_SECRET_KEY;
    this.pinataBaseUrl = 'https://api.pinata.cloud';
  }

  // Upload image to IPFS via Pinata
  async uploadImage(imageBuffer, filename) {
    try {
      if (!this.pinataApiKey || !this.pinataSecretKey) {
        throw new Error('Pinata API credentials not configured');
      }

      const formData = new FormData();
      formData.append('file', imageBuffer, {
        filename: filename,
        contentType: 'image/png'
      });

      const metadata = JSON.stringify({
        name: filename,
        keyvalues: {
          type: 'ai-generated-nft-image',
          created: new Date().toISOString()
        }
      });
      formData.append('pinataMetadata', metadata);

      const response = await fetch(`${this.pinataBaseUrl}/pinning/pinFileToIPFS`, {
        method: 'POST',
        headers: {
          'pinata_api_key': this.pinataApiKey,
          'pinata_secret_api_key': this.pinataSecretKey,
        },
        body: formData
      });

      if (!response.ok) {
        throw new Error(`IPFS upload failed: ${response.statusText}`);
      }

      const result = await response.json();
      return {
        success: true,
        ipfsHash: result.IpfsHash,
        url: `https://gateway.pinata.cloud/ipfs/${result.IpfsHash}`,
        gatewayUrl: `https://ipfs.io/ipfs/${result.IpfsHash}`
      };

    } catch (error) {
      console.error('IPFS image upload error:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  // Upload metadata JSON to IPFS
  async uploadMetadata(metadata) {
    try {
      if (!this.pinataApiKey || !this.pinataSecretKey) {
        throw new Error('Pinata API credentials not configured');
      }

      const response = await fetch(`${this.pinataBaseUrl}/pinning/pinJSONToIPFS`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'pinata_api_key': this.pinataApiKey,
          'pinata_secret_api_key': this.pinataSecretKey,
        },
        body: JSON.stringify({
          pinataContent: metadata,
          pinataMetadata: {
            name: `${metadata.name || 'NFT'}-metadata.json`,
            keyvalues: {
              type: 'ai-generated-nft-metadata',
              created: new Date().toISOString()
            }
          }
        })
      });

      if (!response.ok) {
        throw new Error(`Metadata upload failed: ${response.statusText}`);
      }

      const result = await response.json();
      return {
        success: true,
        ipfsHash: result.IpfsHash,
        url: `https://gateway.pinata.cloud/ipfs/${result.IpfsHash}`,
        gatewayUrl: `https://ipfs.io/ipfs/${result.IpfsHash}`
      };

    } catch (error) {
      console.error('IPFS metadata upload error:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  // Alternative: Upload to Arweave via Bundlr (if IPFS fails)
  async uploadToArweave(data, contentType = 'application/json') {
    try {
      // This is a placeholder for Arweave integration
      // You would use @bundlr-network/client here
      throw new Error('Arweave upload not implemented yet');
    } catch (error) {
      console.error('Arweave upload error:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  // Download image from URL and convert to buffer
  async downloadImageBuffer(imageUrl) {
    try {
      const response = await fetch(imageUrl);
      if (!response.ok) {
        throw new Error(`Failed to download image: ${response.statusText}`);
      }
      return await response.buffer();
    } catch (error) {
      console.error('Image download error:', error);
      throw error;
    }
  }

  // Complete upload flow: image + metadata
  async uploadCompleteNFT(imageUrl, metadata) {
    try {
      // Download image from AI generation URL
      const imageBuffer = await this.downloadImageBuffer(imageUrl);
      const filename = `${metadata.name.replace(/\s+/g, '-').toLowerCase()}.png`;

      // Upload image to IPFS
      const imageUpload = await this.uploadImage(imageBuffer, filename);
      if (!imageUpload.success) {
        throw new Error(imageUpload.error);
      }

      // Update metadata with IPFS image URL
      const completeMetadata = {
        ...metadata,
        image: imageUpload.url,
        external_url: imageUpload.gatewayUrl,
        properties: {
          ...metadata.properties,
          files: [{
            uri: imageUpload.url,
            type: 'image/png'
          }]
        }
      };

      // Upload metadata to IPFS
      const metadataUpload = await this.uploadMetadata(completeMetadata);
      if (!metadataUpload.success) {
        throw new Error(metadataUpload.error);
      }

      return {
        success: true,
        imageHash: imageUpload.ipfsHash,
        imageUrl: imageUpload.url,
        metadataHash: metadataUpload.ipfsHash,
        metadataUrl: metadataUpload.url,
        metadata: completeMetadata
      };

    } catch (error) {
      console.error('Complete NFT upload error:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }
}

module.exports = IPFSService;