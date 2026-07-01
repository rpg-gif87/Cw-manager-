const {
  Client, GatewayIntentBits, Partials, REST, Routes,
  EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle,
  ChannelType, PermissionFlagsBits, TextInputBuilder, TextInputStyle,
  ModalBuilder, ActivityType, SlashCommandBuilder,
} = require("discord.js");

const { ticketStore, crewStore, strikeStore, appStore, pendingApplications } = require("./store.js");

const TOKEN = process.env.DISCORD_BOT_TOKEN;
const GUILD_ID = process.env.GUILD_ID;
const WELCOME_CHANNEL_ID = process.env.WELCOME_CHANNEL_ID;
const TICKET_CATEGORY_ID = process.env.TICKET_CATEGORY_ID;
const STAFF_ROLE_ID = process.env.STAFF_ROLE_ID;
const LOG_CHANNEL_ID = process.env.LOG_CHANNEL_ID;
const SERVER_NAME = process.env.SERVER_NAME || "CW Manager";

if (!TOKEN) { console.error("DISCORD_BOT_TOKEN is required"); process.exit(1); }

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMembers, GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent],
  partials: [Partials.GuildMember],
});

const medals = ["🥇", "🥈", "🥉"];
let ticketCounter = 4000;

const commands = [
  new SlashCommandBuilder().setName("lock").setDescription("Lock or unlock a channel")
    .addStringOption(o => o.setName("action").setDescription("on or off").setRequired(true).addChoices({ name: "on", value: "on" }, { name: "off", value: "off" }))
    .addStringOption(o => o.setName("reason").setDescription("Reason").setRequired(false))
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels),
  new SlashCommandBuilder().setName("ticketsleaderboard").setDescription("Show the tickets leaderboard"),
  new SlashCommandBuilder().setName("matchresult").setDescription("Post a match result")
    .addUserOption(o => o.setName("team1").setDescription("Team 1").setRequired(true))
    .addIntegerOption(o => o.setName("score1").setDescription("Team 1 score").setRequired(true))
    .addUserOption(o => o.setName("team2").setDescription("Team 2").setRequired(true))
    .addIntegerOption(o => o.setName("score2").setDescription("Team 2 score").setRequired(true))
    .addStringOption(o => o.setName("mode").setDescription("Game mode").setRequired(false))
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),
  new SlashCommandBuilder().setName("modstrike").setDescription("Issue or remove a mod strike")
    .addSubcommand(s => s.setName("add").setDescription("Add strike").addUserOption(o => o.setName("mod").setDescription("Mod").setRequired(true)).addStringOption(o => o.setName("reason").setDescription("Reason").setRequired(true)))
    .addSubcommand(s => s.setName("remove").setDescription("Remove strike").addUserOption(o => o.setName("mod").setDescription("Mod").setRequired(true)))
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
  new SlashCommandBuilder().setName("setuptickets").setDescription("Post the ticket panel").setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
  new SlashCommandBuilder().setName("submitcrew").setDescription("Post the submit a crew panel").setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
  new SlashCommandBuilder().setName("staffapply").setDescription("Post the staff application panel").setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
  new SlashCommandBuilder().setName("crewlist").setDescription("Manage the crew list")
    .addSubcommand(s => s.setName("show").setDescription("Show crew list"))
    .addSubcommand(s => s.setName("add").setDescription("Add a crew").addStringOption(o => o.setName("crew").setDescription("Crew name").setRequired(true)).addUserOption(o => o.setName("captain").setDescription("Captain").setRequired(true)))
    .addSubcommand(s => s.setName("remove").setDescription("Remove a crew").addStringOption(o => o.setName("crew").setDescription("Crew name").setRequired(true)))
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),
  new SlashCommandBuilder().setName("staffreview").setDescription("Set channel for mod applications")
    .addChannelOption(o => o.setName("channel").setDescription("Review channel").addChannelTypes(ChannelType.GuildText).setRequired(true))
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
  new SlashCommandBuilder().setName("announce").setDescription("Send a formatted announcement")
    .addStringOption(o => o.setName("title").setDescription("Title").setRequired(true))
    .addStringOption(o => o.setName("message").setDescription("Message").setRequired(true))
    .addChannelOption(o => o.setName("channel").setDescription("Channel").addChannelTypes(ChannelType.GuildText).setRequired(false))
    .addStringOption(o => o.setName("color").setDescription("Color").setRequired(false).addChoices({ name: "Blue", value: "blue" }, { name: "Red", value: "red" }, { name: "Green", value: "green" }, { name: "Gold", value: "gold" }, { name: "Purple", value: "purple" }))
    .addStringOption(o => o.setName("ping").setDescription("Ping @everyone or @here").setRequired(false))
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
].map(c => c.toJSON());

client.once("ready", async (c) => {
  console.log(`✅ CW Manager bot online: ${c.user.tag}`);
  c.user.setActivity("Crew Wars", { type: ActivityType.Watching });
  const rest = new REST().setToken(TOKEN);
  try {
    if (GUILD_ID) {
      await rest.put(Routes.applicationGuildCommands(c.user.id, GUILD_ID), { body: commands });
      console.log("✅ Slash commands registered");
    } else {
      await rest.put(Routes.applicationCommands(c.user.id), { body: commands });
    }
  } catch (err) { console.error("Failed to register commands:", err); }
});

client.on("guildMemberAdd", async (member) => {
  if (!WELCOME_CHANNEL_ID) return;
  const ch = member.guild.channels.cache.get(WELCOME_CHANNEL_ID);
  if (!ch) return;
  const embed = new EmbedBuilder().setTitle(`Welcome
