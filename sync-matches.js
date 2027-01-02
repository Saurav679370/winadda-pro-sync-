const https = require("https");

const DB_URL = (
  process.env.FIREBASE_DB_URL ||
  "https://winaddapro-default-rtdb.firebaseio.com"
).replace(/\/+$/, "");

const DB_SECRET = (process.env.FIREBASE_DB_SECRET || "").trim();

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
  const markets = (await rtdbRequest("markets", "GET")) || {};
  const ids = Object.keys(markets);
  console.log(`Synced markets check OK: ${ids.length} markets found.`);

  // Yahan live cricket feed se matches aayein toh PATCH se update karein:
  // await rtdbRequest(`markets/${matchId}`, "PATCH", {
  //   status: "live",
  //   updatedAt: new Date().toISOString(),
  // });
}

syncMarkets()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("Sync failed:", err.message || err);
    process.exit(1);
  });
