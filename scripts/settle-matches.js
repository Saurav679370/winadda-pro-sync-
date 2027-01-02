const https = require("https");

const DB_URL = (
  process.env.FIREBASE_DB_URL ||
  "https://winaddapro-default-rtdb.firebaseio.com"
).replace(/\/+$/, "");

const DB_SECRET = (process.env.FIREBASE_DB_SECRET || "").trim();
const MATCH_ID = (process.env.MATCH_ID || "m_1798231894060").trim();

function rtdbUrl(path) {
  const cleanPath = String(path || "")
    .replace(/^\/+|\/+$/g, "")
    .replace(/\.json$/i, "");
  const authQuery = DB_SECRET ? `?auth=${encodeURIComponent(DB_SECRET)}` : "";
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

async function main() {
  const market = await rtdbRequest(`markets/${MATCH_ID}`, "GET");
  if (!market) {
    console.log(`Market ${MATCH_ID} not found — nothing to settle.`);
    return;
  }

  if (market.status === "settled") {
    console.log(`Market ${MATCH_ID} already settled.`);
    return;
  }

  const entries = (await rtdbRequest(`entries/${MATCH_ID}`, "GET")) || {};
  const entryIds = Object.keys(entries);
  console.log(`Found ${entryIds.length} entries for ${MATCH_ID}.`);

  await rtdbRequest(`markets/${MATCH_ID}`, "PATCH", {
    status: "settled",
    settledAt: new Date().toISOString(),
  });

  console.log(`Marked ${MATCH_ID} as settled.`);
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("Settlement failed:", err.message || err);
    process.exit(1);
  });
