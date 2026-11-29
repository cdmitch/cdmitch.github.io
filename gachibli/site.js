// Gachibli website: leaderboard, all cards, and each viewer's binder (?user=login).
// Reads data/cards.json and data/collections.json, which the bot publishes.
// Everything from the data goes into the page with textContent, never as HTML.
(function () {
  const FOILS = ["holo", "etched", "prismatic"];
  const FOIL_LABEL = { holo: "Holo", etched: "Etched", prismatic: "Prismatic" };
  const main = document.getElementById("main");
  const params = new URLSearchParams(location.search);

  let cards = [];      // every card, all seasons
  let data = null;     // collections.json
  let season = 1;
  let seasonCards = [];
  let fiveIds = new Set();

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function cardWidth() {
    return window.innerWidth < 560 ? 140 : 170;
  }

  function binderUrl(login) {
    return `./?user=${encodeURIComponent(login)}`;
  }

  function plural(n, word) {
    return `${n} ${word}${n === 1 ? "" : "s"}`;
  }

  // ---- Per-viewer numbers for the current season ----

  // cards[season][card_id] = [copies, holo, etched, prismatic]
  function owned(v, s = season) {
    return (v.cards && v.cards[String(s)]) || {};
  }

  function stats(v) {
    const mine = owned(v);
    const ids = Object.keys(mine).filter((id) => seasonCards.some((c) => c.id === id));
    let foils = 0;
    for (const id of ids) foils += mine[id][1] + mine[id][2] + mine[id][3];
    return {
      cards: ids.length,
      five: ids.filter((id) => fiveIds.has(id)).length,
      foils,
      pulls: (v.pulls && v.pulls[String(season)]) || 0,
      completed: v.completed && v.completed[String(season)],
    };
  }

  function bestFoil(counts) {
    for (let i = FOILS.length - 1; i >= 0; i--) if (counts[i + 1] > 0) return FOILS[i];
    return "none";
  }

  // ---- Shared pieces ----

  function sectionTitle(text, sub) {
    const h = el("h2", null, text);
    if (sub) h.appendChild(el("span", "muted", ` ${sub}`));
    return h;
  }

  function progress(label, have, total, cls) {
    const box = el("div", `progress ${cls || ""}`);
    const top = el("div", "progress-label");
    top.append(el("span", null, label), el("span", null, `${have}/${total}`));
    const bar = el("div", "bar");
    const fill = el("div", "fill");
    fill.style.width = `${total ? (100 * have) / total : 0}%`;
    bar.appendChild(fill);
    box.append(top, bar);
    return box;
  }

  function byGame(list) {
    const groups = new Map();
    for (const c of list) {
      if (!groups.has(c.game)) groups.set(c.game, []);
      groups.get(c.game).push(c);
    }
    for (const g of groups.values()) g.sort((a, b) => b.stars - a.stars || a.name.localeCompare(b.name));
    return [...groups.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }

  function cardTile(card, opts) {
    const tile = el("div", `tile${opts.unowned ? " unowned" : ""}`);
    tile.appendChild(CardRender.renderCard(card, { width: cardWidth(), foil: opts.foil || "none" }));
    if (opts.badges) tile.appendChild(opts.badges);
    if (opts.caption) tile.appendChild(el("div", "tile-caption", opts.caption));
    return tile;
  }

  // ---- Views ----

  function leaderboard() {
    const rows = data.viewers.map((v) => ({ v, s: stats(v) })).filter((r) => r.s.pulls > 0);
    const frag = document.createDocumentFragment();
    frag.appendChild(sectionTitle(`Season ${season} leaderboard`));
    if (!rows.length) {
      frag.appendChild(el("p", "empty", "No pulls yet this season. Be the first to feed Calcifer!"));
      return frag;
    }

    const fame = rows.filter((r) => r.s.completed).sort((a, b) => a.s.completed.localeCompare(b.s.completed));
    if (fame.length) {
      const box = el("section", "fame");
      box.appendChild(el("h3", null, `🏆 Hall of fame: every Season ${season} 5★`));
      const list = el("ol");
      for (const r of fame) {
        const li = el("li");
        const a = el("a", null, r.v.name);
        a.href = binderUrl(r.v.login);
        li.append(a, el("span", "muted", ` ${r.s.completed}`));
        list.appendChild(li);
      }
      box.appendChild(list);
      frag.appendChild(box);
    }

    const boards = el("div", "boards");
    const table = (title, key, unit) => {
      const top = [...rows].filter((r) => r.s[key] > 0)
        .sort((a, b) => b.s[key] - a.s[key] || b.s.cards - a.s.cards || a.v.name.localeCompare(b.v.name))
        .slice(0, 20);
      const box = el("section", "board");
      box.appendChild(el("h3", null, title));
      if (!top.length) {
        box.appendChild(el("p", "empty", "Nobody yet."));
        return box;
      }
      const t = el("table");
      top.forEach((r, i) => {
        const tr = el("tr");
        const a = el("a", null, r.v.name);
        a.href = binderUrl(r.v.login);
        const name = el("td");
        name.appendChild(a);
        tr.append(el("td", "rank", String(i + 1)), name, el("td", "num", `${r.s[key]} ${unit}`));
        t.appendChild(tr);
      });
      box.appendChild(t);
      return box;
    };
    boards.append(
      table("Most 5★", "five", `/ ${fiveIds.size}`),
      table("Most cards", "cards", `/ ${seasonCards.length}`),
      table("Most foils", "foils", ""),
    );
    frag.appendChild(boards);
    return frag;
  }

  function allCards() {
    const owners = new Map();
    for (const v of data.viewers) {
      for (const id of Object.keys(owned(v))) owners.set(id, (owners.get(id) || 0) + 1);
    }
    const frag = document.createDocumentFragment();
    frag.appendChild(sectionTitle(`Season ${season} cards`, `(${seasonCards.length}, ${fiveIds.size} of them 5★)`));
    for (const [game, list] of byGame(seasonCards)) {
      frag.appendChild(el("h3", "game", game));
      const grid = el("div", "grid");
      for (const c of list) {
        const n = owners.get(c.id) || 0;
        grid.appendChild(cardTile(c, { caption: n ? `Owned by ${plural(n, "viewer")}` : "Nobody has this yet" }));
      }
      frag.appendChild(grid);
    }
    return frag;
  }

  function binderGrid(list, mine) {
    const frag = document.createDocumentFragment();
    for (const [game, group] of byGame(list)) {
      const have = group.filter((c) => mine[c.id]).length;
      frag.appendChild(el("h3", "game", `${game} `)).appendChild(el("span", "muted", `${have}/${group.length}`));
      const grid = el("div", "grid");
      for (const c of group) {
        const counts = mine[c.id];
        if (!counts) {
          grid.appendChild(cardTile(c, { unowned: true }));
          continue;
        }
        const badges = el("div", "badges");
        if (counts[0] > 1) badges.appendChild(el("span", "badge count", `×${counts[0]}`));
        FOILS.forEach((f, i) => {
          if (counts[i + 1]) badges.appendChild(el("span", `badge foil-${f}`, `${FOIL_LABEL[f]}${counts[i + 1] > 1 ? ` ×${counts[i + 1]}` : ""}`));
        });
        grid.appendChild(cardTile(c, { foil: bestFoil(counts), badges }));
      }
      frag.appendChild(grid);
    }
    return frag;
  }

  function binder(login) {
    const key = login.trim().replace(/^@/, "").toLowerCase();
    const v = data.viewers.find((x) => x.login.toLowerCase() === key);
    const frag = document.createDocumentFragment();
    if (!v) {
      frag.appendChild(sectionTitle("Binder not found"));
      frag.appendChild(el("p", "empty", `Nobody called "${login}" has pulled a card yet. Names are Twitch usernames, like in chat.`));
      return frag;
    }
    document.title = `${v.name}'s binder · Gachibli`;
    const s = stats(v);
    const head = el("section", "binder-head");
    head.appendChild(el("h2", null, `${v.name}'s binder`));
    if (s.completed) head.appendChild(el("p", "complete", `🎉 Collected every Season ${season} 5★ on ${s.completed}!`));
    head.append(
      progress("5★ collected", s.five, fiveIds.size, "gold"),
      progress("Cards collected", s.cards, seasonCards.length),
      el("p", "muted", `${plural(s.pulls, "pull")} and ${plural(s.foils, "foil")} this season.`),
    );
    frag.appendChild(head);
    frag.appendChild(sectionTitle(`Season ${season}`));
    frag.appendChild(binderGrid(seasonCards, owned(v)));

    // Past seasons stay visible but don't count toward the current prize (PLAN.md section 3.5).
    const past = Object.keys(v.cards || {}).map(Number).filter((n) => n !== season).sort((a, b) => b - a);
    for (const n of past) {
      const list = cards.filter((c) => (c.season || 1) === n);
      if (!list.length) continue;
      frag.appendChild(sectionTitle(`Season ${n}`, "(past season)"));
      frag.appendChild(binderGrid(list, owned(v, n)));
    }
    return frag;
  }

  function howTo() {
    const info = data.info || {};
    const frag = document.createDocumentFragment();
    frag.appendChild(sectionTitle("How to play"));
    const box = el("section", "how");
    const p1 = el("p", null, "Feed Calcifer on stream to pull a random card: redeem the ");
    p1.append(el("strong", null, info.paid_title || "power-up"), " power-up with Bits, or the ",
      el("strong", null, info.free_title || "reward"), " reward with channel points. Every pull is saved to your binder here.");
    const p2 = el("p", null, `Collect every Season ${season} 5★ to win a prize, announced on stream and in Discord. Foils are bragging rights and don't count toward it.`);
    box.append(p1, p2);
    if (info.star_rates) {
      const r = info.star_rates, f = info.foil_rates;
      const odds = el("ul");
      odds.appendChild(el("li", null, `Odds per pull: 3★ ${r["3"]}%, 4★ ${r["4"]}%, 5★ ${r["5"]}%.`));
      if (info.hard_pity) odds.appendChild(el("li", null, `Pity: after ${info.hard_pity - 1} pulls in a row without a 5★, the next one is always a 5★.`));
      odds.appendChild(el("li", null, `Foils: Holo ${f.holo}%, Etched ${f.etched}%, Prismatic ${f.prismatic}%.`));
      box.appendChild(odds);
    }
    box.appendChild(el("p", null, "In chat: !gacha, !cards, !missing, !rates, !pity."));
    frag.appendChild(box);
    return frag;
  }

  // ---- Routing ----

  function render() {
    const user = params.get("user");
    const view = user ? "binder" : (location.hash.slice(1) || "leaderboard");
    document.title = "Gachibli";
    for (const a of document.querySelectorAll("nav a")) a.classList.toggle("active", a.dataset.view === view);
    let content;
    if (user) content = binder(user);
    else if (view === "cards") content = allCards();
    else if (view === "how") content = howTo();
    else content = leaderboard();
    main.replaceChildren(content);
  }

  function setupFind() {
    const list = document.getElementById("viewer-names");
    for (const v of [...data.viewers].sort((a, b) => a.name.localeCompare(b.name))) {
      const o = el("option");
      o.value = v.login;
      o.label = v.name;
      list.appendChild(o);
    }
    document.getElementById("find").addEventListener("submit", (e) => {
      e.preventDefault();
      const name = document.getElementById("find-name").value.trim();
      if (name) location.href = binderUrl(name.replace(/^@/, ""));
    });
  }

  async function load() {
    try {
      const [c, d] = await Promise.all([
        fetch("data/cards.json", { cache: "no-cache" }).then((r) => r.json()),
        fetch("data/collections.json", { cache: "no-cache" }).then((r) => r.json()),
      ]);
      cards = c.cards;
      data = d;
    } catch (e) {
      main.replaceChildren(el("p", "empty", "Couldn't load the collection data. Try refreshing in a minute."));
      console.error(e);
      return;
    }
    season = data.season;
    seasonCards = cards.filter((c) => (c.season || 1) === season);
    fiveIds = new Set(seasonCards.filter((c) => c.stars === 5).map((c) => c.id));
    document.getElementById("subtitle").textContent = `Season ${season} · Feed Calcifer, collect the cards`;
    if (data.updated) {
      document.getElementById("updated").textContent =
        `Updated ${new Date(data.updated).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}. New pulls show up within a few minutes.`;
    }
    setupFind();
    render();
    window.addEventListener("hashchange", render);
  }

  load();
})();
