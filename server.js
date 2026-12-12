import express from "express";
import crypto from "crypto";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT || 3010);
const SESSION_SECRET = process.env.SESSION_SECRET || "club-bot-secret-2026-v1";
const ALLOWED_USERNAMES = String(process.env.ALLOWED_USERNAMES || "aremocash01,milespete,preshymulla,big_sm0ke")
  .split(",")
  .map((s) => s.trim().replace(/^@/, "").toLowerCase())
  .filter(Boolean);
const ACCESS_KEY = String(process.env.ACCESS_KEY || "").trim();
const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36";

function isUserAllowed(user) {
  if (!ALLOWED_USERNAMES.length) return true;
  const uname = String(user?.username || "").trim().replace(/^@/, "").toLowerCase();
  return Boolean(uname && ALLOWED_USERNAMES.includes(uname));
}

function isClubAllowedForUser(club, user) {
  const uname = String(user?.username || "").trim().replace(/^@/, "").toLowerCase();
  if (uname === "big_sm0ke") return club?.id === "clubEko";
  if (!club?.allowedUsers?.length) return true;
  return Boolean(uname && club.allowedUsers.includes(uname));
}

function isHyperAllowed(user) {
  const uname = String(user?.username || "").trim().replace(/^@/, "").toLowerCase();
  return uname === "aremocash01" || uname === "preshymulla" || uname === "big_sm0ke";
}

