const { Client, GatewayIntentBits, EmbedBuilder } = require('discord.js');
const { buy, sell } = require('./tradeCommands.js');
const Wallet = require('../../models/Wallet');
const BotConfig = require('../../models/BotConfig');
const { Connection, PublicKey, LAMPORTS_PER_SOL } = require('@solana/web3.js');

let botInstance = null;

const { Partials } = require('discord.js');

const startDiscordBot = () => {
  const bot = new Client({
    intents: [
      GatewayIntentBits.Guilds, 
      GatewayIntentBits.GuildMessages, 
      GatewayIntentBits.MessageContent,
      GatewayIntentBits.DirectMessages,
      GatewayIntentBits.DirectMessageTyping
    ],
    partials: [Partials.Channel, Partials.Message]
  });

  bot.on("ready", () => {
    console.log(`Discord Bot Ready`);
    bot.user.setActivity('NFT Marketplace | /start', { type: 'PLAYING' });
    botInstance = bot;
  });

  bot.on("messageCreate", async (msg) => {
    if (msg.author.bot) return;

    const args = msg.content.split(" ");
    const cmd = args[0].toLowerCase();
    const userId = msg.author.id;

    try {
      // START command
      if (cmd === "/start") {
        // Check if user is already configured
        const config = await BotConfig.findOne({ discordUserId: userId });
        
        const embed = new EmbedBuilder()
          .setColor('#9945FF')
          .setTitle('⚡ NFT Marketplace Pro Bot')
          .setDescription('Advanced automated trading on Solana blockchain')
          .addFields(
            { name: '💰 /deposit', value: 'Add funds to your trading account', inline: false },
            { name: '👛 /wallet', value: 'View and manage your connected wallets', inline: false },
            { name: '⚙️ /config', value: 'Customize your trading strategy', inline: false },
            { name: '📊 /status', value: 'View your bot performance', inline: false },
            { name: '📈 /buy <token> <amount>', value: 'Execute buy order', inline: false },
            { name: '📉 /sell <token>', value: 'Execute sell order', inline: false }
          );
        
        if (config) {
          embed.setFooter({ text: `✅ Connected | Auto-Trade: ${config.autoTrade ? 'ON' : 'OFF'}` });
        } else {
          embed.setFooter({ text: 'Configure your first wallet on the dashboard' });
        }
        
        await msg.reply({ embeds: [embed] });
        
        // Send DM with setup status
        try {
          if (config) {
            await msg.author.send(`✅ **Bot Configured!**\n\nAuto-Trade: ${config.autoTrade ? '🟢 ACTIVE' : '🔴 OFF'}\nUse \`/config\` to view your strategy.`);
          } else {
            await msg.author.send(`🎯 **Get Started**: Configure your trading settings at your dashboard.\n\n1. Go to Wallet Manager\n2. Add your Discord User ID: \`${userId}\`\n3. Configure strategy & enable auto-trade`);
          }
        } catch (e) {
          msg.reply('💡 Enable DMs to receive real-time trade notifications!');
        }
      }

      // DEPOSIT command
      else if (cmd === "/deposit") {
        const amount = parseFloat(args[1]) || 1;
        
        // Find config by Discord ID
        const config = await BotConfig.findOne({ discordUserId: userId });
        if (!config) {
          return msg.reply('❌ Link your Discord ID on the dashboard first.\n\n1. Go to Wallet Manager\n2. Add Discord ID: `' + userId + '`');
        }
        
        // Find wallet by config's wallet address
        const wallet = await Wallet.findOne({ publicKey: config.walletAddress });
        
        if (!wallet) {
          return msg.reply('❌ Wallet not found');
        }

        const embed = new EmbedBuilder()
          .setColor('#14F195')
          .setTitle('💎 Fund Your Trading Account')
          .setDescription(`Transfer **${amount} SOL** to start trading:`)
          .addFields(
            { name: '📍 Your Trading Address', value: `\`${wallet.publicKey}\``, inline: false },
            { name: '💵 Suggested Amount', value: `${amount} SOL`, inline: true },
            { name: '🌐 Network', value: 'Solana Mainnet-Beta', inline: true }
          )
          .setFooter({ text: 'Balance updates within 30-60 seconds' });

        msg.reply({ embeds: [embed] });
      }

      // WALLET command
      else if (cmd === "/wallet") {
        // Find config by Discord ID
        const config = await BotConfig.findOne({ discordUserId: userId });
        if (!config) {
          return msg.reply('❌ Link your Discord ID on the dashboard first.\n\nYour ID: `' + userId + '`');
        }
        
        // Find all wallets for this user
        const wallets = await Wallet.find({ userId: config.userId });
        
        if (wallets.length === 0) {
          return msg.reply(`❌ No wallets configured. Add one via your dashboard's wallet manager.`);
        }

        const embed = new EmbedBuilder()
          .setColor('#9945FF')
          .setTitle('🔐 Connected Wallets')
          .setDescription('Your active trading wallets');

        for (const wallet of wallets) {
          const connection = new Connection(wallet.rpcUrl);
          try {
            const balance = await connection.getBalance(new PublicKey(wallet.publicKey));
            wallet.balance = balance / LAMPORTS_PER_SOL;
            await wallet.save();
          } catch (e) {}

          embed.addFields({
            name: `${wallet.isMainRpc ? '⭐ ' : ''}${wallet.label}`,
            value: `Address: \`${wallet.publicKey.slice(0, 8)}...${wallet.publicKey.slice(-8)}\`\nBalance: **${wallet.balance.toFixed(4)} SOL**\nRPC: ${wallet.rpcUrl}`,
            inline: false
          });
        }

        msg.reply({ embeds: [embed] });
      }

      // CONFIG command
      else if (cmd === "/config") {
        // Look up by discordUserId first, then fallback to userId
        let config = await BotConfig.findOne({ discordUserId: userId }) || await BotConfig.findOne({ userId });
        
        if (!config) {
          return msg.reply('❌ Please configure your wallet on the dashboard first.\n\n💡 **How to link**:\n1. Go to Wallet Manager on the dashboard\n2. Add your Discord User ID in Strategy Configuration\n3. Your ID: `' + userId + '`\n\nℹ️ Right-click your profile → Copy User ID (enable Developer Mode in Discord settings first)');
        }

        const embed = new EmbedBuilder()
          .setColor('#14F195')
          .setTitle('🎯 Trading Strategy')
          .setDescription('Your personalized trading configuration')
          .addFields(
            { name: '💰 Position Size', value: `${config.tradeSize}% per trade`, inline: true },
            { name: '🔻 Stop Loss', value: `-${config.stopLoss}%`, inline: true },
            { name: '🔺 Take Profit', value: `+${config.takeProfit}%`, inline: true },
            { name: '📊 Market Cap Filter', value: `$${config.minMarketCap.toLocaleString()} - $${config.maxMarketCap.toLocaleString()}`, inline: false },
            { name: '⏱️ Token Age Filter', value: `${config.minTokenAge}-${config.maxTokenAge} hours`, inline: true },
            { name: '⚡ Automation', value: config.autoTrade ? '🟢 Active' : '⚪ Manual', inline: true },
            { name: '🔄 Advanced Features', value: config.meteoraEnabled ? '🟢 Enabled' : '⚪ Disabled', inline: true },
            { name: '🛡️ Rug Protection', value: config.rugProtection > 0 ? `🟢 ${config.rugProtection}%` : '⚪ Disabled', inline: true }
          )
          .setFooter({ text: 'Customize settings in your dashboard' });

        msg.reply({ embeds: [embed] });
      }

      // STATUS command
      else if (cmd === "/status") {
        const config = await BotConfig.findOne({ discordUserId: userId }) || await BotConfig.findOne({ userId });
        
        if (!config) {
          return msg.reply('❌ Not configured. Use `/config` to see setup instructions');
        }
        
        const wallet = await Wallet.findOne({ publicKey: config.walletAddress });
        
        if (!wallet) {
          return msg.reply('❌ No wallet configured');
        }

        const embed = new EmbedBuilder()
          .setColor('#00FFFF')
          .setTitle('📈 Bot Status')
          .setDescription('Your trading bot overview')
          .addFields(
            { name: 'Wallet', value: `\`${wallet.publicKey.slice(0, 12)}...${wallet.publicKey.slice(-12)}\``, inline: false },
            { name: 'Balance', value: `${wallet.balance.toFixed(4)} SOL`, inline: true },
            { name: 'Status', value: config?.autoTrade ? '🟢 Active' : '🔴 Inactive', inline: true },
            { name: 'RPC', value: wallet.rpcUrl.includes('helius') ? '⚡ Helius' : wallet.rpcUrl.includes('quicknode') ? '⚡ QuickNode' : '🌐 Public', inline: false }
          );

        msg.reply({ embeds: [embed] });
      }

      // BUY command
      else if (cmd === "/buy" || cmd === "!buy") {
        const mint = args[1];
        const sol = args[2];
        const reply = await buy(mint, sol, userId);
        msg.reply(reply);
      }

      // SELL command
      else if (cmd === "/sell" || cmd === "!sell") {
        const mint = args[1];
        const reply = await sell(mint, userId);
        msg.reply(reply);
      }

    } catch (error) {
      console.error('Discord bot error:', error);
      msg.reply(`❌ Error: ${error.message}`);
    }
  });

  (async function loginWithRetries() {
    const token = process.env.DISCORD_BOT_TOKEN;
    const maxAttempts = parseInt(process.env.DISCORD_LOGIN_RETRIES || '5', 10);
    const delayMs = parseInt(process.env.DISCORD_LOGIN_DELAY_MS || '5000', 10);

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        await bot.login(token);
        return;
      } catch (err) {
        console.error(`Discord login attempt ${attempt} failed:`, err.message);
        if (attempt === maxAttempts) {
          console.error('Max Discord login attempts reached. Bot will remain offline.');
          return;
        }
        await new Promise((res) => setTimeout(res, delayMs));
      }
    }
  })();
};

const getDiscordBot = () => botInstance;

module.exports = { startDiscordBot, getDiscordBot };
