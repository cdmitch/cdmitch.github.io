// Renders a card element from a card record (see cards.json).
// Shared by the preview page now, and the overlay and website later.
(function () {
  const GAME_CLASS = {
    "Final Fantasy XIV": "ffxiv",
    "Expedition 33": "e33",
    "Resident Evil": "re",
    "NieR": "nier",
    "Final Fantasy VII": "ff7",
    "Infinity Nikki": "nikki",
    "Studio Ghibli": "ghibli",
  };
  const FOIL_LABEL = { holo: "Holo", etched: "Etched", prismatic: "Prismatic" };

  // Reference display size used for the sharpness rating (about 1080p stream size).
  const REF_W = 500, REF_H = 700;

  // Crop with defaults filled in. Transparent cut-outs default to "contain"
  // (whole figure on the card background); other images default to "cover".
  function resolveCrop(card, crop) {
    const info = card.art_info || {};
    const c = crop || card.art_crop || {};
    return {
      fit: c.fit || (info.transparent ? "contain" : "cover"),
      x: c.x ?? 50,
      y: c.y ?? 50,
      zoom: c.zoom ?? 1,
    };
  }

  // How much the art is stretched past its real pixels at the reference size.
  function enlargement(card, crop) {
    const info = card.art_info;
    if (!info) return null;
    const c = resolveCrop(card, crop);
    const sx = REF_W / info.width, sy = REF_H / info.height;
    const base = c.fit === "cover" ? Math.max(sx, sy) : Math.min(sx, sy);
    return base * c.zoom;
  }

  function rating(scale) {
    if (scale == null) return "unknown";
    if (scale <= 1.0) return "sharp";
    if (scale <= 1.5) return "ok";
    if (scale <= 2.0) return "soft";
    return "blurry";
  }

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  // opts: { width (px), foil: "none"|"holo"|"etched"|"prismatic", crop, artBase }
  function renderCard(card, opts = {}) {
    const width = opts.width || 250;
    const foil = opts.foil && opts.foil !== "none" ? opts.foil : null;
    const crop = resolveCrop(card, opts.crop);
    const artBase = opts.artBase || "";
    const info = card.art_info || {};

    const root = el("div", "card");
    root.classList.add(card.stars ? `tier-${card.stars}` : "tier-none");
    root.classList.add(`game-${GAME_CLASS[card.game] || "other"}`);
    if (foil) root.classList.add(`foil-${foil}`);
    root.style.setProperty("--w", `${width}px`);
    root.dataset.id = card.id;

    const inner = el("div", "card-inner");
    root.appendChild(inner);

    if (card.art) {
      const src = artBase + card.art;
      if (crop.fit === "contain" && !info.transparent) {
        const bd = el("img", "card-backdrop");
        bd.src = src;
        bd.alt = "";
        bd.draggable = false;
        inner.appendChild(bd);
      }
      const art = el("img", "card-art");
      art.src = src;
      art.alt = card.name;
      art.draggable = false;
      art.style.objectFit = crop.fit;
      art.style.objectPosition = `${crop.x}% ${crop.y}%`;
      art.style.transformOrigin = `${crop.x}% ${crop.y}%`;
      art.style.transform = crop.zoom !== 1 ? `scale(${crop.zoom})` : "";
      inner.appendChild(art);
    }

    inner.appendChild(el("div", "card-foil"));
    if (foil) inner.appendChild(el("div", "card-foil-tag", FOIL_LABEL[foil]));

    const banner = el("div", "card-banner");
    const shown = card.display_stars ?? card.stars;
    banner.appendChild(el("div", "card-stars", shown ? "★".repeat(shown) : "unrated"));
    banner.appendChild(el("div", "card-name", card.name));
    banner.appendChild(el("div", "card-game", card.game));
    inner.appendChild(banner);

    return root;
  }

  window.CardRender = { renderCard, resolveCrop, enlargement, rating, REF_W, REF_H };
})();
