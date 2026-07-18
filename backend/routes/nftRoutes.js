// NFT routes placeholder
const express = require("express");
const router = express.Router();
const { getAllNFTs, mintNFT, buyNFT } = require("../controllers/nftController");

router.get("/", getAllNFTs);           // GET /api/nfts
router.post("/mint", mintNFT);         // POST /api/nfts/mint
router.post("/buy/:id", buyNFT);       // POST /api/nfts/buy/:id

module.exports = router;