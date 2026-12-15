import { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, ShieldCheck, ShieldX, Wrench } from 'lucide-react';
import api from '../services/api';

export default function WarrantyCenter({ admin = false, service = false, onNotify }) {
  const isAdmin = admin;
  const isTeam = admin || service;

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [claimItem, setClaimItem] = useState(null);
  const [claimReason, setClaimReason] = useState('');
  const [resolveNotes, setResolveNotes] = useState({});

  async function load() {
    setLoading(true);
    try {
      const res = await api.get('/warranty/claims');
      setItems(res.data || []);
      setError('');
    } catch (err) {
      setError(err.response?.data?.message || 'Could not load warranty records.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function submitClaim(e) {
    e.preventDefault();
    if (!claimItem) return;
    setError('');
    setMsg('');
    try {
      await api.post(`/warranty/claims/${claimItem.id}`, { reason: claimReason });
      setMsg(`Warranty claim submitted for ${claimItem.itemName}. Admin has been notified.`);
      onNotify?.('Warranty claim submitted.');
      setClaimItem(null);
      setClaimReason('');
      await load();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not submit warranty claim.');
    }
  }

  async function resolveClaim(itemId, decision) {
    setError('');
    setMsg('');
    try {
      await api.put(`/admin/warranty/claims/${itemId}/resolve`, {
        decision,
        note: resolveNotes[itemId] || ''
      });
      setMsg(
        decision === 'APPROVE_FREE_REPLACEMENT'
          ? 'Warranty verified! Item replaced free of charge (₹0.00) and customer notified.'
          : 'Warranty claim updated.'
      );
      onNotify?.('Warranty claim resolved.');
      await load();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not resolve warranty claim.');
    }
  }

  const todayStr = new Date().toISOString().slice(0, 10);

  return (
    <div className="warranty-center">
      <div className="panel-heading">
        <div>
          <p className="eyebrow dark">WARRANTY & FREE REPLACEMENT</p>
          <h2>{isTeam ? 'Warranty claims & installed parts' : 'My part warranties & claims'}</h2>
        </div>
      </div>

      {msg && <div className="success-msg"><CheckCircle2 size={16} /> {msg}</div>}
      {error && <div className="error-msg">{error}</div>}

      {loading ? (
        <div className="loading">Loading warranty records…</div>
      ) : items.length === 0 ? (
        <div className="empty">
          <ShieldCheck />
          <b>No installed parts with active warranties yet</b>
          <span>Warranty dates start automatically when workshop staff attaches a part during service.</span>
        </div>
      ) : (
        <div className="warranty-cards-grid">
          {items.map((item) => {
            const expired = item.warrantyExpiresAt && String(item.warrantyExpiresAt) < todayStr;
            const status = String(item.itemStatus || 'ATTACHED');
            const canClaim = !isTeam && status === 'ATTACHED' && !expired && Number(item.warrantyDays) > 0;

            return (
              <div key={item.id} className="warranty-card">
                <div className="warranty-card-top">
                  <img
                    src={item.imageUrl || '/parts/periodic-service.svg'}
                    alt={item.itemName}
                    className="warranty-thumb"
                  />
                  <div>
                    <span className={`status ${status.toLowerCase()}`}>
                      {status.replaceAll('_', ' ')}
                    </span>
                    <h4>{item.itemName}</h4>
                    <small>{item.vehicleLabel}</small>
                    {isTeam && <small>Customer: {item.ownerName} ({item.ownerEmail})</small>}
                  </div>
                </div>

                <div className="warranty-dates-box">
                  <div>
                    <span>Warranty Start (Attached)</span>
                    <b>{item.installedAt || '—'}</b>
                  </div>
                  <div>
                    <span>Warranty Expiry Date</span>
                    <b className={expired ? 'text-danger' : 'text-ok'}>
                      {item.warrantyExpiresAt || '—'}
                    </b>
                  </div>
                  <div>
                    <span>Coverage</span>
                    <b>
                      {item.warrantyDays > 0 ? `${item.warrantyDays} days` : 'Standard'}
                      {item.warrantyKm ? ` / ${Number(item.warrantyKm).toLocaleString('en-IN')} km` : ''}
                    </b>
                  </div>
                  <div>
                    <span>Billed Price</span>
                    <b>
                      {item.isFreeReplacement
                        ? '₹0.00 (Free Replacement)'
                        : `₹${Number(item.unitPriceAtTime || 0).toFixed(2)}`}
                    </b>
                  </div>
                </div>

                {item.warrantyClaimReason && (
                  <div className="claim-reason-box">
                    <AlertCircle size={14} />
                    <div>
                      <b>Claim Reason:</b> {item.warrantyClaimReason}
                      {item.warrantyResolutionNote && (
                        <p className="muted">Resolution: {item.warrantyResolutionNote}</p>
                      )}
                    </div>
                  </div>
                )}

                {canClaim && (
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={() => {
                      setClaimItem(item);
                      setClaimReason('');
                    }}
                  >
                    <Wrench size={14} /> Apply for Warranty Replacement
                  </button>
                )}

                {expired && status === 'ATTACHED' && (
                  <p className="muted"><ShieldX size={13} /> Warranty period expired on {item.warrantyExpiresAt}</p>
                )}

                {isAdmin && status === 'WARRANTY_CLAIMED' && (
                  <div className="admin-warranty-actions">
                    <input
                      placeholder="Verification / inspection note (optional)"
                      value={resolveNotes[item.id] || ''}
                      onChange={(e) => setResolveNotes({ ...resolveNotes, [item.id]: e.target.value })}
                    />
                    <div className="action-btn-row">
                      <button
                        type="button"
                        className="btn-primary"
                        onClick={() => resolveClaim(item.id, 'APPROVE_FREE_REPLACEMENT')}
                      >
                        <CheckCircle2 size={14} /> Approve & Replace Free (₹0)
                      </button>
                      <button
                        type="button"
                        className="outline-btn"
                        onClick={() => resolveClaim(item.id, 'REJECT')}
                      >
                        Decline
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {claimItem && (
        <div className="modal-backdrop" onClick={() => setClaimItem(null)}>
          <form
            className="form-panel modal-card"
            onClick={(e) => e.stopPropagation()}
            onSubmit={submitClaim}
          >
            <button type="button" className="modal-close" onClick={() => setClaimItem(null)}>×</button>
            <p className="eyebrow dark">WARRANTY CLAIM</p>
            <h3>Claim warranty for {claimItem.itemName}</h3>
            <p className="muted">
              Installed on {claimItem.installedAt} · Valid until {claimItem.warrantyExpiresAt}
            </p>
            <label>
              Describe the defect or issue
              <textarea
                required
                rows="4"
                value={claimReason}
                onChange={(e) => setClaimReason(e.target.value)}
                placeholder="e.g. Sidewall bubble / premature wear / battery not holding charge..."
              />
            </label>
            <button type="submit" className="btn-primary">
              Submit Warranty Claim to Admin
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
