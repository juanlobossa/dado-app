// ============================================================================
// Servicio Shopify - Sincronización bidireccional
// ============================================================================
const prisma = require('../config/db');

const CFG_KEY = 'shopify';
const LOC_KEY = 'shopify:locationId';
const SYNC_KEY = 'shopify:autosync';

// ---- Configuración persistente -------------------------------------------

async function getConfig() {
  const s = await prisma.setting.findUnique({ where: { key: CFG_KEY } });
  const fromDb = s ? JSON.parse(s.value) : {};
  return {
    shop: fromDb.shop || process.env.SHOPIFY_SHOP || '',
    accessToken: fromDb.accessToken || process.env.SHOPIFY_ACCESS_TOKEN || '',
    apiVersion: fromDb.apiVersion || process.env.SHOPIFY_API_VERSION || '2024-10',
    enabled: !!(fromDb.shop || process.env.SHOPIFY_SHOP) && !!(fromDb.accessToken || process.env.SHOPIFY_ACCESS_TOKEN),
  };
}

async function setConfig(cfg) {
  const current = await getConfig();
  const data = {
    shop: cfg.shop ?? current.shop,
    accessToken: cfg.accessToken || current.accessToken,
    apiVersion: cfg.apiVersion || current.apiVersion || '2024-10',
  };
  await prisma.setting.upsert({
    where: { key: CFG_KEY },
    update: { value: JSON.stringify(data) },
    create: { key: CFG_KEY, value: JSON.stringify(data) },
  });
  if (cfg.shop && cfg.shop !== current.shop) {
    await prisma.setting.deleteMany({ where: { key: LOC_KEY } });
  }
  return getConfig();
}

async function getAutoSync() {
  const s = await prisma.setting.findUnique({ where: { key: SYNC_KEY } });
  if (!s) return { stockOnSale: true, pullEveryMinutes: 0 };
  return JSON.parse(s.value);
}

async function setAutoSync(payload) {
  const data = {
    stockOnSale: !!payload.stockOnSale,
    pullEveryMinutes: Math.max(0, Number(payload.pullEveryMinutes) || 0),
  };
  await prisma.setting.upsert({
    where: { key: SYNC_KEY },
    update: { value: JSON.stringify(data) },
    create: { key: SYNC_KEY, value: JSON.stringify(data) },
  });
  return data;
}

// ---- Helper HTTP ---------------------------------------------------------

