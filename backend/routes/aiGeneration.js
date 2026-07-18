const express = require('express');
const OpenAI = require('openai');
const fs = require('fs').promises;
const path = require('path');

const router = express.Router();

// Initialize OpenAI client with safety check
let openai = null;
try {
  if (process.env.OPENAI_API_KEY && process.env.OPENAI_API_KEY !== 'your-openai-api-key-here') {
    openai = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY
    });
    console.log('✅ OpenAI client initialized successfully');
  } else {
    console.log('⚠️ OpenAI API key not configured - AI generation will be simulated');
  }
} catch (error) {
  console.log('⚠️ OpenAI initialization failed:', error.message);
}

// Style mappings for DALL·E prompts
const STYLE_MODIFIERS = {
  'realistic': 'photorealistic, high resolution, detailed',
  'anime': 'anime style, manga art, Japanese animation',
  'digital-art': 'digital art, concept art, artstation',
  '3d-render': '3D render, Blender, Unreal Engine, ray tracing',
  'oil-painting': 'oil painting, classical art, Renaissance style',
  'cyberpunk': 'cyberpunk, neon lights, futuristic, digital punk',
  'fantasy': 'fantasy art, magical, ethereal, mystical',
  'minimalist': 'minimalist art, clean lines, simple composition'
};

// Generate NFT name and description
const generateMetadata = async (prompt, style) => {
  try {
    const completion = await openai.chat.completions.create({
      model: "gpt-4",
      messages: [
        {
          role: "system",
          content: `You are an expert NFT metadata generator. Generate creative names and descriptions for NFTs based on the given prompt and style. Return a JSON object with:
- name: A catchy, unique NFT name (2-4 words)
- description: A compelling description (2-3 sentences)
- attributes: Array of 3-5 relevant traits with trait_type and value

Make the name marketable and the description engaging for collectors.`
        },
        {
          role: "user",
          content: `Create NFT metadata for: "${prompt}" in ${style} style`
        }
      ],
      temperature: 0.8,
      max_tokens: 500
    });

    return JSON.parse(completion.choices[0].message.content);
  } catch (error) {
    console.error('Metadata generation error:', error);
    // Fallback metadata
    return {
      name: `AI Creation #${Date.now()}`,
      description: `A unique AI-generated NFT created with the prompt: "${prompt}"`,
      attributes: [
        { trait_type: "Style", value: style },
        { trait_type: "AI Generated", value: "Yes" },
        { trait_type: "Creation Date", value: new Date().toDateString() }
      ]
    };
  }
};

// Generate AI image using Pollinations.AI (free, no API key needed)
const generateWithPollinations = async (prompt, style) => {
  const fetch = require('node-fetch');
  const styleModifier = STYLE_MODIFIERS[style] || STYLE_MODIFIERS['realistic'];
  const enhancedPrompt = encodeURIComponent(`${prompt}, ${styleModifier}, high quality, detailed, NFT art`);
  
  // Pollinations.AI free API
  const imageUrl = `https://image.pollinations.ai/prompt/${enhancedPrompt}?width=1024&height=1024&seed=${Date.now()}&nologo=true`;
  
  return {
    success: true,
    imageUrl,
    provider: 'Pollinations.AI'
  };
};

// Generate AI image with DALL-E or fallback to free alternatives
router.post('/generate-nft', async (req, res) => {
  try {
    const { prompt, style = 'realistic', generateMetadata: includeMetadata = true } = req.body;

    if (!prompt || prompt.trim().length === 0) {
      return res.status(400).json({
        success: false,
        error: 'Prompt is required'
      });
    }

    let imageUrl = null;
    let revisedPrompt = prompt;
    let provider = 'Free AI Generator';

    // Try OpenAI first if available
    if (openai) {
      try {
        const styleModifier = STYLE_MODIFIERS[style] || STYLE_MODIFIERS['realistic'];
        const enhancedPrompt = `${prompt}, ${styleModifier}, high quality, detailed, NFT art`;

        console.log('Attempting OpenAI generation...');
        const imageResponse = await openai.images.generate({
          model: "dall-e-3",
          prompt: enhancedPrompt,
          n: 1,
          size: "1024x1024", 
          quality: "hd",
          style: style === 'realistic' ? 'natural' : 'vivid'
        });

        imageUrl = imageResponse.data[0].url;
        revisedPrompt = imageResponse.data[0].revised_prompt;
        provider = 'OpenAI DALL-E 3';
        console.log('✅ OpenAI generation successful');
      } catch (openaiError) {
        console.log('⚠️ OpenAI failed:', openaiError.message);
        // Fall through to free alternative
      }
    }

    // Use free alternative if OpenAI failed or not available
    if (!imageUrl) {
      console.log('🎨 Using free AI generator (Pollinations.AI)...');
      const result = await generateWithPollinations(prompt, style);
      imageUrl = result.imageUrl;
      provider = result.provider;
    }

    // Generate metadata (fallback if OpenAI not available)
    let metadata = null;
    if (includeMetadata) {
      if (openai) {
        try {
          metadata = await generateMetadata(prompt, style);
        } catch (metaError) {
          console.log('⚠️ Metadata generation failed, using fallback');
          metadata = {
            name: `AI NFT: ${prompt.substring(0, 30)}`,
            description: `An AI-generated NFT created with: "${prompt}" in ${style} style`,
            attributes: [
              { trait_type: "Style", value: style },
              { trait_type: "AI Generated", value: "Yes" },
              { trait_type: "Provider", value: provider },
              { trait_type: "Creation Date", value: new Date().toDateString() }
            ]
          };
        }
      } else {
        metadata = {
          name: `AI NFT: ${prompt.substring(0, 30)}`,
          description: `An AI-generated NFT created with: "${prompt}" in ${style} style`,
          attributes: [
            { trait_type: "Style", value: style },
            { trait_type: "AI Generated", value: "Yes" },
            { trait_type: "Provider", value: provider },
            { trait_type: "Creation Date", value: new Date().toDateString() }
          ]
        };
      }
    }

    res.json({
      success: true,
      imageUrl,
      metadata,
      revisedPrompt,
      provider
    });

  } catch (error) {
    console.error('AI generation error:', error);
    
    // Handle specific OpenAI errors
    if (error.code === 'content_policy_violation') {
      return res.status(400).json({
        success: false,
        error: 'Content policy violation. Please try a different prompt.'
      });
    }

    if (error.code === 'rate_limit_exceeded') {
      return res.status(429).json({
        success: false,
        error: 'Rate limit exceeded. Please try again in a moment.'
      });
    }

    res.status(500).json({
      success: false,
      error: error.message || 'Failed to generate NFT'
    });
  }
});

