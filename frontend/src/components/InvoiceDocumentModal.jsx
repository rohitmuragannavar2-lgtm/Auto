import { Download, Printer, ShieldCheck, X } from 'lucide-react';
import { downloadInvoicePdf } from '../utils/invoicePdf';

export default function InvoiceDocumentModal({ invoice, onClose }) {
  if (!invoice) return null;

  const invoiceNumber = invoice.invoiceNumber || invoice.invoice_number || `INV-${invoice.id}`;
  const subtotal = Number(invoice.subtotal ?? 0);
  const cgst = Number(invoice.cgstAmount ?? 0);
  const sgst = Number(invoice.sgstAmount ?? 0);
  const igst = Number(invoice.igstAmount ?? 0);
  const discount = Number(invoice.discountAmount ?? 0);
  const total = Number(invoice.totalAmount ?? 0);
  const paid = Number(invoice.amountPaid ?? 0);
  const status = invoice.paymentStatus || 'UNPAID';
  const items = Array.isArray(invoice.items) && invoice.items.length
    ? invoice.items
    : [{ description: invoice.serviceType || 'Automotive Service', category: 'SERVICE', quantity: 1, unitPrice: total, lineTotal: total }];

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="invoice-doc-modal" onClick={(e) => e.stopPropagation()}>
        <div className="invoice-doc-toolbar no-print">
          <span>Tax Invoice Document</span>
          <div className="invoice-doc-actions">
            <button type="button" className="outline-btn" onClick={() => window.print()}>
              <Printer size={15} /> Print
            </button>
            <button type="button" className="btn-primary" onClick={() => downloadInvoicePdf(invoice)}>
              <Download size={15} /> Download PDF
            </button>
            <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="invoice-sheet">
          <div className="invoice-sheet-head">
            <div>
              <div className="invoice-brand">AUTOSPHERE<span>.</span></div>
              <p>Authorized Automotive Service & Mobility Hub</p>
              <small>GSTIN: 29AABCA8912F1Z4 · Bengaluru, India</small>
            </div>
            <div className="invoice-meta">
              <span className={`status ${status.toLowerCase()}`}>{status}</span>
              <h3>{invoiceNumber}</h3>
              <p>Issued: {new Date(invoice.createdAt || Date.now()).toLocaleDateString('en-IN')}</p>
            </div>
          </div>

          <div className="invoice-parties">
            <div>
              <small>BILLED TO</small>
              <b>{invoice.ownerName || 'Vehicle Owner'}</b>
              <p>{invoice.ownerEmail || ''}</p>
              {invoice.ownerPhone && <p>{invoice.ownerPhone}</p>}
            </div>
            <div>
              <small>VEHICLE & SERVICE</small>
              <b>{invoice.vehicleLabel || `Service Request #${invoice.serviceRequestId}`}</b>
              <p>{invoice.serviceType || 'Workshop Service'}</p>
              <p>Request #{invoice.serviceRequestId}</p>
            </div>
            <div>
              <small>PAYMENT DETAILS</small>
              <b>{invoice.paymentMethod || 'Pending'}</b>
              {invoice.razorpayPaymentId && <p>Razorpay ID: {invoice.razorpayPaymentId}</p>}
              {invoice.razorpayOrderId && <p>Order ID: {invoice.razorpayOrderId}</p>}
            </div>
          </div>

          <table className="invoice-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Item / Service Description</th>
                <th>Category</th>
                <th>Qty</th>
                <th>Unit Price</th>
                <th>Line Total</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item, idx) => {
                const qty = Number(item.quantity || 1);
                const unitPrice = Number(item.unitPrice ?? 0);
                const lineTotal = Number(item.lineTotal ?? qty * unitPrice);
                return (
                  <tr key={item.id || idx}>
                    <td>{idx + 1}</td>
                    <td>{item.description}</td>
                    <td>{item.category}</td>
                    <td>{qty}</td>
                    <td>₹{unitPrice.toFixed(2)}</td>
                    <td>
                      {unitPrice === 0 ? (
                        <span className="free-tag">₹0.00 (Warranty)</span>
                      ) : (
                        `₹${lineTotal.toFixed(2)}`
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          <div className="invoice-totals">
            <div><span>Subtotal</span><span>₹{subtotal.toFixed(2)}</span></div>
            <div><span>CGST</span><span>₹{cgst.toFixed(2)}</span></div>
            <div><span>SGST</span><span>₹{sgst.toFixed(2)}</span></div>
            <div><span>IGST</span><span>₹{igst.toFixed(2)}</span></div>
            <div><span>Discount</span><span>- ₹{discount.toFixed(2)}</span></div>
            <div className="grand"><span>Total Amount</span><strong>₹{total.toFixed(2)}</strong></div>
            <div><span>Amount Paid</span><b>₹{paid.toFixed(2)}</b></div>
          </div>

          <div className="invoice-footer-note">
            <ShieldCheck size={16} />
            <span>
              Installed parts carry active warranty starting from the workshop installation date.
              Authorized computer-generated invoice.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
