// NFT model placeholder
const mongoose = require("mongoose");

const NFTSchema = new mongoose.Schema({
    name: String,
    description: String,
    image: String,
    price: Number, // in SOL
    mintAddress: String,
    owner: String,
    listed: {
        type: Boolean,
        default: false,
    },
}, { timestamps: true });

module.exports = mongoose.model("NFT", NFTSchema);