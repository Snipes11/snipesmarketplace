import express from "express";
import User from "../models/user.js";

const router = express.Router();

// Get user settings
router.get("/settings/:walletAddress", async (req, res) => {
  try {
    const { walletAddress } = req.params;
    let user = await User.findOne({ walletAddress });
    
    if (!user) {
      // Create default settings if user doesn't exist
      user = new User({
        walletAddress,
        tpPct: 20,
        slPct: 10,
        plan: "FREE"
      });
      await user.save();
    }
    
    res.json({
      success: true,
      settings: {
        tp: user.tpPct || 20,
        sl: user.slPct || 10,
        plan: user.plan || "FREE"
      }
    });
  } catch (error) {
    console.error("Error fetching user settings:", error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Update user settings
router.post("/settings", async (req, res) => {
  try {
    const { walletAddress, tp, sl } = req.body;
    
    if (!walletAddress) {
      return res.status(400).json({ 
        success: false, 
        error: "Wallet address is required" 
      });
    }
    
    let user = await User.findOne({ walletAddress });
    
    if (!user) {
      user = new User({ 
        walletAddress,
        tpPct: tp,
        slPct: sl 
      });
    } else {
      user.tpPct = tp;
      user.slPct = sl;
    }
    
    await user.save();
    
    res.json({ 
      success: true, 
      message: "Settings saved successfully",
      settings: {
        tp: user.tpPct,
        sl: user.slPct
      }
    });
  } catch (error) {
    console.error("Error saving user settings:", error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Get user trades
router.get("/trades/:walletAddress", async (req, res) => {
  try {
    const { walletAddress } = req.params;
    const Trade = (await import("../models/Trade.js")).default;
    
    const trades = await Trade.find({ walletAddress })
      .sort({ createdAt: -1 })
      .limit(50);
    
    res.json({ success: true, trades });
  } catch (error) {
    console.error("Error fetching trades:", error);
    res.status(500).json({ success: false, error: error.message });
  }
});

export default router;