// Alternative generation endpoint using Stability AI (if OpenAI fails)
router.post('/generate-nft-stability', async (req, res) => {
  try {
    const { prompt, style = 'realistic' } = req.body;

    if (!process.env.STABILITY_API_KEY) {
      return res.status(500).json({
        success: false,
        error: 'Stability AI API key not configured'
      });
    }

    // Map styles to Stability AI style presets
    const stabilityStyles = {
      'realistic': 'photographic',
      'anime': 'anime',
      'digital-art': 'digital-art',
      '3d-render': '3d-model',
      'oil-painting': 'analog-film',
      'cyberpunk': 'neon-punk',
      'fantasy': 'fantasy-art',
      'minimalist': 'line-art'
    };

    const response = await fetch('https://api.stability.ai/v1/generation/stable-diffusion-xl-1024-v1-0/text-to-image', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${process.env.STABILITY_API_KEY}`,
      },
      body: JSON.stringify({
        text_prompts: [
          {
            text: prompt,
            weight: 1
          }
        ],
        cfg_scale: 7,
        height: 1024,
        width: 1024,
        steps: 30,
        samples: 1,
        style_preset: stabilityStyles[style] || 'photographic'
      })
    });

    if (!response.ok) {
      throw new Error('Stability AI request failed');
    }

    const responseJSON = await response.json();
    const base64Image = responseJSON.artifacts[0].base64;
    
    // Convert base64 to data URL
    const imageUrl = `data:image/png;base64,${base64Image}`;

    const metadata = await generateMetadata(prompt, style);

    res.json({
      success: true,
      imageUrl,
      metadata,
      provider: 'stability-ai'
    });

  } catch (error) {
    console.error('Stability AI generation error:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to generate NFT with Stability AI'
    });
  }
});

// Get generation history for user
router.get('/generation-history/:walletAddress', async (req, res) => {
  try {
    const { walletAddress } = req.params;
    
    // This would typically query a database
    // For now, return empty array
    res.json({
      success: true,
      generations: []
    });
  } catch (error) {
    console.error('History fetch error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch generation history'
    });
  }
});

// Upload generated NFT to IPFS and prepare for minting
router.post('/upload-ai-nft', async (req, res) => {
  try {
    const { imageUrl, metadata } = req.body;

    if (!imageUrl || !metadata) {
      return res.status(400).json({
        success: false,
        error: 'Image URL and metadata are required'
      });
    }

    // Upload to IPFS using Pinata
    const FormData = require('form-data');
    const fetch = require('node-fetch');
    
    // Fetch the image from URL
    const imageResponse = await fetch(imageUrl);
    const imageBuffer = await imageResponse.buffer();

    // Upload image to Pinata
    const imageFormData = new FormData();
    imageFormData.append('file', imageBuffer, {
      filename: `${metadata.name}.png`,
      contentType: 'image/png'
    });

    const imageUploadResponse = await fetch('https://api.pinata.cloud/pinning/pinFileToIPFS', {
      method: 'POST',
      headers: {
        'pinata_api_key': process.env.PINATA_API_KEY,
        'pinata_secret_api_key': process.env.PINATA_SECRET_KEY,
      },
      body: imageFormData
    });

    const imageUploadResult = await imageUploadResponse.json();
    
    if (!imageUploadResult.IpfsHash) {
      throw new Error('Failed to upload image to IPFS');
    }

    const ipfsImageUrl = `https://gateway.pinata.cloud/ipfs/${imageUploadResult.IpfsHash}`;

    // Update metadata with IPFS image URL
    const nftMetadata = {
      ...metadata,
      image: ipfsImageUrl
    };

    // Upload metadata to Pinata
    const metadataResponse = await fetch('https://api.pinata.cloud/pinning/pinJSONToIPFS', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'pinata_api_key': process.env.PINATA_API_KEY,
        'pinata_secret_api_key': process.env.PINATA_SECRET_KEY,
      },
      body: JSON.stringify(nftMetadata)
    });

    const metadataUploadResult = await metadataResponse.json();
    
    if (!metadataUploadResult.IpfsHash) {
      throw new Error('Failed to upload metadata to IPFS');
    }

    const ipfsMetadataUrl = `https://gateway.pinata.cloud/ipfs/${metadataUploadResult.IpfsHash}`;

    res.json({
      success: true,
      imageUrl: ipfsImageUrl,
      imageHash: imageUploadResult.IpfsHash,
      metadataUrl: ipfsMetadataUrl,
      metadataHash: metadataUploadResult.IpfsHash
    });

  } catch (error) {
    console.error('NFT upload error:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to upload NFT to IPFS'
    });
  }
});

module.exports = router;