// ============================================================================
// Servicio de WhatsApp - SIMULACIÓN
// Diseño preparado para reemplazar el adapter por una integración real
// (Twilio, WhatsApp Cloud API, etc.) sin cambiar los controllers.
// ============================================================================
const { logActivity } = require('./activity.service');

class ConsoleWhatsAppAdapter {
  async send({ to, message }) {
    console.log('\n📱 [WhatsApp SIMULADO]');
    console.log('   Para:    ', to);
    console.log('   Mensaje: ', message);
    console.log('   --- Fin del mensaje ---\n');
    return { ok: true, provider: 'console', to, sentAt: new Date().toISOString() };
  }
}

// Cambiar por TwilioAdapter / MetaCloudAdapter cuando exista API key
const adapter = new ConsoleWhatsAppAdapter();

async function send({ to, message, userId, context }) {
  if (!to || !message) {
    const err = new Error('Teléfono y mensaje son requeridos');
    err.status = 400;
    throw err;
  }
  const result = await adapter.send({ to, message });
  await logActivity({ userId, action: 'WHATSAPP_SEND', entity: 'WhatsApp', meta: { to, context } });
  return result;
}

module.exports = { send };