function isAccessKeyValid(provided) {
  if (!ACCESS_KEY) return true;
  const a = Buffer.from(String(provided || "").trim());
  const b = Buffer.from(ACCESS_KEY);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

app.use(express.json({ limit: "2mb" }));
app.use(express.static(path.join(__dirname, "public")));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function sleepCancelable(ms, worker) {
  const end = Date.now() + ms;
  while (Date.now() < end && !worker.cancelled) {
    await sleep(Math.min(500, end - Date.now()));
  }
}

// =========================================================================
// VERIFIED CLUBS & ITEM CATALOG
// =========================================================================
const CLUBS = [
  {
    id: "clubEko",
    city: "Lagos",
    name: "Quilox (Club Eko)",
    emoji: "🍾",
    hours: { open: 22, close: 5 },
    items: [
      { id: "clubShutdown", label: "Shut Down the Club", emoji: "🔒", cost: 1_000_000_000, worldEvent: "venue:takeover", venueKind: "shutdown", isBigMoment: true },
      { id: "bigTable", label: "Book the Big Man VIP Table", emoji: "🎩", cost: 500_000_000, worldEvent: "venue:dorime" },
      { id: "bigRound", label: "Top-Shelf Round for the Whole Club", emoji: "🥂", cost: 100_000_000, worldEvent: "venue:round" },
      { id: "clubTakeover", label: "Take Over Quilox for the Night", emoji: "👑", cost: 10_000_000, worldEvent: "venue:takeover" },
      { id: "clubRound", label: "Buy the Whole Club a Round", emoji: "🥂", cost: 2_500_000, worldEvent: "venue:round" },
      { id: "champagneParade", label: "Ace of Spades Parade (10 bottles)", emoji: "🍾", cost: 1_000_000, worldEvent: "venue:parade" },
      { id: "vipTable", label: "Book a VIP Table", emoji: "🛋️", cost: 250_000, worldEvent: "venue:dorime" },
      { id: "goldBottle", label: "Order the Gold Bottle (Dorime!)", emoji: "✨", cost: 50_000, worldEvent: "venue:dorime" },
      { id: "bottleService", label: "Bottle Service (VIP)", emoji: "🍾", cost: 9_600, worldEvent: "venue:dorime" },
      { id: "hypeMan", label: "Pay the Hype Man", emoji: "🎤", cost: 5_000, worldEvent: "venue:hype" },
      { id: "djShoutout", label: "Pay the DJ for a Shout-out", emoji: "🎧", cost: 3_000, worldEvent: "venue:dj" }
    ]
  },
  {
    id: "golfClub",
    city: "Lagos",
    name: "Ikoyi Golf Club",
    emoji: "⛳",
    hours: null,
    items: [
      { id: "billionBottle", label: "Order the ₦1bn Diamond Bottle", emoji: "💎", cost: 1_000_000_000, worldEvent: "venue:dorime" },
      { id: "golfRound", label: "Buy the Members a Round", emoji: "🥂", cost: 100_000_000, worldEvent: "venue:round" },
      { id: "golfChampagne", label: "Vintage Champagne on the Terrace", emoji: "🍾", cost: 5_000_000, worldEvent: "venue:dorime" },
      { id: "playGolf", label: "Play 18 Holes", emoji: "⛳", cost: 2_000_000 },
      { id: "golfLesson", label: "Lesson with the Club Pro", emoji: "🏌️", cost: 500_000 },
      { id: "golfDrinks", label: "Single Malt at the Clubhouse", emoji: "🥃", cost: 250_000 }
    ]
  },
  {
    id: "boatCruise",
    city: "Lagos",
    name: "Lagos Boat Cruise",
    emoji: "🛥️",
    hours: null,
    items: [
      { id: "yachtCharter", label: "Charter the Whole Boat", emoji: "🛥️", cost: 25_000_000 },
      { id: "sunsetCruise", label: "Sunset Cruise", emoji: "🌅", cost: 150_000 },
      { id: "boatParty", label: "Party on the Deck", emoji: "🎉", cost: 50_000 },
      { id: "deckCocktail", label: "Cocktail on Deck", emoji: "🍹", cost: 15_000 }
    ]
  },
  {
    id: "ekoHotel",
    city: "Lagos",
    name: "Eko Hotel & Suites",
    emoji: "🏨",
    hours: null,
    items: [
      { id: "presidentialSuite", label: "The Presidential Suite", emoji: "👑", cost: 15_000_000 },
      { id: "hotelRoom", label: "Sleep in a Deluxe Room", emoji: "🛏️", cost: 250_000 },
      { id: "hotelSpa", label: "Spa Day & Massage", emoji: "💆", cost: 120_000 },
      { id: "polancoBrunch", label: "Brunch in the Lounge", emoji: "🥂", cost: 60_000 },
      { id: "hotelBuffet", label: "The Eko Hotels Buffet", emoji: "🍽️", cost: 45_000 }
    ]
  },
  {
    id: "phClub",
    city: "Port Harcourt",
    name: "Playhouse (PH Club)",
    emoji: "🔥",
    hours: { open: 22, close: 5 },
    items: [
      { id: "phShutDownClub", label: "Shut Down the Club", emoji: "🔒", cost: 1_000_000_000, worldEvent: "venue:takeover", venueKind: "shutdown", isBigMoment: true },
      { id: "phClubTakeover", label: "Take Over Playhouse for the Night", emoji: "👑", cost: 10_000_000, worldEvent: "venue:takeover" },
      { id: "phClubParade", label: "Ace of Spades Parade (10 bottles)", emoji: "🍾", cost: 1_000_000, worldEvent: "venue:parade" },
      { id: "phClubVipTable", label: "Book a VIP Table", emoji: "🛋️", cost: 250_000, worldEvent: "venue:dorime" },
      { id: "phClubGoldBottle", label: "Order the Gold Bottle (Dorime!)", emoji: "✨", cost: 50_000, worldEvent: "venue:dorime" },
      { id: "phClubBottle", label: "Bottle Service (VIP)", emoji: "🍾", cost: 9_600, worldEvent: "venue:dorime" }
    ]
  },
  {
    id: "abjClub",
    city: "Abuja",
    name: "Hustle & Bustle",
    emoji: "⚡",
    hours: null,
    items: [
      { id: "abjShutDownClub", label: "Shut Down the Club", emoji: "🔒", cost: 1_000_000_000, worldEvent: "venue:takeover", venueKind: "shutdown", isBigMoment: true },
      { id: "abjBigTable", label: "Book the Big Man VIP Table", emoji: "🎩", cost: 500_000_000, worldEvent: "venue:dorime" },
      { id: "abjClubTakeover", label: "Take Over Hustle & Bustle for the Night", emoji: "👑", cost: 10_000_000, worldEvent: "venue:takeover" },
      { id: "abjGoldBottle", label: "Order the Gold Bottle (Dorime!)", emoji: "✨", cost: 50_000, worldEvent: "venue:dorime" }
    ]
  },
  {
    id: "abjMoscow",
    city: "Abuja",
    name: "Moscow Underground",
    emoji: "🧊",
    hours: null,
    items: [
      { id: "abjMoscowIce", label: "Order the Ice Tower (Dorime!)", emoji: "🧊", cost: 150_000, worldEvent: "venue:dorime" }
    ]
  },
  {
    id: "accClub",
    city: "Accra, Ghana",
    name: "Skyline 233",
    emoji: "🪩",
    hours: null,
    items: [
      { id: "clubShutdown", label: "Shut Down the Club", emoji: "🔒", cost: 1_000_000_000, worldEvent: "venue:takeover", venueKind: "shutdown", isBigMoment: true },
      { id: "accBigTable", label: "Book the Big Man VIP Table", emoji: "🎩", cost: 500_000_000, worldEvent: "venue:dorime" },
      { id: "accClubTakeover", label: "Take Over Skyline 233 for the Night", emoji: "👑", cost: 10_000_000, worldEvent: "venue:takeover" },
      { id: "accClubParade", label: "Ace of Spades Parade (10 bottles)", emoji: "🍾", cost: 1_000_000, worldEvent: "venue:parade" },
      { id: "accVipTable", label: "Book a VIP Table", emoji: "🛋️", cost: 250_000, worldEvent: "venue:dorime" },
      { id: "accGoldBottle", label: "Order the Gold Bottle (Dorime!)", emoji: "✨", cost: 50_000, worldEvent: "venue:dorime" },
      { id: "accBottleService", label: "Bottle Service (VIP)", emoji: "🍾", cost: 9_600, worldEvent: "venue:dorime" }
    ]
  },
  {
    id: "library",
    city: "Lagos",
    name: "The Library",
    emoji: "📚",
    hours: null,
    items: [
      { id: "clubShutdown", label: "Shut Down the Club", emoji: "🔒", cost: 1_000_000_000, worldEvent: "venue:takeover", venueKind: "shutdown", isBigMoment: true },
      { id: "libBigTable", label: "Book the Big Man VIP Table", emoji: "🎩", cost: 500_000_000, worldEvent: "venue:dorime" },
      { id: "libTakeover", label: "Take Over The Library for the Night", emoji: "👑", cost: 10_000_000, worldEvent: "venue:takeover" },
      { id: "libParade", label: "Ace of Spades Parade (10 bottles)", emoji: "🍾", cost: 1_000_000, worldEvent: "venue:parade" },
      { id: "libVipTable", label: "Book a VIP Table", emoji: "🛋️", cost: 250_000, worldEvent: "venue:dorime" },
      { id: "libGoldBottle", label: "Order the Gold Bottle (Dorime!)", emoji: "✨", cost: 50_000, worldEvent: "venue:dorime" },
      { id: "libBottleService", label: "Bottle Service (VIP)", emoji: "🍾", cost: 9_600, worldEvent: "venue:dorime" }
    ]
  },
  {
    id: "temClub",
    city: "Tema, Ghana",
    name: "Tema Club",
    emoji: "🔥",
    hours: null,
    items: [
      { id: "clubShutdown", label: "Shut Down the Club", emoji: "🔒", cost: 1_000_000_000, worldEvent: "venue:takeover", venueKind: "shutdown", isBigMoment: true },
      { id: "temBigTable", label: "Book the Big Man VIP Table", emoji: "🎩", cost: 500_000_000, worldEvent: "venue:dorime" },
      { id: "temClubTakeover", label: "Take Over Tema Club for the Night", emoji: "👑", cost: 10_000_000, worldEvent: "venue:takeover" },
      { id: "temClubParade", label: "Ace of Spades Parade (10 bottles)", emoji: "🍾", cost: 1_000_000, worldEvent: "venue:parade" },
      { id: "temVipTable", label: "Book a VIP Table", emoji: "🛋️", cost: 250_000, worldEvent: "venue:dorime" },
      { id: "temGoldBottle", label: "Order the Gold Bottle (Dorime!)", emoji: "✨", cost: 50_000, worldEvent: "venue:dorime" },
      { id: "temBottleService", label: "Bottle Service (VIP)", emoji: "🍾", cost: 9_600, worldEvent: "venue:dorime" }
    ]
  },
  {
    id: "kumClub",
    city: "Kumasi, Ghana",
    name: "Kumasi Club",
    emoji: "💎",
    allowedUsers: ["preshymulla"],
    hours: null,
    items: [
      { id: "clubShutdown", label: "Shut Down the Club", emoji: "🔒", cost: 1_000_000_000, worldEvent: "venue:takeover", venueKind: "shutdown", isBigMoment: true },
      { id: "kumBigTable", label: "Book the Big Man VIP Table", emoji: "🎩", cost: 500_000_000, worldEvent: "venue:dorime" },
      { id: "kumClubTakeover", label: "Take Over Kumasi Club for the Night", emoji: "👑", cost: 10_000_000, worldEvent: "venue:takeover" },
      { id: "kumClubParade", label: "Ace of Spades Parade (10 bottles)", emoji: "🍾", cost: 1_000_000, worldEvent: "venue:parade" },
      { id: "kumVipTable", label: "Book a VIP Table", emoji: "🛋️", cost: 250_000, worldEvent: "venue:dorime" },
      { id: "kumGoldBottle", label: "Order the Gold Bottle (Dorime!)", emoji: "✨", cost: 50_000, worldEvent: "venue:dorime" },
      { id: "kumBottleService", label: "Bottle Service (VIP)", emoji: "🍾", cost: 9_600, worldEvent: "venue:dorime" }
    ]
  }
];

const CLUB_MAP = Object.fromEntries(CLUBS.map((c) => [c.id, c]));

// =========================================================================
// SESSION & JOB STATE (Stateless HMAC + In-Memory Job Workers)
// =========================================================================
const sessions = new Map(); // token -> { cookie, user, jobs: [] }
const activeWorkers = new Map(); // jobId -> { paused, cancelled }
const JOBS_FILE = path.join(process.env.TMPDIR || process.env.TEMP || "/tmp", "club-bot-jobs.json");
const jobsByUser = new Map(); // username -> job[]

function loadJobsFromDisk() {
  try {
    if (!fs.existsSync(JOBS_FILE)) return;
    const raw = JSON.parse(fs.readFileSync(JOBS_FILE, "utf8"));
    for (const [uname, list] of Object.entries(raw || {})) {
      const cleaned = (Array.isArray(list) ? list : []).slice(0, 15).map((j) =>
        ["RUNNING", "WAITING_OPEN", "PAUSED"].includes(j.status)
          ? { ...j, status: "INTERRUPTED", logs: [...(j.logs || []), "Stopped: server restarted."].slice(-40) }
          : j
      );
      jobsByUser.set(uname, cleaned);
    }
  } catch {}
}

function saveJobsToDisk() {
  try {
    const out = {};
    for (const [uname, list] of jobsByUser.entries()) out[uname] = list.slice(0, 15);
    fs.writeFileSync(JOBS_FILE, JSON.stringify(out), "utf8");
  } catch {}
}

function getUserJobs(user) {
  const uname = String(user?.username || "player").trim().toLowerCase();
  if (!jobsByUser.has(uname)) jobsByUser.set(uname, []);
  return jobsByUser.get(uname);
}

loadJobsFromDisk();

function signToken(payloadObj) {
  const payload = Buffer.from(JSON.stringify(payloadObj)).toString("base64url");
  const sig = crypto.createHmac("sha256", SESSION_SECRET).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

function verifyToken(token) {
  if (!token || typeof token !== "string") return null;
  const dot = token.indexOf(".");
  if (dot <= 0) return null;
  const payload = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  const expected = crypto.createHmac("sha256", SESSION_SECRET).update(payload).digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (!data?.cookie || !data?.user || (data.exp && data.exp < Date.now())) return null;
    return data;
  } catch {
    return null;
  }
}

function getSession(req) {
  const token = String(req.headers["x-bot-token"] || "").trim();
  if (!token) return null;
  if (sessions.has(token)) {
    const s = sessions.get(token);
    s.jobs = getUserJobs(s.user);
    return { token, ...s };
  }
  const decoded = verifyToken(token);
  if (!decoded) return null;
  const sess = { cookie: decoded.cookie, user: decoded.user, jobs: getUserJobs(decoded.user) };
  sessions.set(token, sess);
  return { token, ...sess };
}

function requireAuth(req, res, next) {
  const sess = getSession(req);
  if (!sess) return res.status(401).json({ error: "Please log in first." });
  if (!isUserAllowed(sess.user)) {
    return res.status(403).json({ error: "This bot is licensed to a different LagosLife account." });
  }
  req.sess = sess;
  next();
}

function mergeSetCookies(baseCookie, setCookieHeaders) {
  const jar = {};
  for (const part of String(baseCookie || "").split(";")) {
    const eq = part.indexOf("=");
    if (eq > 0) jar[part.slice(0, eq).trim()] = part.slice(eq + 1).trim();
  }
  for (const sc of setCookieHeaders || []) {
    const kv = sc.split(";")[0];
    const eq = kv.indexOf("=");
    if (eq > 0) jar[kv.slice(0, eq).trim()] = kv.slice(eq + 1).trim();
  }
  return Object.entries(jar)
    .map(([k, v]) => `${k}=${v}`)
    .join("; ");
}

async function fetchLagosLife(cookie, urlPath, opts = {}) {
  try {
    const res = await fetch(`https://vatarverse.com${urlPath}`, {
      ...opts,
      signal: opts.signal || AbortSignal.timeout(15000),
      headers: {
        cookie: cookie || "",
        accept: "application/json",
        "user-agent": USER_AGENT,
        origin: "https://vatarverse.com",
        referer: "https://vatarverse.com/",
        ...(opts.body ? { "content-type": "application/json" } : {}),
        ...(opts.headers || {})
      }
    });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, data, headers: res.headers };
  } catch (err) {
    return { ok: false, status: 0, data: { error: err?.name === "TimeoutError" ? "Request timed out" : err.message }, headers: new Headers() };
  }
}

