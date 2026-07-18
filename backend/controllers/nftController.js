const NFT = require("../models/NFT");

// Get all listed NFTs
exports.getAllNFTs = async (req, res) => {
    try {
        const nfts = await NFT.find({ listed: true });
        res.json(nfts);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

// Mint new NFT
exports.mintNFT = async (req, res) => {
    try {
        const { name, description, image, price, mintAddress, owner } = req.body;

        const nft = new NFT({
            name,
            description,
            image,
            price,
            mintAddress,
            owner,
            listed: true,
        });

        await nft.save();
        res.status(201).json(nft);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

// Buy NFT (mark as unlisted)
exports.buyNFT = async (req, res) => {
    try {
        const { id } = req.params;
        const { newOwner } = req.body;

        const nft = await NFT.findById(id);
        if (!nft) return res.status(404).json({ message: "NFT not found" });

        nft.owner = newOwner;
        nft.listed = false;

        await nft.save();
        res.json(nft);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};