// client/utils/api.js
import axios from "axios";

// ✅ Update this if your backend runs on a different URL or port
const API = axios.create({
  baseURL: "http://localhost:5000/api", // backend server.js
});

// ------------------- NFT ROUTES -------------------
export const fetchNFTs = async () => {
  try {
    const res = await API.get("/nfts");
    return res.data;
  } catch (err) {
    console.error("❌ Error fetching NFTs:", err.response?.data || err.message);
    throw err;
  }
};

// ------------------- MINT ROUTE -------------------
export const mintNFT = async (mintData) => {
  try {
    const res = await API.post("/mint", mintData);
    return res.data;
  } catch (err) {
    console.error("❌ Error minting NFT:", err.response?.data || err.message);
    throw err;
  }
};

// ------------------- BUY ROUTE -------------------
export const buyNFT = async (buyData) => {
  try {
    const res = await API.post("/buy", buyData);
    return res.data;
  } catch (err) {
    console.error("❌ Error buying NFT:", err.response?.data || err.message);
    throw err;
  }
};