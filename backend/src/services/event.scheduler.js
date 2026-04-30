const svc = require('./event.service');

// Corre cada minuto; dispara a las 14:00 chilena (UTC-4)
let lastHour = -1;
let timer = null;

function chileHour(d) {
  return new Date(d.toLocaleString('en-US', { timeZone: 'America/Santiago' })).getHours();
}

async function tick() {
  const now = new Date();
  const hour = chileHour(now);
  // Disparar exactamente cuando el reloj pasa a 14:00
  if (lastHour !== -1 && lastHour < 14 && hour === 14) {
    try {
      const events = await svc.upcomingOn(now);
      console.log(`[event-scheduler] 14:00 Chile — ${events.length} eventos hoy`);
      // Aquí puedes integrar webhook / WhatsApp / email
      for (const e of events) {
        console.log(`  - ${e.title} ${e.startAt.toISOString()}`);
      }
      if (events.length) {
        await require('../config/db').event.updateMany({
          where: { id: { in: events.map((x) => x.id) } },
          data: { notifiedAt: now },
        });
      }
    } catch (err) {
      console.warn('[event-scheduler] error:', err.message);
    }
  }
  lastHour = hour;
}

function start() {
  if (timer) return;
  lastHour = chileHour(new Date());
  timer = setInterval(tick, 60_000);
  tick();
  console.log('[event-scheduler] iniciado (intervalo 60s, trigger 14:00 CL)');
}

module.exports = { start };
