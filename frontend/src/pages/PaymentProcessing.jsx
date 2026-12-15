import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { CheckCircle2, Loader2, Lock, ShieldCheck } from 'lucide-react';
import api from '../services/api';

export default function PaymentProcessing() {
  const loc = useLocation();
  const nav = useNavigate();
  const startedRef = useRef(false);

  const [step, setStep] = useState(1);
  const [error, setError] = useState('');

  const payload = (() => {
    if (loc.state?.invoice) return loc.state;
    try {
      const saved = sessionStorage.getItem('as_pending_payment');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  })();

  useEffect(() => {
    if (!payload?.invoice?.id) {
      nav('/dashboard', { replace: true });
      return;
    }

    if (startedRef.current) return;
    startedRef.current = true;

    const timer1 = setTimeout(() => setStep(2), 650);
    const timer2 = setTimeout(() => setStep(3), 1300);

    const processTimer = setTimeout(async () => {
      try {
        const res = await api.post('/payments/razorpay/verify', {
          invoiceId: payload.invoice.id,
          razorpayOrderId: payload.order?.orderId,
          paymentMethod: payload.paymentMethod || 'UPI',
          paymentDetails: payload.paymentDetail || ''
        });

        const completedData = {
          payment: res.data,
          invoice: res.data.invoice
        };
        sessionStorage.removeItem('as_pending_payment');
        sessionStorage.setItem('as_completed_payment', JSON.stringify(completedData));
        nav('/payment/completed', { replace: true, state: completedData });
      } catch (err) {
        setError(err.response?.data?.message || 'Payment verification could not be completed.');
      }
    }, 1850);

    return () => {
      clearTimeout(timer1);
      clearTimeout(timer2);
      clearTimeout(processTimer);
    };
  }, [nav, payload]);

  if (!payload?.invoice) return null;

  const total = Number(payload.invoice.totalAmount ?? payload.invoice.total_amount ?? 0);

  return (
    <main className="payment-stage-page">
      <div className="payment-stage-card">
        <div className="payment-spinner-ring">
          <Loader2 size={38} className="spin" />
        </div>

        <p className="eyebrow dark">RAZORPAY SECURE GATEWAY</p>
        <h1>Processing your payment…</h1>
        <p className="muted">
          Please do not close or refresh this window while we confirm ₹
          {total.toLocaleString('en-IN', { minimumFractionDigits: 2 })} for invoice{' '}
          <b>{payload.invoice.invoiceNumber}</b>.
        </p>

        <div className="processing-steps">
          <div className={`proc-step ${step >= 1 ? 'active' : ''}`}>
            {step > 1 ? <CheckCircle2 size={16} /> : <Loader2 size={16} className="spin" />}
            <span>Connecting to Razorpay order {payload.order?.orderId}</span>
          </div>
          <div className={`proc-step ${step >= 2 ? 'active' : ''}`}>
            {step > 2 ? <CheckCircle2 size={16} /> : <Loader2 size={16} className={step === 2 ? 'spin' : ''} />}
            <span>Authorizing {payload.paymentMethod || 'UPI'} payment</span>
          </div>
          <div className={`proc-step ${step >= 3 ? 'active' : ''}`}>
            <ShieldCheck size={16} />
            <span>Confirming settlement & generating invoice document</span>
          </div>
        </div>

        {error && (
          <div className="error-msg" style={{ marginTop: 20 }}>
            <span>{error}</span>
            <button type="button" className="outline-btn" onClick={() => nav('/dashboard')}>
              Return to dashboard
            </button>
          </div>
        )}

        <p className="rzp-secure-note" style={{ marginTop: 24 }}>
          <Lock size={12} /> Secured by Razorpay · 256-bit SSL Encryption
        </p>
      </div>
    </main>
  );
}
