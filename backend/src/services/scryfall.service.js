// =============================================================================
// Cliente de Scryfall API (https://scryfall.com/docs/api)
// - Respeta las pautas: User-Agent + Accept, throttle ~100ms entre peticiones.
// =============================================================================
// Usa fetch nativo (Node 18+). Sin dependencias externas.
const SCRYFALL_BASE = 'https://api.scryfall.com';
const HEADERS = {
  'User-Agent': 'PosadaDelDado/1.0 (board game store)',
  Accept: 'application/json',
};

// ---------- Throttle simple (cola FIFO con 100 ms entre peticiones) ----------
let queue = Promise.resolve();
function throttled(fn) {
  const next = queue.then(() => fn()).finally(() => new Promise((r) => setTimeout(r, 100)));
  queue = next.catch(() => {});
  return next;
}

async function getJSON(path, params) {
  const url = new URL(SCRYFALL_BASE + path);
  if (params) for (const [k, v] of Object.entries(params)) {
    if (v != null && v !== '') url.searchParams.append(k, v);
  }
  const res = await fetch(url, { headers: HEADERS });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    const err = new Error(`Scryfall ${res.status}: ${body.slice(0, 200)}`);
    err.status = res.status;
    throw err;
  }
  return res.json();
}

// ---------- Helpers ----------
function mapCard(c) {
  if (!c) return null;
  const img = c.image_uris || (c.card_faces?.[0]?.image_uris) || {};
  return {
    scryfallId: c.id,
    oracleId: c.oracle_id,
    name: c.name,
    setCode: c.set,
    setName: c.set_name,
    collectorNumber: c.collector_number,
    rarity: c.rarity,
    manaCost: c.mana_cost || c.card_faces?.[0]?.mana_cost || null,
    typeLine: c.type_line,
    oracleText: c.oracle_text || c.card_faces?.map((f) => f.oracle_text).filter(Boolean).join('\n//\n') || null,
    imageUrl: img.normal || img.large || null,
    imageUrlSmall: img.small || img.normal || null,
    lang: c.lang || 'en',
    priceUsd: c.prices?.usd ? parseFloat(c.prices.usd) : null,
    priceUsdFoil: c.prices?.usd_foil ? parseFloat(c.prices.usd_foil) : null,
    nonfoilAvailable: c.nonfoil !== false,
    foilAvailable: c.foil === true,
  };
}

// ---------- API pública ----------
async function search(query, { page = 1, unique = 'cards' } = {}) {
  if (!query || !query.trim()) return { data: [], totalCards: 0, hasMore: false };
  try {
    const data = await throttled(() => getJSON('/cards/search', { q: query, page, unique }));
    return {
      data: (data.data || []).map(mapCard),
      totalCards: data.total_cards || 0,
      hasMore: !!data.has_more,
    };
  } catch (e) {
    if (e.status === 404) return { data: [], totalCards: 0, hasMore: false };
    throw e;
  }
}

async function getById(scryfallId) {
  return mapCard(await throttled(() => getJSON(`/cards/${scryfallId}`)));
}

async function namedFuzzy(name, set) {
  return mapCard(await throttled(() => getJSON('/cards/named', { fuzzy: name, set: set || undefined })));
}

async function getByCollector(setCode, collectorNumber, lang) {
  const path = lang
    ? `/cards/${setCode.toLowerCase()}/${collectorNumber}/${lang}`
    : `/cards/${setCode.toLowerCase()}/${collectorNumber}`;
  return mapCard(await throttled(() => getJSON(path)));
}

async function autocomplete(q) {
  if (!q || q.length < 2) return [];
  const data = await throttled(() => getJSON('/cards/autocomplete', { q }));
  return data.data || [];
}

module.exports = { search, getById, namedFuzzy, getByCollector, autocomplete };
