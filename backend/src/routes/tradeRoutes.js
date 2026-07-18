import express from "express";
import { buy } from "../controllers/tradeController.js";

const router = express.Router();

router.post("/buy", buy);

export default router;
