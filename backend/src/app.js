import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { connectDB } from "./config/db.js";
import tradeRoutes from "./routes/tradeRoutes.js";
import userRoutes from "./routes/userRoutes.js";
import { startDiscordBot } from "./services/discordBot.js";
import { startTelegramBot } from "./services/telegramBot.js";
startTelegramBot();

startDiscordBot();

dotenv.config();
connectDB();

const app = express();
app.use(cors());
app.use(express.json());

app.use("/api/trade", tradeRoutes);
app.use("/api/user", userRoutes);

app.listen(5000, () => console.log("Bot backend running on port 5000"));
