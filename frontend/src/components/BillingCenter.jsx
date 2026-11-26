import { jsPDF } from 'jspdf';
import { useEffect, useState } from 'react';
import {
  Bell,
  CheckCircle2,
  FileText,
  Receipt,
  Send
} from 'lucide-react';

import api from '../services/api';

function downloadInvoicePdf(invoice) {
  const doc = new jsPDF();
  const invoiceNumber = invoice.invoice_number || invoice.invoiceNumber || `INV-${invoice.id}`;
  const ownerName = invoice.ownerName || invoice.owner_name || invoice.customerName || 'AutoSphere Customer';
  const dateValue = invoice.created_at || invoice.createdAt || invoice.invoiceDate || new Date().toISOString();
  const date = new Date(dateValue).toLocaleDateString('en-IN');
  const total = Number(invoice.total_amount ?? invoice.totalAmount ?? 0);
  const paid = Number(invoice.amount_paid ?? invoice.amountPaid ?? 0);
  const status = invoice.payment_status || invoice.paymentStatus || 'PENDING';

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.text('AutoSphere', 18, 22);
  doc.setFontSize(12);
  doc.setFont('helvetica', 'normal');
  doc.text('SERVICE INVOICE', 18, 31);
  doc.line(18, 36, 192, 36);
  doc.setFont('helvetica', 'bold');
  doc.text('Invoice:', 18, 48);
  doc.text('Bill To:', 18, 58);
  doc.text('Date:', 18, 68);
  doc.setFont('helvetica', 'normal');
  doc.text(String(invoiceNumber), 52, 48);
  doc.text(String(ownerName), 52, 58);
  doc.text(String(date), 52, 68);
  doc.line(18, 78, 192, 78);
  doc.setFont('helvetica', 'bold');
  doc.text('Description', 18, 90);
  doc.text('Amount', 192, 90, { align: 'right' });
  doc.line(18, 94, 192, 94);
  doc.setFont('helvetica', 'normal');
  const description = invoice.description || invoice.serviceDescription || 'Automotive service';
  doc.text(String(description).slice(0, 80), 18, 105);
  doc.text(`Rs. ${total.toFixed(2)}`, 192, 105, { align: 'right' });
  doc.line(18, 112, 192, 112);
  doc.setFont('helvetica', 'bold');
  doc.text('Total:', 140, 124);
  doc.text(`Rs. ${total.toFixed(2)}`, 192, 124, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.text(`Amount paid: Rs. ${paid.toFixed(2)}`, 18, 137);
  doc.text(`Payment status: ${String(status)}`, 18, 147);
  doc.line(18, 158, 192, 158);
  doc.setFontSize(10);
  doc.text('Thank you for choosing AutoSphere.', 18, 170);
  doc.text('This is a computer-generated invoice.', 18, 177);
  doc.save(`${String(invoiceNumber).replace(/[^a-z0-9-_]/gi, '_')}.pdf`);
}

const initialInvoiceForm = {
  ownerId: '',
  serviceRequestId: '',
  description: 'Periodic service',
  category: 'LABOUR',
  quantity: 1,
  unitPrice: '',
  cgstAmount: 0,
  sgstAmount: 0,
  igstAmount: 0,
  discountAmount: 0
};

export default function BillingCenter({ admin = false }) {
  const [invoices, setInvoices] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [owners, setOwners] = useState([]);
  const [form, setForm] = useState(initialInvoiceForm);
  const [payment, setPayment] = useState({
    paymentMethod: 'UPI',
    paymentReference: ''
  });
  const [notice, setNotice] = useState({
    ownerId: 'ALL',
    title: 'Service update',
    message: ''
  });
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function load() {
    try {
      const notificationEndpoint = admin
        ? '/admin/notifications'
        : '/notifications';

      const [invoiceResponse, notificationResponse] = await Promise.all([
        api.get(admin ? '/admin/billing/invoices' : '/invoices'),
        api.get(notificationEndpoint)
      ]);

      setInvoices(invoiceResponse.data || []);
      setNotifications(notificationResponse.data || []);

      if (admin) {
        const ownerResponse = await api.get('/admin/owners');
        setOwners(ownerResponse.data || []);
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
  }, [admin]);

  async function createInvoice(event) {
    event.preventDefault();
    setError('');
    setMessage('');

    try {
      const response = await api.post('/admin/billing/invoices', {
        ownerId: Number(form.ownerId),
        serviceRequestId: Number(form.serviceRequestId),
        items: [
          {
            description: form.description,
            category: form.category,
            quantity: Number(form.quantity),
            unitPrice: Number(form.unitPrice)
          }
        ],
        cgstAmount: Number(form.cgstAmount),
        sgstAmount: Number(form.sgstAmount),
        igstAmount: Number(form.igstAmount),
        discountAmount: Number(form.discountAmount)
      });

      setMessage(
        `Invoice ${response.data.invoiceNumber} generated. Payment is pending.`
      );
      setForm(initialInvoiceForm);
      await load();
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          'Invoice could not be generated.'
      );
    }
  }

  async function recordPayment(invoiceId, total) {
    setError('');

    try {
      await api.put(`/admin/billing/invoices/${invoiceId}/payment`, {
        amountPaid: total,
        paymentMethod: payment.paymentMethod,
        paymentReference: payment.paymentReference
      });

      setMessage('Payment recorded. The owner has been notified.');
      await load();
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          'Payment could not be recorded.'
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
    setForm((current) => ({ ...current, [name]: value }));
  };

  const updateNotice = (event) => {
    const { name, value } = event.target;
    setNotice((current) => ({ ...current, [name]: value }));
  };

  return (
    <div className="billing-center">
      <div className="panel-heading">
        <h2>
          {admin
            ? 'Billing & owner communications'
            : 'My bills & notifications'}
        </h2>
      </div>

      {message && <p className="success-msg">{message}</p>}
      {error && <p className="error-msg">{String(error)}</p>}

      {admin && (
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
                Service request ID
                <input
                  required
                  min="1"
                  type="number"
                  name="serviceRequestId"
                  value={form.serviceRequestId}
                  onChange={updateInvoiceForm}
                />
              </label>

              <label>
                Item / labour description
                <input
                  required
                  name="description"
                  value={form.description}
                  onChange={updateInvoiceForm}
                />
              </label>

              <label>
                Category
                <select
                  name="category"
                  value={form.category}
                  onChange={updateInvoiceForm}
                >
                  <option>PART</option>
                  <option>LABOUR</option>
                  <option>CONSUMABLE</option>
                </select>
              </label>

              <label>
                Quantity
                <input
                  min="1"
                  type="number"
                  name="quantity"
                  value={form.quantity}
                  onChange={updateInvoiceForm}
                />
              </label>

              <label>
                Unit price (₹)
                <input
                  required
                  min="0"
                  step="0.01"
                  type="number"
                  name="unitPrice"
                  value={form.unitPrice}
                  onChange={updateInvoiceForm}
                />
              </label>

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

            <button className="btn-primary">Generate invoice</button>
          </form>
        </section>
      )}

      {admin && (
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
                  onChange={updateNotice}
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
                  onChange={updateNotice}
                />
              </label>

              <label className="wide">
                Message
                <textarea
                  required
                  rows="3"
                  name="message"
                  value={notice.message}
                  onChange={updateNotice}
                />
              </label>
            </div>

            <button className="btn-primary">
              <Send size={16} /> Save notification for owner
            </button>
          </form>
        </section>
      )}

      <section className="form-panel" style={{ marginBottom: 24 }}>
        <h3>
          <FileText size={18} /> {admin ? 'All invoices' : 'My invoices'}
        </h3>

        {invoices.length === 0 ? (
          <p>No invoices yet.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Invoice</th>
                  {admin && <th>Owner</th>}
                  <th>Total</th>
                  <th>Paid</th>
                  <th>Status</th>
                  <th>PDF</th>
                  {admin && <th>Action</th>}
                </tr>
              </thead>
              <tbody>
                {invoices.map((invoice) => {
                  const status =
                    invoice.payment_status || invoice.paymentStatus;
                  const total = Number(
                    invoice.total_amount ?? invoice.totalAmount
                  );
                  const paid = Number(
                    invoice.amount_paid ?? invoice.amountPaid
                  );

                  return (
                    <tr key={invoice.id}>
                      <td>
                        {invoice.invoice_number || invoice.invoiceNumber}
                      </td>
                      {admin && <td>{invoice.ownerName}</td>}
                      <td>₹{total.toFixed(2)}</td>
                      <td>₹{paid.toFixed(2)}</td>
                      <td>{status}</td>
                      <td><button className="text-btn" onClick={() => downloadInvoicePdf(invoice)}>Download PDF</button></td>
                      {admin && (
                        <td>
                          {status !== 'PAID' && (
                            <button
                              className="text-btn"
                              onClick={() => recordPayment(invoice.id, total)}
                            >
                              Mark paid
                            </button>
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

        {admin && (
          <div className="form-grid" style={{ marginTop: 12 }}>
            <label>
              Payment method
              <select
                value={payment.paymentMethod}
                onChange={(event) =>
                  setPayment((current) => ({
                    ...current,
                    paymentMethod: event.target.value
                  }))
                }
              >
                <option>UPI</option>
                <option>CASH</option>
                <option>CARD</option>
                <option>BANK_TRANSFER</option>
              </select>
            </label>

            <label>
              Reference (optional)
              <input
                value={payment.paymentReference}
                onChange={(event) =>
                  setPayment((current) => ({
                    ...current,
                    paymentReference: event.target.value
                  }))
                }
              />
            </label>
          </div>
        )}
      </section>

      <section className="form-panel">
        <h3>
          <Bell size={18} />
          {admin ? 'Recent owner notifications' : 'Notification centre'}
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
                <b>{notification.title}</b>
                {admin && <p>{notification.ownerName}</p>}
                <p>{notification.message}</p>
                <small>{notification.createdAt || ''}</small>
              </div>

              {!admin && !notification.readAt && (
                <button
                  className="text-btn"
                  onClick={() => markRead(notification.id)}
                >
                  Mark read
                </button>
              )}

              {notification.readAt && <CheckCircle2 size={16} />}
            </div>
          ))
        )}
      </section>
    </div>
  );
}
