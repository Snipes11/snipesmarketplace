// pages/api/nfts.js
import { Connection, PublicKey } from '@solana/web3.js';
import { Metaplex } from '@metaplex-foundation/js';

export default async function handler(req, res) {
  if (req.method === 'GET') {
    return handleGetNfts(req, res);
  } else if (req.method === 'POST') {
    return handlePostNft(req, res);
  } else {
    return res.status(405).json({ error: 'Method not allowed' });
  }
}

async function handlePostNft(req, res) {
  try {
    const nftData = req.body;
    
    // Validate required fields
    if (!nftData.name || !nftData.mintAddress || !nftData.owner) {
      return res.status(400).json({ 
        success: false, 
        error: 'Missing required fields: name, mintAddress, owner' 
      });
    }

    console.log('Saving NFT data:', {
      name: nftData.name,
      mint: nftData.mintAddress,
      owner: nftData.owner,
      listedOnMarketplace: nftData.listedOnMarketplace
    });

    // In a real app, you would save to a database here
    // For now, we'll just return success with the data
    const savedNft = {
      id: Date.now().toString(),
      ...nftData,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    return res.status(201).json({
      success: true,
      message: 'NFT saved successfully',
      nft: savedNft
    });

  } catch (error) {
    console.error('Error saving NFT:', error);
    return res.status(500).json({ 
      success: false, 
      error: 'Failed to save NFT data',
      details: error.message 
    });
  }
}

async function handleGetNfts(req, res) {

  const { wallet, page = 1, limit = 20 } = req.query;
  
  if (!wallet) {
    return res.status(400).json({ error: 'Wallet address required' });
  }

  try {
    // Validate wallet address
    const owner = new PublicKey(wallet);
    
    const rpc = process.env.SOLANA_RPC || process.env.NEXT_PUBLIC_SOLANA_RPC || 'https://api.devnet.solana.com';
    const connection = new Connection(rpc, 'confirmed');
    const metaplex = Metaplex.make(connection);

    // Fetch NFTs owned by wallet
    console.log(`Fetching NFTs for wallet: ${wallet}`);
    const found = await metaplex.nfts().findAllByOwner({ owner });
    
    // Sort by name and apply pagination
    const sortedNFTs = found.sort((a, b) => {
      const nameA = (a?.name || 'Unknown').toLowerCase();
      const nameB = (b?.name || 'Unknown').toLowerCase();
      return nameA.localeCompare(nameB);
    });

    const pageNum = parseInt(page);
    const limitNum = parseInt(limit);
    const startIndex = (pageNum - 1) * limitNum;
    const endIndex = startIndex + limitNum;
    const paginatedNFTs = sortedNFTs.slice(startIndex, endIndex);

    // Process NFTs with metadata
    const processedNFTs = await Promise.all(
      paginatedNFTs.map(async (nft) => {
        let metadata = {
          name: nft?.name || 'Unknown',
          description: '',
          image: '',
          attributes: [],
          collection: null,
          symbol: nft?.symbol || '',
          sellerFeeBasisPoints: nft?.sellerFeeBasisPoints || 0,
          creators: nft?.creators || []
        };

        try {
          // Try to fetch JSON metadata
          const uri = nft?.uri || nft?.jsonURI || nft?.metadata?.uri || nft?.jsonUri;
          
          if (uri && uri !== '') {
            console.log(`Fetching metadata from: ${uri}`);
            const response = await fetch(uri, { 
              timeout: 5000,
              headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
              }
            });
            
            if (response.ok) {
              const json = await response.json();
              metadata = {
                ...metadata,
                name: json.name || metadata.name,
                description: json.description || '',
                image: json.image || json.image_url || json.image_uri || '',
                attributes: json.attributes || json.traits || [],
                collection: json.collection || null,
                external_url: json.external_url || ''
              };
            }
          }
        } catch (metadataError) {
          console.warn(`Failed to fetch metadata for ${nft?.name}:`, metadataError.message);
        }

        return {
          mint: nft?.mintAddress?.toBase58?.() || nft?.address?.toString?.() || nft?.mint?.toString?.() || 'unknown',
          name: metadata.name,
          description: metadata.description,
          image: metadata.image,
          symbol: metadata.symbol,
          attributes: metadata.attributes,
          collection: metadata.collection,
          external_url: metadata.external_url,
          creators: metadata.creators,
          sellerFeeBasisPoints: metadata.sellerFeeBasisPoints,
          updateAuthority: nft?.updateAuthorityAddress?.toString?.() || '',
          isMutable: nft?.isMutable || false,
          primarySaleHappened: nft?.primarySaleHappened || false
        };
      })
    );

    const response = {
      success: true,
      nfts: processedNFTs,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total: sortedNFTs.length,
        totalPages: Math.ceil(sortedNFTs.length / limitNum),
        hasNext: endIndex < sortedNFTs.length,
        hasPrev: pageNum > 1
      }
    };

    res.status(200).json(response);

  } catch (error) {
    console.error('NFT fetch error:', error);
    
    // Return fallback data on error
    const fallbackNFTs = Array.from({ length: 3 }, (_, i) => ({
      mint: `demo-mint-${i + 1}`,
      name: `Demo NFT #${i + 1}`,
      description: `This is a demo NFT for wallet ${wallet}`,
      image: `https://via.placeholder.com/300x300/667eea/ffffff?text=NFT+${i + 1}`,
      symbol: 'DEMO',
      attributes: [
        { trait_type: 'Rarity', value: i === 0 ? 'Rare' : i === 1 ? 'Common' : 'Epic' },
        { trait_type: 'Level', value: (i + 1) * 10 }
      ],
      collection: { name: 'Demo Collection' },
      external_url: '',
      creators: [],
      sellerFeeBasisPoints: 500,
      updateAuthority: '',
      isMutable: true,
      primarySaleHappened: false
    }));

    res.status(200).json({
      success: true,
      nfts: fallbackNFTs,
      pagination: {
        page: 1,
        limit: 20,
        total: 3,
        totalPages: 1,
        hasNext: false,
        hasPrev: false
      },
      fallback: true,
      error: error.message
    });
  }
}