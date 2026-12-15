import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Download, FileText } from 'lucide-react';
import InvoiceDocumentModal from '../components/InvoiceDocumentModal';
import { downloadInvoicePdf } from '../utils/invoicePdf';

export default function PaymentCompleted() {
  const loc = useLocation();
  const nav = useNavigate();
  const [showDoc, setShowDoc] = useState(false);

  const completed = (() => {
    if (loc.state?.invoice) return loc.state;
    try {
      const saved = sessionStorage.getItem('as_completed_payment');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  })();

  if (!completed?.invoice) {
    return (
      <main className="payment-stage-page">
        <div className="payment-stage-card">
          <h2>No recent payment record found</h2>
          <button type="button" className="btn-primary" onClick={() => nav('/dashboard')}>
            Go to Dashboard
          </button>
        </div>
      </main>
    );
  }

  const { invoice, payment } = completed;
  const total = Number(invoice.totalAmount ?? payment?.amountPaid ?? 0);

  return (
    <main className="payment-stage-page">
      <div className="payment-stage-card completed">
        <div className="payment-success-badge">
          <CheckCircle2 size={44} />
        </div>

        <p className="eyebrow dark">TRANSACTION CONFIRMED</p>
        <h1>Payment Completed</h1>
        <p className="muted">
          Your payment has been received and verified via Razorpay. Your workshop and billing dashboard have been notified.
        </p>

        <div className="receipt-summary">
          <div>
            <span>Amount Paid</span>
            <strong>₹{total.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</strong>
          </div>
          <div>
            <span>Invoice Number</span>
            <b>{invoice.invoiceNumber}</b>
          </div>
          <div>
            <span>Razorpay Payment ID</span>
            <b>{payment?.razorpayPaymentId || invoice.razorpayPaymentId}</b>
          </div>
          <div>
            <span>Razorpay Order ID</span>
            <b>{payment?.razorpayOrderId || invoice.razorpayOrderId}</b>
          </div>
          <div>
            <span>Payment Method</span>
            <b>{invoice.paymentMethod || payment?.paymentMethod}</b>
          </div>
          <div>
            <span>Vehicle</span>
            <b>{invoice.vehicleLabel || `Service #${invoice.serviceRequestId}`}</b>
          </div>
        </div>

        <div className="completed-actions">
          <button type="button" className="btn-primary" onClick={() => setShowDoc(true)}>
            <FileText size={16} /> View Invoice Document
          </button>
          <button type="button" className="outline-btn" onClick={() => downloadInvoicePdf(invoice)}>
            <Download size={16} /> Download PDF Invoice
          </button>
        </div>

        <button
          type="button"
          className="text-btn"
          style={{ margin: '18px auto 0' }}
          onClick={() => nav('/dashboard')}
        >
          <ArrowLeft size={14} /> Back to Bills & Notifications
        </button>
      </div>

      {showDoc && (
        <InvoiceDocumentModal invoice={invoice} onClose={() => setShowDoc(false)} />
      )}
    </main>
  );
}
