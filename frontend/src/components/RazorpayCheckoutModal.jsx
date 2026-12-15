import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CreditCard, Landmark, Lock, Smartphone, Wallet, X } from 'lucide-react';
import api from '../services/api';

export default function RazorpayCheckoutModal({ invoice, onClose }) {
  const nav = useNavigate();
  const [method, setMethod] = useState('UPI');
  const [upiId, setUpiId] = useState('customer@okaxis');
  const [cardNum, setCardNum] = useState('4532 •••• •••• 8814');
  const [cardExp, setCardExp] = useState('08/29');
  const [cardCvv, setCardCvv] = useState('842');
  const [bank, setBank] = useState('HDFC Bank');
  const [wallet, setWallet] = useState('PhonePe Wallet');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!invoice) return null;

  const total = Number(invoice.totalAmount ?? invoice.total_amount ?? 0);

  async function initiatePayment(e) {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const orderRes = await api.post('/payments/razorpay/order', {
        invoiceId: invoice.id
      });
      const payload = {
        invoice,
        order: orderRes.data,
        paymentMethod: method,
        paymentDetail:
          method === 'UPI'
            ? upiId
            : method === 'CARD'
              ? cardNum
              : method === 'NETBANKING'
                ? bank
                : wallet
      };
      sessionStorage.setItem('as_pending_payment', JSON.stringify(payload));
      onClose?.();
      nav('/payment/processing', { state: payload });
    } catch (err) {
      setError(err.response?.data?.message || 'Could not initialize Razorpay checkout.');
      setSubmitting(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="rzp-modal" onClick={(e) => e.stopPropagation()}>
        <div className="rzp-header">
          <div className="rzp-brand">
            <div className="rzp-logo">A</div>
            <div>
              <strong>AutoSphere Service Hub</strong>
              <small>Razorpay Trusted Business · Invoice {invoice.invoiceNumber}</small>
            </div>
          </div>
          <button type="button" className="rzp-close" onClick={onClose} aria-label="Close checkout">
            <X size={18} />
          </button>
        </div>

        <div className="rzp-amount-band">
          <span>Payable Amount</span>
          <strong>₹{total.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</strong>
        </div>

        <form onSubmit={initiatePayment} className="rzp-body">
          <p className="rzp-label">PREFERRED PAYMENT METHOD</p>
          <div className="rzp-methods">
            {[
              ['UPI', 'UPI / QR', Smartphone],
              ['CARD', 'Card', CreditCard],
              ['NETBANKING', 'Netbanking', Landmark],
              ['WALLET', 'Wallets', Wallet]
            ].map(([id, label, Icon]) => (
              <button
                type="button"
                key={id}
                className={`rzp-method-btn ${method === id ? 'active' : ''}`}
                onClick={() => setMethod(id)}
              >
                <Icon size={16} />
                <span>{label}</span>
              </button>
            ))}
          </div>

          {method === 'UPI' && (
            <div className="rzp-fields">
              <label>
                Enter UPI ID / VPA
                <input
                  required
                  value={upiId}
                  onChange={(e) => setUpiId(e.target.value)}
                  placeholder="yourname@okaxis"
                />
              </label>
              <div className="rzp-upi-apps">
                <span>Google Pay</span>
                <span>PhonePe</span>
                <span>Paytm</span>
                <span>BHIM UPI</span>
              </div>
            </div>
          )}

          {method === 'CARD' && (
            <div className="rzp-fields">
              <label>
                Card Number
                <input
                  required
                  value={cardNum}
                  onChange={(e) => setCardNum(e.target.value)}
                />
              </label>
              <div className="rzp-card-row">
                <label>
                  Expiry (MM/YY)
                  <input required value={cardExp} onChange={(e) => setCardExp(e.target.value)} />
                </label>
                <label>
                  CVV
                  <input required maxLength={4} value={cardCvv} onChange={(e) => setCardCvv(e.target.value)} />
                </label>
              </div>
            </div>
          )}

          {method === 'NETBANKING' && (
            <div className="rzp-fields">
              <label>
                Select Bank
                <select value={bank} onChange={(e) => setBank(e.target.value)}>
                  <option>HDFC Bank</option>
                  <option>ICICI Bank</option>
                  <option>State Bank of India</option>
                  <option>Axis Bank</option>
                  <option>Kotak Mahindra Bank</option>
                </select>
              </label>
            </div>
          )}

          {method === 'WALLET' && (
            <div className="rzp-fields">
              <label>
                Select Wallet
                <select value={wallet} onChange={(e) => setWallet(e.target.value)}>
                  <option>PhonePe Wallet</option>
                  <option>Amazon Pay</option>
                  <option>Paytm Wallet</option>
                  <option>Mobikwik</option>
                </select>
              </label>
            </div>
          )}

          {error && <p className="error-msg">{error}</p>}

          <button type="submit" className="rzp-pay-btn" disabled={submitting}>
            <Lock size={15} />
            {submitting
              ? 'Connecting to Razorpay…'
              : `Pay ₹${total.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`}
          </button>

          <p className="rzp-secure-note">
            <Lock size={12} /> 256-bit encrypted checkout · Powered by Razorpay
          </p>
        </form>
      </div>
    </div>
  );
}
