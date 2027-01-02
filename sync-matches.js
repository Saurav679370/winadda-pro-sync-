<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>WinAdda Pro — Live Markets</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: system-ui, sans-serif; background: #0c121d; color: #f4f7fb; padding: 16px; }
    .topbar { display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; padding-bottom: 12px; border-bottom: 1px solid #223047; }
    .brand { font-size: 18px; font-weight: 700; }
    .status-pill { font-size: 12px; padding: 4px 10px; border-radius: 999px; background: #133829; color: #5eead4; border: 1px solid #1f6b52; }
    .section-title { font-size: 13px; text-transform: uppercase; color: #9fb0c7; margin-bottom: 10px; }
    .matches-list { display: grid; gap: 12px; }
    .match-card { background: #151f30; border: 1px solid #273752; border-radius: 12px; padding: 14px; }
    .match-header { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 10px; }
    .match-title { font-size: 15px; font-weight: 700; }
    .match-badge { font-size: 11px; padding: 3px 8px; border-radius: 6px; background: #1e3a5f; color: #93c5fd; }
    .odds-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
    .team-box { background: #0f1724; border: 1px solid #223149; border-radius: 8px; padding: 10px; }
    .team-name { font-size: 13px; font-weight: 600; margin-bottom: 6px; }
    .odds-pair { display: flex; gap: 6px; }
    .odd { flex: 1; text-align: center; padding: 6px 4px; border-radius: 6px; font-size: 12px; font-weight: 700; }
    .back { background: #1d4ed8; color: #eff6ff; }
    .lay { background: #9d174d; color: #fdf2f8; }
    .session-bar { margin-top: 8px; font-size: 12px; color: #cbd5e1; display: flex; justify-content: space-between; }
    .empty-state { background: #151f30; border: 1px dashed #334155; border-radius: 12px; padding: 20px; text-align: center; color: #94a3b8; }
  </style>
</head>
<body>
  <div class="topbar">
    <div class="brand">WINADDA PRO</div>
    <div id="syncStatus" class="status-pill">Syncing...</div>
  </div>
  <div class="section-title">Top Matches</div>
  <div id="matchesList" class="matches-list"></div>
  <script>
    const DB_URL = "https://winaddapro-default-rtdb.firebaseio.com";
    const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
    function renderMatches(data) {
      const box = document.getElementById("matchesList");
      const status = document.getElementById("syncStatus");
      const entries = data && typeof data === "object" ? Object.entries(data).filter(([, m]) => m && m.status !== "settled") : [];
      if (!entries.length) {
        status.textContent = "No Active Markets";
        box.innerHTML = `<div class="empty-state">No live or upcoming markets found in RTDB.</div>`;
        return;
      }
      status.textContent = "Live Firebase Sync Active";
      box.innerHTML = entries.map(([id, m]) => {
        const session = m.session ? `<div class="session-bar"><span>Session: ${esc(m.session.line ?? "-")}</span><span>No: ${esc(m.session.noOdds ?? "-")} / Yes: ${esc(m.session.yesOdds ?? "-")}</span></div>` : "";
        return `<article class="match-card" data-match-id="${esc(id)}"><div class="match-header"><div class="match-title">${esc(m.title || id)}</div><div class="match-badge">${esc(m.label || (m.status || "LIVE").toUpperCase())}</div></div><div class="odds-grid"><div class="team-box"><div class="team-name">${esc(m.teamA?.name || "Team A")}</div><div class="odds-pair"><div class="odd back">BACK ${esc(m.teamA?.back ?? "-")}</div><div class="odd lay">LAY ${esc(m.teamA?.lay ?? "-")}</div></div></div><div class="team-box"><div class="team-name">${esc(m.teamB?.name || "Team B")}</div><div class="odds-pair"><div class="odd back">BACK ${esc(m.teamB?.back ?? "-")}</div><div class="odd lay">LAY ${esc(m.teamB?.lay ?? "-")}</div></div></div></div>${session}</article>`;
      }).join("");
    }
    async function loadMarkets() {
      const status = document.getElementById("syncStatus");
      try {
        const res = await fetch(`${DB_URL}/markets.json?t=${Date.now()}`, { cache: "no-store" });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        renderMatches(await res.json());
      } catch (e) {
        status.textContent = "Sync Error";
        document.getElementById("matchesList").innerHTML = `<div class="empty-state">Unable to load live markets right now.</div>`;
      }
    }
    loadMarkets();
    setInterval(loadMarkets, 15000);
  </script>
</body>
</html>
