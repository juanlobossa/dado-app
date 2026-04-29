// ============================================================================
// Helpers de formato - Localización Chile (CLP)
// ============================================================================

/** Formatea un número como peso chileno: $45.990 (sin decimales). */
export function formatMoney(n) {
  return new Intl.NumberFormat('es-CL', {
    style: 'currency',
    currency: 'CLP',
    maximumFractionDigits: 0,
  }).format(n || 0);
}

/** Métodos de pago habituales en Chile. */
export const PAYMENT_METHODS = [
  { value: 'CASH',     label: 'Efectivo' },
  { value: 'DEBIT',    label: 'Tarjeta de Débito' },
  { value: 'CREDIT',   label: 'Tarjeta de Crédito' },
  { value: 'TRANSFER', label: 'Transferencia' },
  { value: 'WEBPAY',   label: 'Webpay' },
];

const PAYMENT_LABEL_MAP = Object.fromEntries(PAYMENT_METHODS.map((m) => [m.value, m.label]));

export function paymentMethodLabel(code) {
  return PAYMENT_LABEL_MAP[code] || code;
}
