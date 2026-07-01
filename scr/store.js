const { readFileSync, writeFileSync, existsSync, mkdirSync } = require("fs");
const { join } = require("path");
const DATA_DIR = join(__dirname, "../bot-data");
function ensureDir() {
  if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true });
}
function readJson(file, fallback) {
  try {
    if (!existsSync(file)) return fallback;
    return JSON.parse(readFileSync(file, "utf-8"));
  } catch { return fallback; }
}
function writeJson(file, data) {
  ensureDir();
  writeFileSync(file, JSON.stringify(data, null, 2));
}
const TICKETS_FILE = join(DATA_DIR, "tickets.json");
const CREWS_FILE = join(DATA_DIR, "crews.json");
const STRIKES_FILE = join(DATA_DIR, "strikes.json");
const APP_CONFIG_FILE = join(DATA_DIR, "app-config.json");
const ticketStore = {
  get: () => readJson(TICKETS_FILE, {}),
  increment(userId, username) {
    const data = this.get();
    if (!data[userId]) data[userId] = { username, count: 0 };
    data[userId].count++;
    data[userId].username = username;
    writeJson(TICKETS_FILE, data);
  },
  getLeaderboard() {
    return Object.entries(this.get())
      .map(([id, v]) => ({ userId: id, username: v.username, count: v.count }))
      .sort((a, b) => b.count - a.count).slice(0, 10);
  },
};
const crewStore = {
  get: () => readJson(CREWS_FILE, []),
  add(crewName, captainId, captainUsername) {
    const data = this.get();
    data.push({ crewName, captainId, captainUsername });
    writeJson(CREWS_FILE, data);
  },
  remove(crewName) {
    writeJson(CREWS_FILE, this.get().filter(c => c.crewName.toLowerCase() !== crewName.toLowerCase()));
  },
};
const strikeStore = {
  get: () => readJson(STRIKES_FILE, {}),
  add(userId, username, reason) {
    const data = this.get();
    if (!data[userId]) data[userId] = { username, strikes: 0, reasons: [] };
    data[userId].strikes++;
    data[userId].reasons.push(reason);
    data[userId].username = username;
    writeJson(STRIKES_FILE, data);
    return data[userId].strikes;
  },
  remove(userId) {
    const data = this.get();
    if (data[userId] && data[userId].strikes > 0) data[userId].strikes--;
    writeJson(STRIKES_FILE, data);
    return data[userId]?.strikes ?? 0;
  },
};
const appStore = {
  getReviewChannel: () => readJson(APP_CONFIG_FILE, {}).channelId ?? null,
  setReviewChannel(channelId) {
    ensureDir();
    writeJson(APP_CONFIG_FILE, { channelId });
  },
};
const pendingApplications = new Map();
module.exports = { ticketStore, crewStore, strikeStore, appStore, pendingApplications };
