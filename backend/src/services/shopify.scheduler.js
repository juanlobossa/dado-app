// ============================================================================
// Scheduler para pull periódico desde Shopify.
// Se reinicia cada vez que se cambia la configuración (autoSync.pullEveryMinutes).
// ============================================================================
const shopify = require('./shopify.service');

let timer = null;
let currentInterval = 0;

async function tick() {
  try {
    const cfg = await shopify.getConfig();
    if (!cfg.enabled) return;
    console.log('[shopify-scheduler] Ejecutando pull automático...');
    const r = await shopify.pullProducts();
    console.log(`[shopify-scheduler] pull OK · imported=${r.imported} updated=${r.updated} errors=${r.errors.length}`);
  } catch (e) {
    console.warn('[shopify-scheduler] pull falló:', e.message);
  }
}

/**
 * Reconfigura el intervalo. minutes=0 deshabilita.
 * Se invoca al arrancar el server y cada vez que se actualizan settings.
 */
async function reschedule() {
  const auto = await shopify.getAutoSync();
  const minutes = auto.pullEveryMinutes || 0;
  if (minutes === currentInterval) return; // ya configurado igual

  if (timer) { clearInterval(timer); timer = null; }
  currentInterval = minutes;
  if (minutes > 0) {
    const ms = minutes * 60 * 1000;
    timer = setInterval(tick, ms);
    console.log(`[shopify-scheduler] Pull automático cada ${minutes} min activado.`);
  } else {
    console.log('[shopify-scheduler] Pull automático desactivado.');
  }
}

function stop() {
  if (timer) { clearInterval(timer); timer = null; }
  currentInterval = 0;
}

module.exports = { reschedule, stop, tick };
