import { useEffect, useState } from 'react';
import {
  Bell,
  CheckCircle2,
  CreditCard,
  Download,
  Eye,
  FileText,
  Plus,
  Receipt,
  Send,
  Trash2
} from 'lucide-react';

import api from '../services/api';
import { downloadInvoicePdf } from '../utils/invoicePdf';
import InvoiceDocumentModal from './InvoiceDocumentModal';
import RazorpayCheckoutModal from './RazorpayCheckoutModal';

const emptyLineItem = {
  description: 'Periodic service',
  category: 'LABOUR',
  quantity: 1,
  unitPrice: ''
};

const initialInvoiceForm = {
  ownerId: '',
  serviceRequestId: '',
  cgstAmount: 0,
  sgstAmount: 0,
  igstAmount: 0,
  discountAmount: 0
};

export default function BillingCenter({ admin = false, service = false, prefillBilling = null, onNotify }) {
  const isAdmin = admin;
  const isService = service && !admin;

  const [invoices, setInvoices] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [owners, setOwners] = useState([]);
  const [serviceRequests, setServiceRequests] = useState([]);
  const [form, setForm] = useState(initialInvoiceForm);
  const [items, setItems] = useState([{ ...emptyLineItem }]);
  const [notice, setNotice] = useState({
    ownerId: 'ALL',
    title: 'Service update',
    message: ''
  });
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [viewInvoice, setViewInvoice] = useState(null);
  const [payInvoice, setPayInvoice] = useState(null);

  async function load() {
    try {
      const notificationEndpoint = isAdmin ? '/admin/notifications' : '/notifications';
      const requestsToLoad = [api.get(notificationEndpoint)];

      if (!isService) {
        requestsToLoad.unshift(api.get(isAdmin ? '/admin/billing/invoices' : '/invoices'));
      }

      const responses = await Promise.all(requestsToLoad);

      if (isService) {
        setNotifications(responses[0].data || []);
      } else {
        setInvoices(responses[0].data || []);
        setNotifications(responses[1].data || []);
      }

      if (isAdmin) {
        const [ownerResponse, srResponse] = await Promise.all([
          api.get('/admin/owners'),
          api.get('/admin/service-requests')
        ]);
        setOwners(ownerResponse.data || []);
        setServiceRequests(srResponse.data || []);
      }

      setError('');
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          'Could not load billing or notifications.'
      );
    }
  }

  useEffect(() => {
    load();
  }, [admin, service]);

  useEffect(() => {
    if (admin && prefillBilling?.ownerId && prefillBilling?.serviceRequestId) {
      setForm((current) => ({
        ...current,
        ownerId: String(prefillBilling.ownerId),
        serviceRequestId: String(prefillBilling.serviceRequestId)
      }));
      loadItemsFromRequest(prefillBilling.serviceRequestId);
    }
  }, [admin, prefillBilling]);

  async function loadItemsFromRequest(requestId) {
    if (!requestId) return;
    setError('');
    try {
      const res = await api.get(`/service-requests/${requestId}/items`);
      const jobItems = res.data || [];
      if (jobItems.length === 0) {
        setMessage(`No catalog parts attached to Request #${requestId} yet. Add line items manually.`);
        return;
      }
      setItems(
        jobItems.map((it) => ({
          description: it.isFreeReplacement
            ? `${it.itemName} (Warranty Free Replacement)`
            : it.itemName,
          category: it.category || 'PART',
          quantity: Number(it.quantity || 1),
          unitPrice: it.isFreeReplacement ? 0 : Number(it.unitPriceAtTime || 0)
        }))
      );
      setMessage(`Loaded ${jobItems.length} item(s) from Service Request #${requestId}.`);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not load parts from request.');
    }
  }

  async function createInvoice(event) {
    event.preventDefault();
    setError('');
    setMessage('');

    try {
      const response = await api.post('/admin/billing/invoices', {
        ownerId: Number(form.ownerId),
        serviceRequestId: Number(form.serviceRequestId),
        items: items.map((it) => ({
          description: it.description,
          category: it.category,
          quantity: Number(it.quantity),
          unitPrice: Number(it.unitPrice || 0)
        })),
        cgstAmount: Number(form.cgstAmount || 0),
        sgstAmount: Number(form.sgstAmount || 0),
        igstAmount: Number(form.igstAmount || 0),
        discountAmount: Number(form.discountAmount || 0)
      });

      setMessage(
        `Invoice ${response.data.invoiceNumber} generated and sent to owner.`
      );
      setForm(initialInvoiceForm);
      setItems([{ ...emptyLineItem }]);
      onNotify?.();
      await load();
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          'Invoice could not be generated.'
      );
    }
  }

  async function sendNotification(event) {
    event.preventDefault();
    setError('');

    try {
      const response = await api.post('/admin/notifications', notice);
      setMessage(
        `Notification saved for ${response.data.recipients} owner(s).`
      );
      setNotice((current) => ({ ...current, message: '' }));
      onNotify?.();
      await load();
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          'Notification could not be saved.'
      );
    }
  }

  async function markRead(notificationId) {
    try {
      await api.put(`/notifications/${notificationId}/read`);
      onNotify?.();
      await load();
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          'Notification could not be updated.'
      );
    }
  }

  const updateInvoiceForm = (event) => {
    const { name, value } = event.target;
    setForm((current) => {
      const next = { ...current, [name]: value };
      if (name === 'ownerId') {
        next.serviceRequestId = '';
      }
      return next;
    });
  };

  const ownerRequests = form.ownerId
    ? serviceRequests.filter((sr) => String(sr.ownerId) === String(form.ownerId))
    : serviceRequests;

  const subtotalPreview = items.reduce(
    (sum, it) => sum + Number(it.quantity || 1) * Number(it.unitPrice || 0),
    0
  );
  const grandTotalPreview =
    subtotalPreview +
    Number(form.cgstAmount || 0) +
    Number(form.sgstAmount || 0) +
    Number(form.igstAmount || 0) -
    Number(form.discountAmount || 0);

  return (
    <div className="billing-center">
      <div className="panel-heading">
        <h2>
          {isAdmin
            ? 'Billing & owner communications'
            : isService
              ? 'Workshop notifications'
              : 'My bills & notifications'}
        </h2>
      </div>

      {message && <p className="success-msg">{message}</p>}
      {error && <p className="error-msg">{String(error)}</p>}

      {isAdmin && (
        <section className="form-panel" style={{ marginBottom: 24 }}>
          <h3>
            <Receipt size={18} /> Generate service invoice
          </h3>

          <form onSubmit={createInvoice}>
            <div className="form-grid">
              <label>
                Owner
                <select
                  required
                  name="ownerId"
                  value={form.ownerId}
                  onChange={updateInvoiceForm}
                >
                  <option value="">Select owner</option>
                  {owners.map((owner) => (
                    <option key={owner.id} value={owner.id}>
                      {owner.name} · {owner.email}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Service request
                <div style={{ display: 'flex', gap: 8 }}>
                  <select
                    required
                    name="serviceRequestId"
                    value={form.serviceRequestId}
                    onChange={updateInvoiceForm}
                  >
                    <option value="">Select request</option>
                    {ownerRequests.map((sr) => (
                      <option key={sr.id} value={sr.id}>
                        #{sr.id} · {sr.serviceType} ({sr.status})
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className="outline-btn"
                    disabled={!form.serviceRequestId}
                    onClick={() => loadItemsFromRequest(form.serviceRequestId)}
                  >
                    Load parts
                  </button>
                </div>
              </label>
            </div>

            <div className="invoice-items-builder">
              <div className="builder-head">
                <b>Billable parts & labour items</b>
                <button
                  type="button"
                  className="outline-btn"
                  onClick={() => setItems([...items, { ...emptyLineItem, description: '' }])}
                >
                  <Plus size={14} /> Add item row
                </button>
              </div>

              {items.map((item, idx) => (
                <div key={idx} className="builder-row">
                  <input
                    required
                    placeholder="Part / service description"
                    value={item.description}
                    onChange={(e) =>
                      setItems(items.map((x, i) => (i === idx ? { ...x, description: e.target.value } : x)))
                    }
                  />
                  <select
                    value={item.category}
                    onChange={(e) =>
                      setItems(items.map((x, i) => (i === idx ? { ...x, category: e.target.value } : x)))
                    }
                  >
                    <option>PART</option>
                    <option>LABOUR</option>
                    <option>CONSUMABLE</option>
                  </select>
                  <input
                    required
                    min="1"
                    type="number"
                    placeholder="Qty"
                    value={item.quantity}
                    onChange={(e) =>
                      setItems(items.map((x, i) => (i === idx ? { ...x, quantity: e.target.value } : x)))
                    }
                  />
                  <input
                    required
                    min="0"
                    step="0.01"
                    type="number"
                    placeholder="Unit ₹"
                    value={item.unitPrice}
                    onChange={(e) =>
                      setItems(items.map((x, i) => (i === idx ? { ...x, unitPrice: e.target.value } : x)))
                    }
                  />
                  {items.length > 1 && (
                    <button
                      type="button"
                      className="icon-btn danger"
                      onClick={() => setItems(items.filter((_, i) => i !== idx))}
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              ))}
            </div>

            <div className="form-grid" style={{ marginTop: 14 }}>
              {[
                ['cgstAmount', 'CGST (₹)'],
                ['sgstAmount', 'SGST (₹)'],
                ['igstAmount', 'IGST (₹)'],
                ['discountAmount', 'Discount (₹)']
              ].map(([name, label]) => (
                <label key={name}>
                  {label}
                  <input
                    min="0"
                    step="0.01"
                    type="number"
                    name={name}
                    value={form[name]}
                    onChange={updateInvoiceForm}
                  />
                </label>
              ))}
            </div>

            <div className="invoice-preview-strip">
              <span>Subtotal: <b>₹{subtotalPreview.toFixed(2)}</b></span>
              <span>Grand Total: <strong>₹{Math.max(0, grandTotalPreview).toFixed(2)}</strong></span>
            </div>

            <button className="btn-primary">Generate & send invoice</button>
          </form>
        </section>
      )}

      {isAdmin && (
        <section className="form-panel" style={{ marginBottom: 24 }}>
          <h3>
            <Send size={18} /> Send in-app notification
          </h3>

          <form onSubmit={sendNotification}>
            <div className="form-grid">
              <label>
                Recipient
                <select
                  name="ownerId"
                  value={notice.ownerId}
                  onChange={(e) => setNotice((c) => ({ ...c, ownerId: e.target.value }))}
                >
                  <option value="ALL">All owners</option>
                  {owners.map((owner) => (
                    <option key={owner.id} value={owner.id}>
                      {owner.name}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Title
                <input
                  required
                  name="title"
                  value={notice.title}
                  onChange={(e) => setNotice((c) => ({ ...c, title: e.target.value }))}
                />
              </label>

              <label className="wide">
                Message
                <textarea
                  required
                  rows="3"
                  name="message"
                  value={notice.message}
                  onChange={(e) => setNotice((c) => ({ ...c, message: e.target.value }))}
                />
              </label>
            </div>

            <button className="btn-primary">
              <Send size={16} /> Send in-app notification
            </button>
          </form>
        </section>
      )}

      {!isService && (
        <section className="form-panel" style={{ marginBottom: 24 }}>
          <h3>
            <FileText size={18} /> {isAdmin ? 'All invoices' : 'My invoices'}
          </h3>

          {invoices.length === 0 ? (
            <p>No invoices yet.</p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Invoice</th>
                    {isAdmin && <th>Owner</th>}
                    <th>Vehicle</th>
                    <th>Total</th>
                    <th>Paid</th>
                    <th>Status</th>
                    <th>Document</th>
                    {!isAdmin && <th>Pay</th>}
                  </tr>
                </thead>
                <tbody>
                  {invoices.map((invoice) => {
                    const status = invoice.paymentStatus || invoice.payment_status;
                    const total = Number(invoice.totalAmount ?? invoice.total_amount ?? 0);
                    const paid = Number(invoice.amountPaid ?? invoice.amount_paid ?? 0);

                    return (
                      <tr key={invoice.id}>
                        <td>
                          <b>{invoice.invoiceNumber || invoice.invoice_number}</b>
                          <small>{invoice.razorpayPaymentId || ''}</small>
                        </td>
                        {isAdmin && <td>{invoice.ownerName}</td>}
                        <td>{invoice.vehicleLabel || `Request #${invoice.serviceRequestId}`}</td>
                        <td>₹{total.toFixed(2)}</td>
                        <td>₹{paid.toFixed(2)}</td>
                        <td>
                          <span className={`status ${String(status).toLowerCase()}`}>
                            {status}
                          </span>
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: 6 }}>
                            <button
                              type="button"
                              className="text-btn"
                              onClick={() => setViewInvoice(invoice)}
                            >
                              <Eye size={13} /> View
                            </button>
                            <button
                              type="button"
                              className="text-btn"
                              onClick={() => downloadInvoicePdf(invoice)}
                            >
                              <Download size={13} /> PDF
                            </button>
                          </div>
                        </td>
                        {!isAdmin && (
                          <td>
                            {status !== 'PAID' ? (
                              <button
                                type="button"
                                className="btn-primary rzp-inline-btn"
                                onClick={() => setPayInvoice(invoice)}
                              >
                                <CreditCard size={14} /> Pay with Razorpay
                              </button>
                            ) : (
                              <span className="verify-ok">
                                <CheckCircle2 size={14} /> Paid
                              </span>
                            )}
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      <section className="form-panel">
        <h3>
          <Bell size={18} />
          {isAdmin ? 'Recent in-app notifications' : 'Notification centre'}
        </h3>

        {notifications.length === 0 ? (
          <p>No notifications yet.</p>
        ) : (
          notifications.map((notification) => (
            <div
              key={notification.id}
              className="notification-row"
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                gap: 12,
                padding: '14px 0',
                borderBottom: '1px solid #ddd'
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span className="pill-info">{notification.type || 'ALERT'}</span>
                  <b>{notification.title}</b>
                </div>
                {isAdmin && <p>{notification.ownerName} ({notification.recipientRole})</p>}
                <p>{notification.message}</p>
                <small>{notification.createdAt || ''}</small>
              </div>

              {!isAdmin && !notification.readAt && (
                <button
                  type="button"
                  className="text-btn"
                  onClick={() => markRead(notification.id)}
                >
                  Mark read
                </button>
              )}

              {notification.readAt && <CheckCircle2 size={16} color="#10b981" />}
            </div>
          ))
        )}
      </section>

      {viewInvoice && (
        <InvoiceDocumentModal invoice={viewInvoice} onClose={() => setViewInvoice(null)} />
      )}

      {payInvoice && (
        <RazorpayCheckoutModal invoice={payInvoice} onClose={() => setPayInvoice(null)} />
      )}
    </div>
  );
}
