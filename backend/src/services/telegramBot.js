const TelegramBot = require('node-telegram-bot-api');
const { buy, sell } = require('./tradeCommands.js');

const startTelegramBot = () => {
  const bot = new TelegramBot(process.env.TG_BOT_TOKEN, { polling: true });

  bot.onText(/\/buy (.+)/, async (msg, match) => {
    const [mint, sol] = match[1].split(" ");
    const reply = await buy(mint, sol, msg.from.id);
    bot.sendMessage(msg.chat.id, reply);
  });

  bot.onText(/\/sell (.+)/, async (msg, match) => {
    const reply = await sell(match[1], msg.from.id);
    bot.sendMessage(msg.chat.id, reply);
  });

  bot.onText(/\/status/, (msg) => {
    bot.sendMessage(msg.chat.id, "Bot online.");
  });
};

module.exports = { startTelegramBot };
