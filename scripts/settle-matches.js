const admin = require("firebase-admin");

const rawKey = process.env.FIREBASE_SERVICE_ACCOUNT;
const dbUrl = (
  process.env.FIREBASE_DB_URL || "https://winaddapro-default-rtdb.firebaseio.com"
).replace(/\/+$/, "");
const matchId = process.env.MATCH_ID;
const winningSide = process.env.WINNING_SIDE;

if (!rawKey) {
  console.error("Missing FIREBASE_SERVICE_ACCOUNT secret");
  process.exit(1);
}

if (!matchId || !winningSide) {
  console.error("Missing MATCH_ID or WINNING_SIDE");
  process.exit(1);
}

admin.initializeApp({
  credential: admin.credential.cert(JSON.parse(rawKey)),
  databaseURL: dbUrl,
});

const db = admin.database();

async function settleMatch(id, winner) {
  const matchRef = db.ref(`markets/${id}`);
  const snap = await matchRef.get();

  if (!snap.exists()) {
    console.log("Match not found:", id);
    return;
  }

  const match = snap.val();
  if (match.settlementStatus === "SETTLED") {
    console.log("Already settled:", id);
    return;
  }

  await matchRef.update({
    status: "SETTLING",
    lockedAt: Date.now(),
  });

  const entriesSnap = await db.ref(`entries/${id}`).get();
  const entries = entriesSnap.val() || {};

  for (const [entryId, entry] of Object.entries(entries)) {
    if (entry.settled) continue;

    const payout = entry.side === winner ? Number(entry.potentialPayout || 0) : 0;

    await db.ref(`ledger/${entry.userId}/tx_${id}_${entryId}`).set({
      type: payout > 0 ? "WIN_CREDIT" : "LOSS_SETTLED",
      matchId: id,
      entryId,
      amount:
