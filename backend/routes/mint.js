// routes/mint.js
const express = require('express');
const router = express.Router();
const multer = require('multer');
const fs = require('fs');
const Listing = require('../models/Listing');

const { Metaplex, bundlrStorage, toMetaplexFile } = require('@metaplex-foundation/js');
const { Connection, clusterApiUrl, Keypair } = require('@solana/web3.js');

const upload = multer({ dest: 'uploads/' }); // temp storage

// Setup Metaplex
const rpc = process.env.RPC_URL || clusterApiUrl('devnet');
const connection = new Connection(rpc);
const metaplex = Metaplex.make(connection).use(
  bundlrStorage({
    address: process.env.BUNDLR_ADDRESS || 'https://node1.bundlr.network',
    providerUrl: rpc,
    timeout: 60000,
    // If you want server to pay bundlr, pass a keypair:
    // keypair: Keypair.fromSecretKey(Uint8Array.from(JSON.parse(process.env.BUNDLR_PRIVATE_KEY_JSON)))
  })
);

// POST /api/mint/upload  (multipart/form-data: file + name + description + priceSol + traits JSON)
router.post('/upload', upload.single('file'), async (req, res) => {
  try {
    // file currently stored at req.file.path
    const { file } = req;
    const { name, description, priceSol = 0, seller, traits } = req.body;

    if (!file) return res.status(400).json({ error: 'Missing file' });
    if (!seller) return res.status(400).json({ error: 'Missing seller wallet address' });

    // Read file into buffer
    const buffer = fs.readFileSync(file.path);

    // Convert to Metaplex file object
    const metaplexFile = toMetaplexFile(buffer, file.originalname);

    // Upload media to bundlr
    const imageUri = await metaplex.storage().upload(metaplexFile);

    // Upload metadata (does not mint) — metadataUri is IPFS/Arweave/Bundlr pointer
    const { uri } = await metaplex.nfts().uploadMetadata({
      name,
      description,
      image: imageUri,
      attributes: traits ? JSON.parse(traits) : [],
    });

    // create DB listing (lazy mint)
    const listing = new Listing({
      seller,
      priceSol: Number(priceSol),
      metadataUri: uri,
      imageUrl: imageUri,
      name,
      description,
      traits: traits ? JSON.parse(traits) : [],
    });

    await listing.save();

    // cleanup temp file
    fs.unlinkSync(file.path);

    return res.json({ success: true, listing });
  } catch (err) {
    console.error('upload error', err);
    return res.status(500).json({ error: err.message || 'Upload failed' });
  }
});

module.exports = router;