import { jsPDF } from 'jspdf';

export function downloadInvoicePdf(invoice) {
  const doc = new jsPDF();
  const invoiceNumber = invoice.invoiceNumber || invoice.invoice_number || `INV-${invoice.id}`;
  const ownerName = invoice.ownerName || invoice.owner_name || 'AutoSphere Customer';
  const ownerEmail = invoice.ownerEmail || '';
  const vehicleLabel = invoice.vehicleLabel || `Service Request #${invoice.serviceRequestId || ''}`;
  const dateValue = invoice.createdAt || invoice.created_at || new Date().toISOString();
  const date = new Date(dateValue).toLocaleDateString('en-IN');
  const subtotal = Number(invoice.subtotal ?? invoice.totalAmount ?? 0);
  const cgst = Number(invoice.cgstAmount ?? invoice.cgst_amount ?? 0);
  const sgst = Number(invoice.sgstAmount ?? invoice.sgst_amount ?? 0);
  const igst = Number(invoice.igstAmount ?? invoice.igst_amount ?? 0);
  const discount = Number(invoice.discountAmount ?? invoice.discount_amount ?? 0);
  const total = Number(invoice.totalAmount ?? invoice.total_amount ?? 0);
  const paid = Number(invoice.amountPaid ?? invoice.amount_paid ?? 0);
  const status = invoice.paymentStatus || invoice.payment_status || 'UNPAID';
  const paymentMethod = invoice.paymentMethod || invoice.payment_method || '—';
  const paymentRef = invoice.razorpayPaymentId || invoice.paymentReference || invoice.payment_reference || '—';
  const items = Array.isArray(invoice.items) && invoice.items.length
    ? invoice.items
    : [{ description: invoice.serviceType || 'Automotive Service', category: 'SERVICE', quantity: 1, unitPrice: total, lineTotal: total }];

  doc.setFillColor(8, 23, 38);
  doc.rect(0, 0, 210, 34, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.text('AUTOSPHERE', 16, 17);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text('AUTHORIZED SERVICE & MOBILITY TAX INVOICE', 16, 25);
  doc.text(`Invoice: ${invoiceNumber}`, 194, 17, { align: 'right' });
  doc.text(`Date: ${date}`, 194, 25, { align: 'right' });

  doc.setTextColor(16, 25, 35);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Bill To:', 16, 46);
  doc.setFont('helvetica', 'normal');
  doc.text(String(ownerName), 16, 53);
  if (ownerEmail) doc.text(String(ownerEmail), 16, 59);
  doc.text(`Vehicle: ${vehicleLabel}`, 16, 65);

  doc.setFont('helvetica', 'bold');
  doc.text('Payment Status:', 130, 46);
  doc.setFont('helvetica', 'normal');
  doc.text(String(status), 130, 53);
  doc.text(`Method: ${paymentMethod}`, 130, 59);
  doc.text(`Txn ID: ${paymentRef}`, 130, 65);

  let y = 78;
  doc.setFillColor(240, 244, 248);
  doc.rect(16, y - 6, 178, 9, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text('Item / Description', 18, y);
  doc.text('Cat', 112, y);
  doc.text('Qty', 136, y, { align: 'right' });
  doc.text('Rate', 164, y, { align: 'right' });
  doc.text('Amount', 192, y, { align: 'right' });

  y += 9;
  doc.setFont('helvetica', 'normal');
  items.forEach((item) => {
    const qty = Number(item.quantity || 1);
    const rate = Number(item.unitPrice ?? item.unit_price ?? 0);
    const lineTotal = Number(item.lineTotal ?? item.line_total ?? qty * rate);
    doc.text(String(item.description || 'Service Item').slice(0, 46), 18, y);
    doc.text(String(item.category || 'PART'), 112, y);
    doc.text(String(qty), 136, y, { align: 'right' });
    doc.text(`Rs. ${rate.toFixed(2)}`, 164, y, { align: 'right' });
    doc.text(`Rs. ${lineTotal.toFixed(2)}`, 192, y, { align: 'right' });
    y += 8;
    if (y > 245) {
      doc.addPage();
      y = 24;
    }
  });

  doc.line(16, y, 194, y);
  y += 8;

  const summaryRows = [
    ['Subtotal', `Rs. ${subtotal.toFixed(2)}`],
    ['CGST', `Rs. ${cgst.toFixed(2)}`],
    ['SGST', `Rs. ${sgst.toFixed(2)}`],
    ['IGST', `Rs. ${igst.toFixed(2)}`],
    ['Discount', `- Rs. ${discount.toFixed(2)}`]
  ];
  summaryRows.forEach(([label, val]) => {
    doc.setFont('helvetica', 'normal');
    doc.text(label, 140, y);
    doc.text(val, 192, y, { align: 'right' });
    y += 6.5;
  });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('Grand Total:', 136, y + 3);
  doc.text(`Rs. ${total.toFixed(2)}`, 192, y + 3, { align: 'right' });
  y += 12;
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(`Amount Paid: Rs. ${paid.toFixed(2)}`, 16, y);

  doc.setDrawColor(210, 218, 226);
  doc.line(16, 272, 194, 272);
  doc.setFontSize(9);
  doc.setTextColor(110, 122, 134);
  doc.text('Thank you for servicing with AutoSphere. Parts installed carry warranty from attachment date.', 16, 279);
  doc.save(`${String(invoiceNumber).replace(/[^a-z0-9-_]/gi, '_')}.pdf`);
}