async function shopifyFetch(path, { method = 'GET', body } = {}) {
  const cfg = await getConfig();
  if (!cfg.enabled) {
    throw Object.assign(new Error('Shopify no está configurado'), { status: 400 });
  }
  const url = `https://${cfg.shop}/admin/api/${cfg.apiVersion}${path}`;
  const res = await fetch(url, {
    method,
    headers: {
      'X-Shopify-Access-Token': cfg.accessToken,
      'Content-Type': 'application/json',
      'Accept': 'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data; try { data = text ? JSON.parse(text) : {}; } catch { data = { raw: text }; }
  if (!res.ok) {
    const msg = data?.errors ? JSON.stringify(data.errors) : `Shopify ${res.status}`;
    throw Object.assign(new Error(msg), { status: res.status, body: data });
  }
  return data;
}

// ---- Locations ------------------------------------------------------------

async function getDefaultLocationId() {
  const cached = await prisma.setting.findUnique({ where: { key: LOC_KEY } });
  if (cached) return cached.value;
  const data = await shopifyFetch('/locations.json');
  const loc = data.locations?.[0];
  if (!loc) throw new Error('Tu tienda Shopify no tiene locations configuradas');
  const id = String(loc.id);
  await prisma.setting.upsert({
    where: { key: LOC_KEY },
    update: { value: id },
    create: { key: LOC_KEY, value: id },
  });
  return id;
}

// ---- Operaciones públicas ------------------------------------------------

async function testConnection() {
  const data = await shopifyFetch('/shop.json');
  return { ok: true, name: data.shop?.name, domain: data.shop?.domain, email: data.shop?.email };
}

async function listProducts({ limit = 50 } = {}) {
  const data = await shopifyFetch(`/products.json?limit=${limit}`);
  return data.products || [];
}

/** Trae productos de Shopify y los guarda con mapeo. */
async function pullProducts() {
  const products = await listProducts({ limit: 250 });
  const result = { imported: 0, updated: 0, errors: [] };

  for (const sp of products) {
    try {
      const variant = sp.variants?.[0] || {};
      const shopifyProductId = String(sp.id);
      const payload = {
        name: sp.title,
        description: sp.body_html?.replace(/<[^>]+>/g, '').slice(0, 500) || null,
        price: Number(variant.price || 0),
        stock: Number(variant.inventory_quantity ?? 0),
        shopifyProductId,
        shopifyVariantId: variant.id ? String(variant.id) : null,
        shopifyInventoryItemId: variant.inventory_item_id ? String(variant.inventory_item_id) : null,
      };

      const existing = await prisma.product.findFirst({
        where: { OR: [{ shopifyProductId }, { name: sp.title }] },
      });
      if (existing) {
        await prisma.product.update({ where: { id: existing.id }, data: payload });
        result.updated++;
      } else {
        await prisma.product.create({ data: payload });
        result.imported++;
      }
    } catch (e) {
      result.errors.push({ shopifyId: sp.id, error: e.message });
    }
  }
  return result;
}

/** Crea (POST) o actualiza (PUT) un producto local en Shopify. */
async function pushProduct(productId) {
  const product = await prisma.product.findUnique({ where: { id: productId } });
  if (!product) throw Object.assign(new Error('Producto no encontrado'), { status: 404 });

  const variantPayload = {
    price: product.price.toString(),
    sku: `BG-${product.id}`,
    inventory_management: 'shopify',
  };
  if (product.shopifyVariantId) variantPayload.id = Number(product.shopifyVariantId);

  const productPayload = {
    title: product.name,
    body_html: product.description || '',
    status: product.active ? 'active' : 'draft',
    variants: [variantPayload],
  };

  let response;
  if (product.shopifyProductId) {
    response = await shopifyFetch(`/products/${product.shopifyProductId}.json`, {
      method: 'PUT',
      body: { product: { id: Number(product.shopifyProductId), ...productPayload } },
    });
  } else {
    response = await shopifyFetch('/products.json', {
      method: 'POST',
      body: { product: productPayload },
    });
  }

  const sp = response.product;
  const variant = sp.variants?.[0];
  const updated = await prisma.product.update({
    where: { id: product.id },
    data: {
      shopifyProductId: String(sp.id),
      shopifyVariantId: variant ? String(variant.id) : null,
      shopifyInventoryItemId: variant?.inventory_item_id ? String(variant.inventory_item_id) : null,
    },
  });

  if (updated.shopifyInventoryItemId) {
    await syncStockToShopify(updated.id).catch((e) => console.warn('[shopify] stock sync falló:', e.message));
  }
  return updated;
}

async function pushAllProducts() {
  const all = await prisma.product.findMany({ where: { active: true } });
  const results = { pushed: 0, errors: [] };
  for (const p of all) {
    try { await pushProduct(p.id); results.pushed++; }
    catch (e) { results.errors.push({ id: p.id, name: p.name, error: e.message }); }
  }
  return results;
}

/** Ajusta el inventory_level a Shopify igualándolo al stock local. */
async function syncStockToShopify(productId) {
  const product = await prisma.product.findUnique({ where: { id: productId } });
  if (!product) return { ok: false, reason: 'not-found' };
  if (!product.shopifyInventoryItemId) return { ok: false, reason: 'sin-mapeo-shopify' };

  const locationId = await getDefaultLocationId();
  await shopifyFetch('/inventory_levels/set.json', {
    method: 'POST',
    body: {
      location_id: Number(locationId),
      inventory_item_id: Number(product.shopifyInventoryItemId),
      available: product.stock,
    },
  });
  return { ok: true, productId, stock: product.stock };
}

/** Sincroniza varios productos tras una venta. No lanza errores. */
async function syncStockBatch(productIds) {
  const cfg = await getConfig();
  if (!cfg.enabled) return { ok: false, reason: 'shopify-disabled' };
  const auto = await getAutoSync();
  if (!auto.stockOnSale) return { ok: false, reason: 'autosync-disabled' };

  const results = [];
  for (const id of productIds) {
    try {
      const r = await syncStockToShopify(id);
      results.push({ id, ...r });
    } catch (e) {
      results.push({ id, ok: false, error: e.message });
    }
  }
  return { ok: true, results };
}

module.exports = {
  getConfig, setConfig,
  getAutoSync, setAutoSync,
  testConnection,
  listProducts, pullProducts,
  pushProduct, pushAllProducts,
  syncStockToShopify, syncStockBatch,
  getDefaultLocationId,
};
