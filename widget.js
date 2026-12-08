(() => {
  if (window.__clubBotWidget) return;
  window.__clubBotWidget = true;

  const ALLOWED = new Set(__ALLOWED_USERNAMES__);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  function randHex32() {
    const arr = new Uint8Array(16);
    crypto.getRandomValues(arr);
    return Array.from(arr, (b) => b.toString(16).padStart(2, "0")).join("");
  }

  function fmtNaira(n) {
    const v = Number(n || 0);
    if (v >= 1e12) return "₦" + (v / 1e12).toFixed(2) + "T";
    if (v >= 1e9) return "₦" + (v / 1e9).toFixed(2) + "B";
    if (v >= 1e6) return "₦" + (v / 1e6).toFixed(2) + "M";
    return "₦" + v.toLocaleString("en-NG");
  }

  function findClickableByText(patterns, maxLen = 80) {
    const els = Array.from(document.querySelectorAll("button, [role='button'], [role='tab'], a, div, span"));
    for (const pat of patterns) {
      const target = pat.toLowerCase();
      // Find smallest visible element matching text outside our widget
      const matches = els.filter((el) => {
        if (el.closest("#clubbot-float-root")) return false;
        if (el.offsetParent === null) return false;
        const txt = (el.innerText || el.textContent || "").trim().toLowerCase();
        return txt.length > 0 && txt.length <= maxLen && txt.includes(target);
      });
      if (matches.length) {
        matches.sort((a, b) => (a.innerText || "").length - (b.innerText || "").length);
        const el = matches[0];
        return el.closest("button, [role='button'], [role='tab'], a") || el;
      }
    }
    return null;
  }

  function isElementDisabled(el) {
    if (!el) return true;
    if (el.disabled || el.getAttribute("aria-disabled") === "true") return true;
    const style = window.getComputedStyle(el);
    if (style.pointerEvents === "none") return true;
    return false;
  }

  const host = document.createElement("div");
  host.id = "clubbot-float-root";
  host.style.cssText = "position:fixed;bottom:16px;right:16px;z-index:2147483647;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;";
  const shadow = host.attachShadow({ mode: "open" });

  shadow.innerHTML = `
    <style>
      * { box-sizing: border-box; }
      .pill {
        background: #0f172a; color: #fff; border: none; border-radius: 999px;
        padding: 10px 16px; font-weight: 700; font-size: 13px; cursor: pointer;
        box-shadow: 0 8px 24px rgba(15,23,42,0.28); display: flex; align-items: center; gap: 8px;
      }
      .panel {
        width: 305px; max-width: 90vw; background: rgba(255,255,255,0.97); color: #0f172a;
        backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px);
        border: 1px solid #e2e8f0; border-radius: 18px; padding: 14px;
        box-shadow: 0 16px 40px rgba(15,23,42,0.22); display: none;
      }
      .panel.open { display: block; }
      .top { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; }
      .title { font-weight: 800; font-size: 14px; display: flex; align-items: center; gap: 6px; }
      .badge { font-size: 11px; padding: 2px 7px; border-radius: 999px; background: #eff6ff; color: #2563eb; font-weight: 700; }
      .min-btn { background: #f1f5f9; border: none; border-radius: 8px; padding: 4px 9px; font-size: 12px; font-weight: 700; cursor: pointer; color: #475569; }
      label { display: block; font-size: 11px; font-weight: 700; color: #64748b; margin: 8px 0 4px; text-transform: uppercase; }
      select, input {
        width: 100%; height: 38px; border-radius: 9px; border: 1px solid #cbd5e1;
        padding: 0 10px; font-size: 13px; color: #0f172a; background: #fff; outline: none;
      }
      .chips { display: flex; flex-wrap: wrap; gap: 5px; margin-bottom: 6px; }
      .chip {
        border: 1px solid #cbd5e1; background: #fff; color: #0f172a; border-radius: 999px;
        padding: 4px 9px; font-size: 11px; font-weight: 700; cursor: pointer;
      }
      .chip.active { background: #0f172a; color: #fff; border-color: #0f172a; }
      .btn {
        width: 100%; height: 42px; border: none; border-radius: 10px; margin-top: 10px;
        background: #0f172a; color: #fff; font-weight: 700; font-size: 13px; cursor: pointer;
      }
      .btn:disabled { opacity: 0.5; cursor: not-allowed; }
      .btn-stop { background: #fee2e2; color: #dc2626; margin-top: 6px; height: 36px; }
      .stat {
        margin-top: 10px; padding: 9px; border-radius: 10px; background: #f8fafc;
        border: 1px solid #e2e8f0; font-size: 12px; line-height: 1.45;
      }
      .bar { height: 6px; background: #e2e8f0; border-radius: 999px; overflow: hidden; margin: 6px 0; }
      .bar > div { height: 100%; background: linear-gradient(90deg,#2563eb,#16a34a); width: 0%; transition: width 0.2s; }
      .err { color: #dc2626; font-size: 12px; font-weight: 600; margin-top: 8px; }
    </style>

    <button class="pill" id="togglePill">🍾 ClubBot VIP</button>
    <div class="panel" id="panel">
      <div class="top">
        <div class="title">🍾 ClubBot VIP <span class="badge" id="userBadge">checking...</span></div>
        <button class="min-btn" id="minBtn">Hide</button>
      </div>
      <div id="lockedMsg" class="err" style="display:none;"></div>
      <div id="controls" style="display:none;">
        <label>Mode</label>
        <select id="modeSelect">
          <option value="burst" selected>⚡ 6x Parallel Burst + VIP (Fastest)</option>
          <option value="ui">🎭 Walk &amp; Click Screen Only (Visual)</option>
        </select>

        <label>Action</label>
        <select id="kindSelect">
          <option value="shutdown" data-cost="1000000000" data-match="shut down the club">🔒 Shut Down the Club (₦1.00B)</option>
          <option value="bigtable" data-cost="500000000" data-match="big man vip table">🎩 Book the Big Man VIP Table (₦500M)</option>
          <option value="takeover" data-cost="10000000" data-match="take over">👑 Take Over Club (₦10M)</option>
          <option value="parade" data-cost="1000000" data-match="parade">🍾 Parade (₦1M)</option>
          <option value="dorime" data-cost="50000" data-match="gold">✨ Gold Bottle (₦50k)</option>
        </select>

        <label>Quantity (1 – 10,000)</label>
        <div class="chips" id="chips">
          <button class="chip" data-q="20">20x</button>
          <button class="chip active" data-q="100">100x</button>
          <button class="chip" data-q="500">500x</button>
          <button class="chip" data-q="1000">1k</button>
          <button class="chip" data-q="5000">5k</button>
          <button class="chip" data-q="10000">10k</button>
        </div>
        <input id="qty" type="number" min="1" max="10000" value="100" inputmode="numeric" />
        <button class="btn" id="startBtn">Start</button>
        <button class="btn btn-stop" id="stopBtn" style="display:none;">Stop Order</button>
        <div class="stat" id="statBox" style="display:none;">
          <div id="statText">Ready</div>
          <div class="bar"><div id="barFill"></div></div>
          <div id="spentText" style="font-weight:700;color:#2563eb;"></div>
        </div>
      </div>
    </div>
  `;

  document.body.appendChild(host);

  const $ = (id) => shadow.getElementById(id);
  let running = false;
  let cancelled = false;

  $("togglePill").onclick = () => {
    $("panel").classList.add("open");
    $("togglePill").style.display = "none";
  };
  $("minBtn").onclick = () => {
    $("panel").classList.remove("open");
    $("togglePill").style.display = "flex";
  };

  $("chips").querySelectorAll(".chip").forEach((c) => {
    c.onclick = () => {
      $("chips").querySelectorAll(".chip").forEach((x) => x.classList.remove("active"));
      c.classList.add("active");
      $("qty").value = c.dataset.q;
    };
  });

  async function initAuth() {
    try {
      const me = await fetch("/api/auth/me", { credentials: "include" }).then((r) => r.json());
      const uname = String(me?.user?.username || "").trim().toLowerCase();
      if (!uname) {
        $("userBadge").textContent = "Not logged in";
        $("lockedMsg").textContent = "Sign in to Vatarverse first, then tap the bookmark again.";
        $("lockedMsg").style.display = "block";
        return;
      }
      $("userBadge").textContent = "@" + me.user.username;
      if (ALLOWED.size > 0 && !ALLOWED.has(uname)) {
        $("lockedMsg").textContent = `@${me.user.username} is not licensed for this bot.`;
        $("lockedMsg").style.display = "block";
        return;
      }
      $("controls").style.display = "block";
    } catch {
      $("userBadge").textContent = "Offline";
    }
  }

  $("stopBtn").onclick = () => {
    cancelled = true;
    $("statText").textContent = "Stopping...";
  };

  async function runUiClickMode(matchText, cost, total) {
    let bought = 0;
    while (bought < total && !cancelled) {
      // Ensure VIP booth tab is open so the card is visible
      const vipTab = findClickableByText(["vip booth", "vip section"], 25);
      if (vipTab) {
        vipTab.click();
        await sleep(300);
      }

      const card = findClickableByText([matchText], 120);
      if (!card) {
        $("statText").textContent = `Open club spots & tap VIP booth ("${matchText}" not visible)...`;
        await sleep(1200);
        continue;
      }

      const cardTxt = (card.innerText || "").toLowerCase();
      const hasTimer = /\b\d+s\b/.test(cardTxt);
      if (isElementDisabled(card) || hasTimer) {
        $("statText").textContent = `Waiting for cooldown timer on screen (${bought}/${total})...`;
        await sleep(800);
        continue;
      }

      $("statText").textContent = `Clicking "${matchText}" (${bought + 1}/${total})...`;
      card.click();
      await sleep(350);

      // Click confirmation modal button if one pops up
      const confirmBtn = findClickableByText(["confirm", "pay ₦", "buy now", "shut down"], 40);
      if (confirmBtn && confirmBtn !== card && !isElementDisabled(confirmBtn)) {
        confirmBtn.click();
      }

      bought += 1;
      $("barFill").style.width = `${Math.round((bought / total) * 100)}%`;
      $("spentText").textContent = `Clicked: ${bought}/${total} (${fmtNaira(bought * cost)})`;

      // Wait for walk-to-VIP + loading animation
      await sleep(1800);
    }
    return bought;
  }

  async function runBurstMode(kind, cost, total, matchText) {
    let bought = 0;

    // Click VIP booth tab + 1 real UI click on the card so the avatar walks into VIP and sits down
    const vipTab = findClickableByText(["vip booth", "vip section"], 25);
    if (vipTab) {
      vipTab.click();
      await sleep(250);
    }
    const firstCard = findClickableByText([matchText], 120);
    if (firstCard && !isElementDisabled(firstCard) && !/\b\d+s\b/.test((firstCard.innerText || "").toLowerCase())) {
      $("statText").textContent = "Walking to VIP & starting burst...";
      firstCard.click();
      await sleep(300);
      const confirmBtn = findClickableByText(["confirm", "pay ₦", "buy now", "shut down"], 40);
      if (confirmBtn && confirmBtn !== firstCard && !isElementDisabled(confirmBtn)) {
        confirmBtn.click();
      }
      bought = 1;
      $("barFill").style.width = `${Math.round((bought / total) * 100)}%`;
      $("spentText").textContent = `Bought: ${bought}/${total} (${fmtNaira(bought * cost)})`;
    }
    while (bought < total && !cancelled) {
      const burstSize = kind === "shutdown" ? Math.min(6, total - bought) : 1;
      $("statText").textContent = `Firing ${burstSize}x burst (${bought}/${total})...`;

      const reqs = Array.from({ length: burstSize }, () =>
        fetch("/api/venue", {
          method: "POST",
          credentials: "include",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(kind === "shutdown" ? { kind, id: randHex32() } : { kind })
        })
          .then(async (r) => ({ status: r.status, data: await r.json().catch(() => ({})) }))
          .catch(() => ({ status: 0, data: { error: "Network error" } }))
      );

      const results = await Promise.all(reqs);
      let okCount = 0;
      let hit429 = false;
      let err409 = "";

      for (const res of results) {
        if (res.status >= 200 && res.status < 300) okCount++;
        else if (res.status === 429) hit429 = true;
        else if (res.status === 409) err409 = res.data?.error || "Walk inside a club first!";
      }

      bought += okCount;
      $("barFill").style.width = `${Math.round((bought / total) * 100)}%`;
      $("spentText").textContent = `Bought: ${bought}/${total} (${fmtNaira(bought * cost)})`;

      if (err409 && okCount === 0) {
        $("statText").textContent = err409;
        await sleep(2500);
        continue;
      }
      if (bought >= total || cancelled) break;
      if (hit429 || okCount === 0) {
        for (let s = 5; s > 0 && !cancelled; s--) {
          $("statText").textContent = `Cooldown (429): ${s}s...`;
          await sleep(1000);
        }
      }
    }
    return bought;
  }

  $("startBtn").onclick = async () => {
    if (running) return;
    const mode = $("modeSelect").value;
    const opt = $("kindSelect").selectedOptions[0];
    const kind = opt.value;
    const cost = Number(opt.dataset.cost || 0);
    const matchText = opt.dataset.match || "shut down the club";
    const total = Math.min(10000, Math.max(1, Math.floor(Number($("qty").value) || 1)));

    running = true;
    cancelled = false;
    $("startBtn").disabled = true;
    $("startBtn").textContent = "Running...";
    $("stopBtn").style.display = "block";
    $("statBox").style.display = "block";

    const bought = mode === "ui"
      ? await runUiClickMode(matchText, cost, total)
      : await runBurstMode(kind, cost, total, matchText);

    $("statText").textContent = cancelled ? `Stopped at ${bought}/${total}` : `Done! ${bought}/${total} completed.`;
    running = false;
    $("startBtn").disabled = false;
    $("startBtn").textContent = "Start";
    $("stopBtn").style.display = "none";
  };

  initAuth();
})();
