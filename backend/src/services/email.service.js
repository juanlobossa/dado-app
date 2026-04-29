// ============================================================================
// Servicio de Email - SMTP via nodemailer con Adapter para fallback en consola
// ============================================================================
const nodemailer = require('nodemailer');

class ConsoleEmailAdapter {
  async send({ to, subject, html, text }) {
    console.log('\n📧 [EMAIL SIMULADO]');
    console.log('   Para:    ', to);
    console.log('   Asunto:  ', subject);
    console.log('   Texto:   ', text || '(html only)');
    console.log('   --- Fin ---\n');
    return { ok: true, simulated: true, to };
  }
}

class SmtpEmailAdapter {
  constructor({ host, port, user, pass, from }) {
    this.from = from;
    this.transporter = nodemailer.createTransport({
      host,
      port: Number(port) || 587,
      secure: Number(port) === 465,
      auth: user && pass ? { user, pass } : undefined,
    });
  }
  async send({ to, subject, html, text }) {
    const info = await this.transporter.sendMail({ from: this.from, to, subject, html, text });
    return { ok: true, messageId: info.messageId, to };
  }
}

function buildAdapter() {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM } = process.env;
  if (SMTP_HOST) {
    return new SmtpEmailAdapter({
      host: SMTP_HOST,
      port: SMTP_PORT,
      user: SMTP_USER,
      pass: SMTP_PASS,
      from: SMTP_FROM || 'no-reply@laposadadeldado.cl',
    });
  }
  return new ConsoleEmailAdapter();
}

const adapter = buildAdapter();

async function send({ to, subject, html, text }) {
  if (!to || !subject) throw Object.assign(new Error('to y subject son requeridos'), { status: 400 });
  return adapter.send({ to, subject, html, text });
}

// --- Plantillas ------------------------------------------------------------
function reservationCreatedHtml(r) {
  return `
    <div style="font-family: Arial, sans-serif; max-width: 600px;">
      <h2 style="color:#6b3f1f;">¡Hola ${r.customerName}!</h2>
      <p>Recibimos tu solicitud de reserva en <strong>La Posada del Dado</strong>.</p>
      <table cellpadding="6" style="background:#f8fafc; border-radius:8px; width:100%;">
        <tr><td><b>Código:</b></td><td>${r.code}</td></tr>
        <tr><td><b>Fecha:</b></td><td>${new Date(r.date).toLocaleString('es-CL')}</td></tr>
        <tr><td><b>Personas:</b></td><td>${r.partySize}</td></tr>
        <tr><td><b>Duración:</b></td><td>${r.durationMin} minutos</td></tr>
        <tr><td><b>Estado:</b></td><td>${r.status}</td></tr>
        ${r.notes ? `<tr><td><b>Notas:</b></td><td>${r.notes}</td></tr>` : ''}
      </table>
      <p>Te confirmaremos por este medio. ¡Nos vemos pronto!</p>
      <p style="color:#94a3b8; font-size:12px;">La Posada del Dado · Chile</p>
    </div>`;
}

function reservationStatusHtml(r) {
  const labelMap = { CONFIRMED: '✅ Confirmada', REJECTED: '❌ Rechazada', CANCELLED: 'Cancelada', COMPLETED: 'Completada' };
  return `
    <div style="font-family: Arial, sans-serif; max-width:600px;">
      <h2>${labelMap[r.status] || r.status}: Reserva ${r.code}</h2>
      <p>Hola ${r.customerName}, tu reserva del <b>${new Date(r.date).toLocaleString('es-CL')}</b> ha cambiado de estado a <b>${r.status}</b>.</p>
      ${r.notes ? `<p><b>Notas del local:</b> ${r.notes}</p>` : ''}
      <p style="color:#94a3b8; font-size:12px;">La Posada del Dado</p>
    </div>`;
}

function reservationAdminHtml(r) {
  return `
    <div style="font-family: Arial, sans-serif; max-width:600px;">
      <h2 style="color:#6b3f1f;">Nueva solicitud de reserva</h2>
      <p>Un cliente ha solicitado una reserva. Revísala en el panel.</p>
      <ul>
        <li><b>Código:</b> ${r.code}</li>
        <li><b>Cliente:</b> ${r.customerName} (${r.customerEmail})${r.customerPhone ? ' · ' + r.customerPhone : ''}</li>
        <li><b>Fecha:</b> ${new Date(r.date).toLocaleString('es-CL')}</li>
        <li><b>Personas:</b> ${r.partySize}</li>
        <li><b>Duración:</b> ${r.durationMin} min</li>
        ${r.notes ? `<li><b>Notas:</b> ${r.notes}</li>` : ''}
      </ul>
    </div>`;
}

module.exports = {
  send,
  templates: { reservationCreatedHtml, reservationStatusHtml, reservationAdminHtml },
};
