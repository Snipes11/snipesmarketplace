// bot-starter.js - Separate process to run ES module bots
import { startDiscordBot } from './src/services/discordBot.js';
import { startTelegramBot } from './src/services/telegramBot.js';
import dotenv from 'dotenv';

dotenv.config();

console.log('🤖 Starting Discord and Telegram bots...');

if (process.env.DISCORD_BOT_TOKEN) {
  try {
    startDiscordBot();
    console.log('✅ Discord bot started');
  } catch (error) {
    console.error('❌ Discord bot error:', error.message);
  }
}

if (process.env.TG_BOT_TOKEN) {
  try {
    startTelegramBot();
    console.log('✅ Telegram bot started');
  } catch (error) {
    console.error('❌ Telegram bot error:', error.message);
  }
}
