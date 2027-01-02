const https = require("https");

const DB_URL = (
  process.env.FIREBASE_DB_URL ||
  "https://winaddapro-default-rtdb.firebaseio.com"
).replace(/\/+$/, "");

const DB_SECRET = (process.env.FIREBASE_DB_SECRET || "").trim();

const SEED_MATCHES = {
  m_ind_aus_t20: {
    title: "India vs Australia • 1st T20I",
    sport: "cricket",
    status: "live",
    label: "LIVE • 14.2 OV",
    teamA: { name: "India", back: 1.72, lay: 1.76 },
    teamB: { name: "Australia", back: 2.28, lay: 2.34 },
    session: { line: 184, noOdds: 1.88, yesOdds: 1.92 },
    updatedAt: new Date().toISOString(),
  },
  m_bpl_dhaka_sylhet: {
    title: "Dhaka Capitals vs Sylhet Titans",
    sport: "cricket",
    status: "upcoming",
    label: "TODAY • 19:00",
    teamA: { name: "Dhaka Capitals", back: 1.94, lay: 1.98 },
    teamB: { name: "Sylhet Titans", back: 1.96, lay: 2.02 },
    session: { line: 168, noOdds: 1.86, yesOdds: 1.94 },
    updatedAt: new Date().toISOString(),
  },
};

function rtdbUrl(path) {
  const cleanPath = String(path || "")
    .replace(/^\/+|\/+$/g, "")
    .replace(/\.json$/i, "");
  const authQuery = DB_SECRET
    ? `?auth=${encodeURIComponent(DB_SECRET)}`
    : "";
  return `${DB_URL}/${cleanPath}.json${authQuery}`;
}

function rtdbRequest(path, method = "GET", payload = null) {
  const url = new URL(rtdbUrl(path));
  const body = payload === null ? null : JSON.stringify(payload);
  const headers = { Accept: "application/json" };

  if (body !== null) {
    headers["Content-Type"] = "application/json";
    headers["Content-Length"] = Buffer.byteLength(body);
  }

  return new Promise((resolve, reject) => {
    const req = https.request(
      {
        hostname: url.hostname,
        path: `${url.pathname}${url.search}`,
        method,
        headers,
      },
      (res) => {
        let raw = "";
        res.on("data", (chunk) => {
          raw += chunk;
        });
        res.on("end", () => {
          if (res.statusCode < 200 || res.statusCode >= 300) {
            return reject(
              new Error(`Firebase ${method} HTTP ${res.statusCode}: ${raw}`)
            );
          }
          if (!raw) return resolve(null);
          try {
            resolve(JSON.parse(raw));
          } catch (err) {
            reject(new Error(`Invalid JSON from Firebase: ${err.message}`));
          }
        });
      }
    );

    req.on("error", reject);
    if (body !== null) req.write(body);
    req.end();
  });
}

async function syncMarkets() {
  await rtdbRequest("markets", "PUT", SEED_MATCHES);
  console.log("Seeded fresh matches into RTDB markets.");
}

syncMarkets()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("Sync failed:", err.message || err);
    process.exit(1);
  });