function getGameHour(game) {
  const mins = Number(game?.time || 0);
  return Math.floor(((mins % 1440) + 1440) % 1440 / 60);
}

function formatGameTime(game) {
  const mins = Math.floor(((Number(game?.time || 0) % 1440) + 1440) % 1440);
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  const ampm = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 || 12;
  return `${h12}:${String(m).padStart(2, "0")} ${ampm}`;
}

function isClubOpen(club, game) {
  if (!club?.hours) return true;
  const h = getGameHour(game);
  if (club.hours.open > club.hours.close) {
    return h >= club.hours.open || h < club.hours.close;
  }
  return h >= club.hours.open && h < club.hours.close;
}

// =========================================================================
// AUTH ROUTES
// =========================================================================
app.get("/api/auth/config", (req, res) => {
  res.json({
    requireAccessKey: Boolean(ACCESS_KEY),
    licensedOnly: ALLOWED_USERNAMES.length > 0
  });
});

app.post("/api/auth/login", async (req, res) => {
  if (!isAccessKeyValid(req.body?.accessKey)) {
    return res.status(403).json({ error: "Invalid license / access key." });
  }
  const username = String(req.body?.username || "").trim().replace(/^@/, "");
  const password = String(req.body?.password || "");
  if (!username || !password) {
    return res.status(400).json({ error: "Username and password are required." });
  }
  try {
    const loginRes = await fetch("https://lagoslife.app/api/auth/login", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json",
        origin: "https://lagoslife.app",
        referer: "https://lagoslife.app/",
        "user-agent": USER_AGENT
      },
      body: JSON.stringify({ username, password })
    });
    const d = await loginRes.json().catch(() => ({}));
    if (d.code === "two_factor") {
      return res.json({
        twoFactor: true,
        challenge: d.challenge,
        method: d.method || "email",
        to: d.to || ""
      });
    }
    if (!loginRes.ok) {
      return res.status(loginRes.status).json({ error: d.error || "Login failed." });
    }
    const setCookies = typeof loginRes.headers.getSetCookie === "function" ? loginRes.headers.getSetCookie() : [];
    const cookie = mergeSetCookies("", setCookies);
    if (!cookie) return res.status(401).json({ error: "No session cookie received." });

    const me = await fetchLagosLife(cookie, "/api/auth/me");
    const user = me.data?.user || { username };
    if (!isUserAllowed(user)) {
      return res.status(403).json({
        error: `This bot is licensed to a specific LagosLife account. @${user.username || username} is not authorized.`
      });
    }
    const token = signToken({ cookie, user, exp: Date.now() + 7 * 24 * 3600 * 1000 });
    sessions.set(token, { cookie, user, jobs: [] });
    res.json({ success: true, token, user });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/auth/2fa", async (req, res) => {
  if (!isAccessKeyValid(req.body?.accessKey)) {
    return res.status(403).json({ error: "Invalid license / access key." });
  }
  const challenge = String(req.body?.challenge || "").trim();
  const code = String(req.body?.code || "").trim();
  if (!challenge || !code) return res.status(400).json({ error: "Challenge and 2FA code required." });
  try {
    const r = await fetch("https://lagoslife.app/api/auth/2fa", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json",
        origin: "https://lagoslife.app",
        referer: "https://lagoslife.app/",
        "user-agent": USER_AGENT
      },
      body: JSON.stringify({ action: "login", challenge, code })
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok || !d.ok) return res.status(r.status || 400).json({ error: d.error || "Invalid 2FA code." });
    const setCookies = typeof r.headers.getSetCookie === "function" ? r.headers.getSetCookie() : [];
    const cookie = mergeSetCookies("", setCookies);
    const me = await fetchLagosLife(cookie, "/api/auth/me");
    const user = me.data?.user || { username: "player" };
    if (!isUserAllowed(user)) {
      return res.status(403).json({
        error: `This bot is licensed to a specific LagosLife account. @${user.username || "this account"} is not authorized.`
      });
    }
    const token = signToken({ cookie, user, exp: Date.now() + 7 * 24 * 3600 * 1000 });
    sessions.set(token, { cookie, user, jobs: [] });
    res.json({ success: true, token, user });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/auth/cookie", async (req, res) => {
  if (!isAccessKeyValid(req.body?.accessKey)) {
    return res.status(403).json({ error: "Invalid license / access key." });
  }
  const cookie = String(req.body?.cookie || "").trim();
  if (!cookie) return res.status(400).json({ error: "Session cookie is required." });
  try {
    const me = await fetchLagosLife(cookie, "/api/auth/me");
    if (!me.ok || !me.data?.user) {
      return res.status(401).json({ error: "Invalid or expired LagosLife session cookie." });
    }
    const user = me.data.user;
    if (!isUserAllowed(user)) {
      return res.status(403).json({
        error: `This bot is licensed to a specific LagosLife account. @${user.username} is not authorized.`
      });
    }
    const token = signToken({ cookie, user, exp: Date.now() + 7 * 24 * 3600 * 1000 });
    sessions.set(token, { cookie, user, jobs: [] });
    res.json({ success: true, token, user });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/auth/logout", (req, res) => {
  const token = String(req.headers["x-bot-token"] || "").trim();
  if (token) sessions.delete(token);
  res.json({ success: true });
});

