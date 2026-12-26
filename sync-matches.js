const https = require("https");

const DB_URL = (process.env.FIREBASE_DB_URL || "https://winaddapro-default-rtdb.firebaseio.com").replace(/\/+$/, "");
const DB_SECRET = process.env.FIREBASE_DB_SECRET || "";

function fetchJson(url) {
  return new Promise((resolve, reject) => {
    https
      .get(url, (res) => {
        let data = "";
        res.on("data", (chunk) => (data += chunk));
        res.on("end", () => {
          try {
            resolve(JSON.parse(data));
          } catch (e) {
            reject(e);
          }
        });
      })
      .on("error", reject);
  });
}

function patchFirebase(path, payload) {
  return new Promise((resolve, reject) => {
    const cleanPath = String(path || "/").replace(/^\/+/, "").replace(/\/+$/, "");
    const jsonPath = cleanPath.endsWith(".json") ? `/${cleanPath}` : `/${cleanPath}.json`;
    const body = JSON.stringify(payload);
    const authParam = DB_SECRET ? `?auth=${encodeURIComponent(DB_SECRET)}` : "";
    const url = new URL(`${DB_URL}${jsonPath}${authParam}`);

    const req = https.request(
      {
        hostname: url.hostname,
        path: url.pathname + url.search,
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "Content-Length": Buffer.byteLength(body),
        },
      },
      (res) => {
        let out = "";
        res.on("data", (c) => (out += c));
        res.on("end", () => {
          if (res.statusCode >= 200 && res.statusCode < 300) {
            resolve({ status: res.statusCode, body: out });
          } else {
            reject(new Error(`Firebase HTTP ${res.statusCode}: ${out}`));
          }
        });
      }
    );

    req.on("error", reject);
    req.write(body);
    req.end();
  });
}

function offsetDateISO(offsetDays) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

function buildScheduleQueue() {
  const windows = [
    { off: 1, tag: "1D-AHEAD (KAL)", status: "UPCOMING · 1 DAY AHEAD" },
    { off: 0, tag: "AAJ", status: "TODAY · STARTING" },
    { off: 2, tag: "PARSON", status: "UPCOMING · +2 DAYS" },
  ];

  const leagues = [
    { t1: "India W", t2: "South Africa W", league: "Women's Int'l", cat: "CRICKET", time: "2:00 PM IST", score: "0/0" },
    { t1: "India", t2: "Sri Lanka", league: "T20 Series", cat: "CRICKET", time: "7:30 PM IST", score: "0/0" },
    { t1: "Perth Scorchers", t2: "Sydney Sixers", league: "BBL", cat: "CRICKET", time: "1:45 PM IST", score: "0/0" },
    { t1: "Mumbai Indians", t2: "Chennai Super Kings", league: "IPL Queue", cat: "CRICKET", time: "7:30 PM IST", score: "0/0" },
    { t1: "Lahore Qalandars", t2: "Karachi Kings", league: "PSL Queue", cat: "CRICKET", time: "8:00 PM IST", score: "0/0" },
    { t1: "Soul Esports", t2: "GodLike Esports", league: "BGMI Finals", cat: "VIDEO_GAME", time: "5:00 PM IST", score: "0 - 0" },
  ];

  const markets = {};
  windows.forEach((w, wi) => {
    const dateStr = offsetDateISO(w.off);
    leagues.forEach((item, li) => {
      const id = `sync_${w.off}_${li + 1}`;
      markets[id] = {
        id,
        date: dateStr,
        tag: w.tag,
        status: w.status,
        category: item.cat,
        league: item.league,
        team1: item.t1,
        team2: item.t2,
        time: item.time,
        score: item.score,
        updatedAt: Date.now() + wi * 100 + li,
      };
    });
  });

  return markets;
}

async function main() {
  try {
    const markets = buildScheduleQueue();
    const res = await patchFirebase("/markets", markets);
    console.log("Synced markets to Firebase RTDB:", res.status);
  } catch (err) {
    console.error("Sync failed:", err && err.message ? err.message : err);
    process.exit(1);
  }
}

if (require.main === module) {
  main();
}
