// ============================================================================
// Generación de boleta de venta en PDF (jsPDF + autoTable)
// ============================================================================
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatMoney as fmt, paymentMethodLabel } from './format';

export function generateInvoicePdf(sale, extras = {}) {
  const doc = new jsPDF();

  // Header
  doc.setFontSize(18);
  doc.setFont('helvetica', 'bold');
  doc.text('La Posada del Dado', 14, 18);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text('Tienda y mesas de juego', 14, 24);
  doc.text('contacto@laposadadeldado.cl  |  +56 9 1234 5678', 14, 29);

  // Boleta info
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text('BOLETA DE VENTA', 200, 18, { align: 'right' });
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(`Nº: ${sale.code}`, 200, 24, { align: 'right' });
  doc.text(`Fecha: ${new Date(sale.createdAt).toLocaleString('es-CL')}`, 200, 29, { align: 'right' });

  // Cliente
  let y = 42;
  doc.setDrawColor(220);
  doc.line(14, y - 3, 200, y - 3);
  doc.setFont('helvetica', 'bold'); doc.text('Cliente:', 14, y);
  doc.setFont('helvetica', 'normal');
  doc.text(sale.customerName || 'Cliente general', 35, y);
  if (sale.customerPhone) doc.text(`Tel: ${sale.customerPhone}`, 120, y);
  y += 5;
  doc.text(`Atendido por: ${sale.user?.name || '-'}`, 14, y);
  doc.text(`Pago: ${paymentMethodLabel(sale.paymentMethod)}`, 120, y);

  // Tabla
  autoTable(doc, {
    startY: y + 6,
    head: [['#', 'Producto', 'Cant.', 'P. Unit.', 'Subtotal']],
    body: sale.items.map((it, i) => [i + 1, it.name, it.qty, fmt(it.price), fmt(it.subtotal)]),
    headStyles: { fillColor: [124, 58, 237] },
    styles: { fontSize: 10 },
    columnStyles: { 0: { cellWidth: 12 }, 2: { halign: 'center' }, 3: { halign: 'right' }, 4: { halign: 'right' } },
  });

  const finalY = doc.lastAutoTable.finalY + 8;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text(`TOTAL: ${fmt(sale.total)}`, 200, finalY, { align: 'right' });

  // Detalles de pago en efectivo (recibido / vuelto)
  let cursorY = finalY;
  if (sale.paymentMethod === 'CASH' && extras.cashReceived) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    cursorY += 6;
    doc.text(`Recibido: ${fmt(extras.cashReceived)}`, 200, cursorY, { align: 'right' });
    cursorY += 5;
    doc.text(`Vuelto:   ${fmt(extras.cashReceived - sale.total)}`, 200, cursorY, { align: 'right' });
  }

  doc.setFontSize(9);
  doc.setFont('helvetica', 'italic');
  doc.text('Gracias por su compra', 105, cursorY + 20, { align: 'center' });

  doc.save(`boleta-${sale.code}.pdf`);
}