// =========================================================================
// CLUBS & SPENDER ROUTES
// =========================================================================
app.get("/api/clubs", (req, res) => {
  const sess = getSession(req);
  const visible = sess ? CLUBS.filter((c) => isClubAllowedForUser(c, sess.user)) : CLUBS.filter((c) => !c.allowedUsers?.length);
  res.json({ clubs: visible });
});

app.get("/api/status", requireAuth, async (req, res) => {
  try {
    const saveRes = await fetchLagosLife(req.sess.cookie, "/api/save");
    const game = saveRes.data?.game || {};
    const gameTime = saveRes.ok ? formatGameTime(game) : "--:--";
    const visibleClubs = CLUBS.filter((c) => isClubAllowedForUser(c, req.sess.user));
    const clubOpenMap = {};
    for (const c of visibleClubs) clubOpenMap[c.id] = saveRes.ok ? isClubOpen(c, game) : true;

    res.json({
      user: req.sess.user,
      balance: saveRes.ok ? Number(game.money || 0) : null,
      location: game.location || "",
      gameTime,
      clubOpenMap,
      clubs: visibleClubs,
      hyperUnlocked: isHyperAllowed(req.sess.user),
      sessionExpired: saveRes.status === 401,
      jobs: req.sess.jobs.slice(0, 10)
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/spend/start", requireAuth, async (req, res) => {
  const clubId = String(req.body?.clubId || "").trim();
  const itemId = String(req.body?.itemId || "").trim();
  const quantity = Math.min(10000, Math.max(1, Math.floor(Number(req.body?.quantity) || 1)));
  const rawDelay = Number(req.body?.delayMs);
  const autoWait = Boolean(req.body?.autoWait);

  const club = CLUB_MAP[clubId];
  if (!club) return res.status(400).json({ error: "Invalid club selected." });
  if (!isClubAllowedForUser(club, req.sess.user)) {
    return res.status(403).json({ error: "This club is locked to another account." });
  }
  const item = club.items.find((i) => i.id === itemId);
  if (!item) return res.status(400).json({ error: "Invalid item selected for this club." });

  const hyperMode = isHyperAllowed(req.sess.user) && Number(req.body?.delayMs) === 500;
  const delayMs = hyperMode
    ? 500
    : item.isBigMoment
      ? Math.min(15000, Math.max(0, Number.isFinite(rawDelay) ? Math.floor(rawDelay) : 0))
      : Math.min(15000, Math.max(2000, Math.floor(rawDelay || 2000)));

  const existingActive = req.sess.jobs.find((j) =>
    ["RUNNING", "WAITING_OPEN", "PAUSED"].includes(j.status) && activeWorkers.has(j.id)
  );
  if (existingActive) {
    return res.status(409).json({
      error: `You already have an active job (${existingActive.bought}/${existingActive.quantity} ${existingActive.itemLabel}). Stop it before starting a new one.`
    });
  }

  const saveRes = await fetchLagosLife(req.sess.cookie, "/api/save");
  if (!saveRes.ok || !saveRes.data?.game) {
    return res.status(401).json({ error: "Could not load your LagosLife save. Re-login and try again." });
  }
  const game = saveRes.data.game;
  const startBalance = Number(game.money || 0);
  const totalCost = item.cost * quantity;
  if (startBalance < item.cost) {
    return res.status(400).json({ error: `Not enough cash for even 1x ${item.label}.` });
  }

  const openNow = isClubOpen(club, game);
  if (!openNow && !autoWait) {
    return res.status(400).json({
      error: `${club.name} is currently closed (in-game time: ${formatGameTime(game)}, opens at ${club.hours.open % 12 || 12} PM). Enable "Auto-wait until open" to queue it.`
    });
  }

  const jobId = "club_" + crypto.randomBytes(5).toString("hex");
  const job = {
    id: jobId,
    clubId: club.id,
    clubName: club.name,
    itemId: item.id,
    itemLabel: item.label,
    unitCost: item.cost,
    quantity,
    bought: 0,
    spent: 0,
    status: openNow ? "RUNNING" : "WAITING_OPEN",
    logs: [
      openNow
        ? `Started ${quantity}x ${item.label} at ${club.name}`
        : `Waiting for ${club.name} to open (currently ${formatGameTime(game)})...`
    ],
    createdAt: Date.now()
  };

  req.sess.jobs.unshift(job);
  if (req.sess.jobs.length > 15) req.sess.jobs.length = 15;
  saveJobsToDisk();
  const worker = { paused: false, cancelled: false };
  activeWorkers.set(jobId, worker);

  (async () => {
    try {
      let cachedSave = saveRes.data;
      let locationVerified = cachedSave.game.location === club.id;
      let venue429Streak = 0;

      while (!worker.cancelled && job.bought < quantity) {
        while (worker.paused && !worker.cancelled) await sleep(300);
        if (worker.cancelled) break;

        // Refresh /api/save on first run, every 10 buys, or for non-bigMoment items
        const needSaveRefresh = !item.isBigMoment || job.bought === 0 || job.bought % 10 === 0 || !locationVerified;
        if (needSaveRefresh) {
          const latest = await fetchLagosLife(req.sess.cookie, "/api/save");
          if (latest.status === 401) {
            job.logs.push("Session expired. Please sign in again.");
            job.status = "FAILED";
            break;
          }
          if (!latest.ok || !latest.data?.game) {
            job.logs.push(`Connection blip (${latest.status || "timeout"}), retrying in 3s...`);
            if (job.logs.length > 40) job.logs = job.logs.slice(-40);
            await sleepCancelable(3000, worker);
            continue;
          }
          cachedSave = latest.data;
        }
        const g = cachedSave.game;

        if (!isClubOpen(club, g)) {
          if (!autoWait) {
            job.logs.push(`${club.name} closed (${formatGameTime(g)}). Stopping.`);
            break;
          }
          job.status = "WAITING_OPEN";
          await sleepCancelable(10000, worker);
          continue;
        }

        job.status = "RUNNING";
        const curBalance = needSaveRefresh ? Number(g.money || 0) : startBalance - job.spent;
        if (curBalance < item.cost) {
          job.logs.push(`Insufficient funds remaining (₦${curBalance.toLocaleString("en-NG")}).`);
          break;
        }
        // Hard safety cap: never spend more than totalCost from starting balance
        if (startBalance - curBalance >= totalCost) {
          job.logs.push(`Safety cap reached (₦${(startBalance - curBalance).toLocaleString("en-NG")} spent). Stopping.`);
          break;
        }

        // Ensure player is in the target club before calling /api/venue (no money deducted here)
        if (!locationVerified && g.location !== club.id) {
          const moveOut = await fetchLagosLife(req.sess.cookie, "/api/save", {
            method: "PUT",
            body: JSON.stringify({
              game: { ...g, location: club.id, owner: g.owner || req.sess.user?.username, outbox: { notices: [], fx: [] } },
              owner: g.owner || req.sess.user?.username,
              base: cachedSave.updatedAt
            })
          });
          if (!moveOut.ok) {
            await sleepCancelable(2000, worker);
            continue;
          }
          locationVerified = true;
          await sleepCancelable(1500, worker);
        } else {
          locationVerified = true;
        }

        // For bigMoment items (e.g. Shut Down the Club), POST /api/venue handles deduction + leaderboard + receipt on the server.
        // In Hyper mode (aremocash01 only), fire 6-way parallel bursts and probe every 0.5s until a slot opens.
        const venueKind = item.venueKind || (item.worldEvent?.startsWith("venue:") ? item.worldEvent.slice(6) : "");
        if (hyperMode && item.isBigMoment && venueKind) {
          const remaining = quantity - job.bought;
          const burstSize = Math.min(6, remaining);
          const results = await Promise.all(
            Array.from({ length: burstSize }, () =>
              fetchLagosLife(req.sess.cookie, "/api/venue", {
                method: "POST",
                body: JSON.stringify({ kind: venueKind, id: crypto.randomBytes(16).toString("hex") })
              })
            )
          );
          let okCount = 0;
          let hit401 = false;
          let hit409 = false;
          let lastErr = "";
          for (const vr of results) {
            if (vr.ok) okCount++;
            else if (vr.status === 401) hit401 = true;
            else if (vr.status === 409) { hit409 = true; lastErr = vr.data?.error || "Not in club"; }
          }
          if (okCount > 0) {
            job.bought += okCount;
            job.spent += okCount * item.cost;
            job.logs.push(`🔥 Hyper +${okCount} (${job.bought}/${quantity} · ₦${job.spent.toLocaleString("en-NG")})`);
            if (job.logs.length > 40) job.logs = job.logs.slice(-40);
            saveJobsToDisk();
            if (item.worldEvent) {
              fetchLagosLife(req.sess.cookie, "/api/world", {
                method: "POST",
                body: JSON.stringify({ location: club.id, event: item.worldEvent })
              }).catch(() => {});
            }
          }
          if (hit401) {
            job.logs.push("Session expired. Please sign in again.");
            job.status = "FAILED";
            break;
          }
          if (hit409 && okCount === 0) {
            locationVerified = false;
            job.logs.push(`Venue (409): ${lastErr}`);
            await fetchLagosLife(req.sess.cookie, "/api/world", {
              method: "POST",
              body: JSON.stringify({ location: club.id })
            }).catch(() => {});
          }
          if (job.bought >= quantity) break;
          await sleepCancelable(500, worker);
          continue;
        }
        if (venueKind && ["shutdown", "takeover", "dorime", "parade", "round"].includes(venueKind)) {
          const venueId = item.isBigMoment ? crypto.randomBytes(16).toString("hex") : undefined;
          const venueBody = venueId ? { kind: venueKind, id: venueId } : { kind: venueKind };
          const venueRes = await fetchLagosLife(req.sess.cookie, "/api/venue", {
            method: "POST",
            body: JSON.stringify(venueBody)
          }).catch((e) => ({ ok: false, status: 0, data: { error: e.message } }));

          if (venueRes.status === 429) {
            venue429Streak += 1;
            const defaultWait = venue429Streak === 1 ? 5000 : 8000;
            const waitMs = Math.min(65000, Math.max(4000, Number(venueRes.data?.retryIn) || defaultWait));
            const msg = `LagosLife 429 cooldown: waiting ${Math.ceil(waitMs / 1000)}s before next 6-buy burst...`;
            if (job.logs[job.logs.length - 1] !== msg) job.logs.push(msg);
            if (job.logs.length > 40) job.logs = job.logs.slice(-40);
            await sleepCancelable(waitMs, worker);
            continue;
          }
          venue429Streak = 0;

          if (!venueRes.ok) {
            job.logs.push(`Venue (${venueRes.status}): ${venueRes.data?.error || "failed"}`);
            if (venueRes.status === 401) {
              job.status = "FAILED";
              break;
            }
            if (venueRes.status === 409) {
              locationVerified = false;
              await fetchLagosLife(req.sess.cookie, "/api/world", {
                method: "POST",
                body: JSON.stringify({ location: club.id })
              }).catch(() => {});
            }
            if (item.isBigMoment) {
              await sleepCancelable(2000, worker);
              continue;
            }
          }
        }

        // Only deduct in PUT /api/save for non-bigMoment items (bigMoment is already deducted by /api/venue)
        if (!item.isBigMoment) {
          let saved = false;
          let saveData = cachedSave;
          for (let attempt = 0; attempt < 4 && !worker.cancelled; attempt++) {
            const curGame = saveData.game;
            curGame.location = club.id;
            curGame.money = Number(curGame.money || 0) - item.cost;
            curGame.stats = curGame.stats || {};
            curGame.stats.actionsDone = curGame.stats.actionsDone || {};
            curGame.stats.actionsDone[item.id] = Number(curGame.stats.actionsDone[item.id] || 0) + 1;

            const owner = curGame.owner || req.sess.user?.username;
            const saveOut = await fetchLagosLife(req.sess.cookie, "/api/save", {
              method: "PUT",
              body: JSON.stringify({
                game: { ...curGame, owner, outbox: curGame.outbox || { notices: [], fx: [] } },
                owner,
                base: saveData.updatedAt
              })
            });
            if (saveOut.ok) {
              saved = true;
              break;
            }
            if (saveOut.status === 409) {
              await sleepCancelable(2000, worker);
              const refreshed = await fetchLagosLife(req.sess.cookie, "/api/save");
              if (refreshed.ok && refreshed.data?.game) {
                saveData = refreshed.data;
                continue;
              }
            }
            job.logs.push(`Save error (${saveOut.status}): ${saveOut.data?.error || "retrying..."}`);
            break;
          }
          if (!saved) {
            await sleepCancelable(2500, worker);
            continue;
          }
        }

        // Broadcast live room event (fire-and-forget so it doesn't add latency)
        if (item.worldEvent) {
          fetchLagosLife(req.sess.cookie, "/api/world", {
            method: "POST",
            body: JSON.stringify({ location: club.id, event: item.worldEvent })
          }).catch(() => {});
        }

        job.bought += 1;
        job.spent += item.cost;
        if (job.bought === 1 || job.bought % 5 === 0 || job.bought === quantity) {
          job.logs.push(`#${job.bought}/${quantity} ${item.emoji} ${item.label} (₦${job.spent.toLocaleString("en-NG")} spent)`);
        }
        if (job.logs.length > 40) job.logs = job.logs.slice(-40);
        saveJobsToDisk();

        await sleepCancelable(delayMs, worker);
      }

      if (worker.cancelled) {
        job.status = "CANCELLED";
        job.logs.push("Stopped by user.");
      } else if (job.status !== "FAILED") {
        job.status = "COMPLETED";
        job.logs.push(`Finished! Bought ${job.bought}x (₦${job.spent.toLocaleString("en-NG")}).`);
      }
    } catch (err) {
      job.status = "FAILED";
      job.logs.push(`Error: ${err.message}`);
    } finally {
      saveJobsToDisk();
      activeWorkers.delete(jobId);
    }
  })();

  res.json({ success: true, job, totalCost });
});

app.post("/api/spend/control", requireAuth, (req, res) => {
  const jobId = String(req.body?.jobId || "");
  const action = String(req.body?.action || "");
  const w = activeWorkers.get(jobId);
  const job = req.sess.jobs.find((j) => j.id === jobId);
  if (!w || !job) return res.status(404).json({ error: "Active job not found." });

  if (action === "pause") {
    w.paused = true;
    job.status = "PAUSED";
  } else if (action === "resume") {
    w.paused = false;
    job.status = "RUNNING";
  } else if (action === "stop") {
    w.cancelled = true;
    job.status = "CANCELLED";
  }
  res.json({ success: true, job });
});

app.get("/api/health", (req, res) => res.json({ ok: true, activeJobs: activeWorkers.size }));

app.get("/widget.js", (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.type("application/javascript");
  try {
    const src = fs.readFileSync(path.join(__dirname, "widget.js"), "utf8");
    res.send(src.replace("__ALLOWED_USERNAMES__", JSON.stringify(ALLOWED_USERNAMES)));
  } catch {
    res.status(404).send("// widget not found");
  }
});

// Keep Render awake while a background job is actively running
setInterval(() => {
  if (activeWorkers.size === 0) return;
  const selfUrl = process.env.RENDER_EXTERNAL_URL || (process.env.RENDER_EXTERNAL_HOSTNAME ? `https://${process.env.RENDER_EXTERNAL_HOSTNAME}` : "");
  if (selfUrl) fetch(`${selfUrl}/api/health`).catch(() => {});
}, 4 * 60 * 1000);

app.listen(PORT, () => {
  console.log(`LagosLife Club Bot running on http://localhost:${PORT}`);
});
