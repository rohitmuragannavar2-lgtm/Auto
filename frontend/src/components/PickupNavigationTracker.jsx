import { useState } from 'react';
import {
  CheckCircle2,
  Compass,
  ExternalLink,
  FileCheck2,
  KeyRound,
  MapPin,
  Navigation,
  Phone,
  ShieldAlert,
  ShieldCheck,
  Truck,
  Upload,
  UserCheck
} from 'lucide-react';
import api from '../services/api';

const TRACKING_STAGES = [
  { key: 'BOOKED', label: 'Booked' },
  { key: 'DRIVER_ASSIGNED', label: 'Driver Assigned' },
  { key: 'EN_ROUTE_PICKUP', label: 'En Route Pickup' },
  { key: 'HANDOVER_VERIFIED', label: 'Passkey Verified' },
  { key: 'AT_WORKSHOP', label: 'At Workshop' },
  { key: 'IN_SERVICE', label: 'In Service' },
  { key: 'EN_ROUTE_DROP', label: 'En Route Drop' },
  { key: 'DELIVERED', label: 'Delivered' }
];

const WORKSHOP_COORDS = { lat: 12.9716, lng: 77.5946 };

export default function PickupNavigationTracker({
  request,
  role = 'OWNER',
  onUpdated,
  onNotify
}) {
  const isTeam = role === 'ADMIN' || role === 'SERVICE';

  const [assignForm, setAssignForm] = useState({
    authorizedPersonName: request.authorizedPersonName || '',
    authorizedPersonPhone: request.authorizedPersonPhone || '',
    authorizedPersonProofType: request.authorizedPersonProofType || 'Driving License',
    authorizedPersonProofNumber: request.authorizedPersonProofNumber || '',
    customerPasskey: request.customerPasskey || '',
    driverPasskey: request.driverPasskey || ''
  });
  const [proofFile, setProofFile] = useState(null);
  const [enteredPasskey, setEnteredPasskey] = useState('');
  const [handoverType, setHandoverType] = useState(
    request.pickupPasskeyVerified && request.dropRequired ? 'DROP' : 'PICKUP'
  );
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState('');
  const [localSuccess, setLocalSuccess] = useState('');
  const [mapMode, setMapMode] = useState('RADAR'); // RADAR | OSM
  const [proofPreviewUrl, setProofPreviewUrl] = useState('');

  const stageIdx = Math.max(
    0,
    TRACKING_STAGES.findIndex((s) => s.key === request.trackingStage)
  );

  const pickupLat = request.pickupLat ?? 13.0036;
  const pickupLng = request.pickupLng ?? 77.6226;
  const dropLat = request.dropLat ?? pickupLat;
  const dropLng = request.dropLng ?? pickupLng;
  const currentLat = request.currentLat ?? WORKSHOP_COORDS.lat;
  const currentLng = request.currentLng ?? WORKSHOP_COORDS.lng;

  // Compute progress percentage along route for visual GPS pin
  const routeProgress = (() => {
    switch (request.trackingStage) {
      case 'BOOKED':
      case 'DRIVER_ASSIGNED':
        return 0.08;
      case 'EN_ROUTE_PICKUP':
        return 0.28;
      case 'HANDOVER_VERIFIED':
        return 0.42;
      case 'AT_WORKSHOP':
      case 'IN_SERVICE':
        return 0.55;
      case 'EN_ROUTE_DROP':
        return 0.78;
      case 'DELIVERED':
        return 1.0;
      default:
        return 0.1;
    }
  })();

  const navPinX = 48 + routeProgress * 304;
  const navPinY = 128 - Math.sin(routeProgress * Math.PI) * 58;

  const googleMapsUrl = `https://www.google.com/maps/dir/?api=1&origin=${WORKSHOP_COORDS.lat},${WORKSHOP_COORDS.lng}&destination=${pickupLat},${pickupLng}&travelmode=driving`;
  const appleMapsUrl = `https://maps.apple.com/?saddr=${WORKSHOP_COORDS.lat},${WORKSHOP_COORDS.lng}&daddr=${pickupLat},${pickupLng}&dirflg=d`;
  const osmBbox = `${Math.min(WORKSHOP_COORDS.lng, pickupLng) - 0.02},${Math.min(WORKSHOP_COORDS.lat, pickupLat) - 0.02},${Math.max(WORKSHOP_COORDS.lng, pickupLng) + 0.02},${Math.max(WORKSHOP_COORDS.lat, pickupLat) + 0.02}`;
  const osmEmbedUrl = `https://www.openstreetmap.org/export/embed.html?bbox=${osmBbox}&layer=mapnik&marker=${currentLat},${currentLng}`;

  const turnInstruction = (() => {
    switch (request.trackingStage) {
      case 'DRIVER_ASSIGNED':
        return 'Authorized driver ready at AutoSphere Hub. Preparing dispatch.';
      case 'EN_ROUTE_PICKUP':
        return `Head northeast toward ${request.pickupAddress || 'Customer Pickup Point'} · ETA ${request.etaMinutes || 12} min.`;
      case 'HANDOVER_VERIFIED':
        return 'Passkeys matched. Vehicle en route to AutoSphere Service Bay.';
      case 'AT_WORKSHOP':
      case 'IN_SERVICE':
        return 'Vehicle stationed at AutoSphere Workshop Service Bay.';
      case 'EN_ROUTE_DROP':
        return `Returning vehicle to ${request.dropAddress || 'Customer Drop Point'} · ETA ${request.etaMinutes || 15} min.`;
      case 'DELIVERED':
        return 'Drop completed and passkey verified at destination.';
      default:
        return 'Awaiting dispatch assignment from AutoSphere Operations.';
    }
  })();

  async function handleAssign(e) {
    e.preventDefault();
    setBusy(true);
    setLocalError('');
    setLocalSuccess('');
    try {
      await api.post(`/admin/service-requests/${request.id}/assign-pickup`, assignForm);
      if (proofFile) {
        const fd = new FormData();
        fd.append('file', proofFile);
        await api.post(`/admin/service-requests/${request.id}/proof-upload`, fd, {
          headers: { 'Content-Type': 'multipart/form-data' }
        });
      }
      setLocalSuccess('Authorized person assigned and matching passkeys issued.');
      onNotify?.('Authorized person assigned & passkeys sent to customer.');
      onUpdated?.();
    } catch (err) {
      setLocalError(err.response?.data?.message || 'Could not assign pickup person.');
    } finally {
      setBusy(false);
    }
  }

  async function handleStageUpdate(stage) {
    setBusy(true);
    setLocalError('');
    setLocalSuccess('');
    try {
      await api.put(`/service-requests/${request.id}/tracking`, {
        trackingStage: stage
      });
      setLocalSuccess(`Navigation stage updated to ${stage.replaceAll('_', ' ')}.`);
      onUpdated?.();
    } catch (err) {
      setLocalError(err.response?.data?.message || 'Could not update tracking stage.');
    } finally {
      setBusy(false);
    }
  }

  async function handleVerifyPasskey(e) {
    e.preventDefault();
    setBusy(true);
    setLocalError('');
    setLocalSuccess('');
    try {
      const res = await api.post(`/service-requests/${request.id}/verify-passkey`, {
        passkey: enteredPasskey,
        handoverType
      });
      setLocalSuccess(res.data?.message || 'Passkeys matched! Vehicle handover confirmed.');
      setEnteredPasskey('');
      onNotify?.(res.data?.message || 'Passkey verified.');
      onUpdated?.();
    } catch (err) {
      setLocalError(err.response?.data?.message || 'Passkeys do not match.');
    } finally {
      setBusy(false);
    }
  }

  async function openProofDocument() {
    setLocalError('');
    try {
      const res = await api.get(`/service-requests/${request.id}/proof-document`, {
        responseType: 'blob'
      });
      const url = URL.createObjectURL(res.data);
      setProofPreviewUrl(url);
    } catch {
      setLocalError('No uploaded ID scan attached; verified ID details are shown above.');
    }
  }

  return (
    <div className="pickup-tracker-card">
      <div className="tracker-header">
        <div>
          <p className="eyebrow dark">PICKUP & DROP NAVIGATION</p>
          <h3>
            <Navigation size={18} /> Request #{request.id} Live Route & Handover Security
          </h3>
        </div>
        <div className="tracker-badges">
          {request.pickupRequired && <span className="pill-info">Pickup: {request.pickupAddress}</span>}
          {request.dropRequired && <span className="pill-info">Drop: {request.dropAddress}</span>}
        </div>
      </div>

      {/* STEPPER */}
      <div className="tracking-stepper">
        {TRACKING_STAGES.map((st, idx) => (
          <div
            key={st.key}
            className={`step-node ${idx < stageIdx ? 'done' : ''} ${idx === stageIdx ? 'active' : ''}`}
          >
            <span className="step-dot">{idx < stageIdx ? '✓' : idx + 1}</span>
            <small>{st.label}</small>
          </div>
        ))}
      </div>

      {/* LIVE GPS NAVIGATION MAP + TOOLS */}
      <div className="nav-map-panel">
        <div className="nav-map-toolbar">
          <div className="nav-telemetry">
            <span><Compass size={14} /> GPS: {Number(currentLat).toFixed(4)}, {Number(currentLng).toFixed(4)}</span>
            <span><Truck size={14} /> Stage: <b>{String(request.trackingStage || 'BOOKED').replaceAll('_', ' ')}</b></span>
            {request.etaMinutes > 0 && <span>ETA: <b>{request.etaMinutes} min</b></span>}
          </div>
          <div className="nav-tool-buttons">
            <button
              type="button"
              className={`mini-tab ${mapMode === 'RADAR' ? 'active' : ''}`}
              onClick={() => setMapMode('RADAR')}
            >
              Live Route Radar
            </button>
            <button
              type="button"
              className={`mini-tab ${mapMode === 'OSM' ? 'active' : ''}`}
              onClick={() => setMapMode('OSM')}
            >
              Street Map
            </button>
            <a className="mini-link" href={googleMapsUrl} target="_blank" rel="noreferrer">
              Google Maps <ExternalLink size={12} />
            </a>
            <a className="mini-link" href={appleMapsUrl} target="_blank" rel="noreferrer">
              Apple Maps <ExternalLink size={12} />
            </a>
          </div>
        </div>

        {mapMode === 'RADAR' ? (
          <div className="radar-map">
            <svg viewBox="0 0 400 175" className="radar-svg">
              <defs>
                <linearGradient id="routeGrad" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#38bdf8" />
                  <stop offset="50%" stopColor="#176bd2" />
                  <stop offset="100%" stopColor="#10b981" />
                </linearGradient>
              </defs>
              {/* Dark city grid */}
              <rect width="400" height="175" rx="12" fill="#071726" />
              {[35, 70, 105, 140].map((y) => (
                <line key={y} x1="0" y1={y} x2="400" y2={y} stroke="#132b42" strokeWidth="1" />
              ))}
              {[60, 120, 180, 240, 300, 360].map((x) => (
                <line key={x} x1={x} y1="0" x2={x} y2="175" stroke="#132b42" strokeWidth="1" />
              ))}

              {/* Route curve */}
              <path
                d="M 48 128 Q 200 12 352 128"
                fill="none"
                stroke="#1e3c5a"
                strokeWidth="6"
                strokeDasharray="6 6"
              />
              <path
                d="M 48 128 Q 200 12 352 128"
                fill="none"
                stroke="url(#routeGrad)"
                strokeWidth="3.5"
              />

              {/* Pickup Point */}
              <circle cx="48" cy="128" r="8" fill="#38bdf8" />
              <text x="48" y="150" textAnchor="middle" fill="#cbd5e1" fontSize="9" fontWeight="700">
                PICKUP
              </text>

              {/* Workshop Hub */}
              <circle cx="200" cy="70" r="9" fill="#176bd2" stroke="#fff" strokeWidth="2" />
              <text x="200" y="54" textAnchor="middle" fill="#7eb5ff" fontSize="9" fontWeight="700">
                AUTOSPHERE HUB
              </text>

              {/* Drop Point */}
              <circle cx="352" cy="128" r="8" fill="#10b981" />
              <text x="352" y="150" textAnchor="middle" fill="#cbd5e1" fontSize="9" fontWeight="700">
                DROP POINT
              </text>

              {/* Live Moving Vehicle Pin */}
              <circle cx={navPinX} cy={navPinY} r="13" fill="#f59e0b" opacity="0.25" />
              <circle cx={navPinX} cy={navPinY} r="6.5" fill="#f59e0b" stroke="#fff" strokeWidth="2" />
            </svg>
            <div className="turn-banner">
              <MapPin size={15} />
              <span>{turnInstruction}</span>
            </div>
          </div>
        ) : (
          <div className="osm-wrap">
            <iframe
              title="OpenStreetMap Live Navigation"
              src={osmEmbedUrl}
              className="osm-frame"
            />
            <div className="turn-banner">
              <MapPin size={15} />
              <span>{turnInstruction}</span>
            </div>
          </div>
        )}
      </div>

      {localError && <div className="error-msg">{localError}</div>}
      {localSuccess && <div className="success-msg"><CheckCircle2 size={15} /> {localSuccess}</div>}

      {/* AUTHORIZED PERSON + DUAL PASSKEY VERIFICATION */}
      <div className="handover-grid">
        <div className="auth-person-box">
          <h4><UserCheck size={16} /> Authorized Pickup / Drop Person</h4>
          {request.authorizedPersonName ? (
            <div className="auth-person-details">
              <p><span>Name</span><b>{request.authorizedPersonName}</b></p>
              <p>
                <span>Contact Number</span>
                <a href={`tel:${request.authorizedPersonPhone}`} className="phone-link">
                  <Phone size={13} /> {request.authorizedPersonPhone}
                </a>
              </p>
              <p>
                <span>ID Proof</span>
                <b>{request.authorizedPersonProofType}: {request.authorizedPersonProofNumber}</b>
              </p>
              {request.authorizedPersonProofDoc && (
                <button type="button" className="outline-btn" onClick={openProofDocument}>
                  <FileCheck2 size={14} /> View uploaded ID proof
                </button>
              )}
              {proofPreviewUrl && (
                <div className="proof-preview">
                  <img src={proofPreviewUrl} alt="Authorized Person ID Proof" />
                </div>
              )}
            </div>
          ) : (
            <p className="muted">Admin has not assigned an authorized pickup/drop person yet.</p>
          )}
        </div>

        <div className="passkey-box">
          <h4><KeyRound size={16} /> Dual Passkey Vehicle Handover</h4>

          {request.customerPasskey ? (
            <>
              <div className="passkey-badges">
                <div className="passkey-chip">
                  <small>Your Customer Passkey</small>
                  <strong>{request.customerPasskey}</strong>
                </div>
                {isTeam && (
                  <div className="passkey-chip driver">
                    <small>Authorized Person Passkey</small>
                    <strong>{request.driverPasskey}</strong>
                  </div>
                )}
              </div>

              <div className="handover-status-row">
                <span className={request.pickupPasskeyVerified ? 'verify-ok' : 'verify-wait'}>
                  {request.pickupPasskeyVerified ? <ShieldCheck size={14} /> : <ShieldAlert size={14} />}
                  Pickup: {request.pickupPasskeyVerified ? 'Passkeys Matched & Verified' : 'Awaiting Match'}
                </span>
                {request.dropRequired && (
                  <span className={request.dropPasskeyVerified ? 'verify-ok' : 'verify-wait'}>
                    {request.dropPasskeyVerified ? <ShieldCheck size={14} /> : <ShieldAlert size={14} />}
                    Drop: {request.dropPasskeyVerified ? 'Passkeys Matched & Delivered' : 'Awaiting Match'}
                  </span>
                )}
              </div>

              {(!request.pickupPasskeyVerified || (request.dropRequired && !request.dropPasskeyVerified)) && (
                <form onSubmit={handleVerifyPasskey} className="passkey-verify-form">
                  <p className="muted">
                    Ask the pickup/drop person for their passkey. Enter it below—hand over your vehicle only if both passkeys match.
                  </p>
                  <div className="passkey-input-row">
                    <select value={handoverType} onChange={(e) => setHandoverType(e.target.value)}>
                      <option value="PICKUP">Pickup Handover</option>
                      {request.dropRequired && <option value="DROP">Drop Delivery</option>}
                    </select>
                    <input
                      required
                      placeholder="Enter authorized person passkey"
                      value={enteredPasskey}
                      onChange={(e) => setEnteredPasskey(e.target.value)}
                    />
                    <button type="submit" className="btn-primary" disabled={busy}>
                      Match & Verify
                    </button>
                  </div>
                </form>
              )}
            </>
          ) : (
            <div className="passkey-pending-box">
              <p className="muted">
                <strong>Waiting for Admin Dispatch:</strong> Your passkey is generated by Admin when an authorized pickup/drop driver is assigned. Once issued, your Customer Passkey appears right here and in your Notifications bell.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* ADMIN / SERVICE DISPATCH CONTROLS */}
      {isTeam && (
        <div className="team-dispatch-panel">
          <form onSubmit={handleAssign} className="dispatch-form">
            <h4>Assign Authorized Person & Issue Passkeys</h4>
            <div className="form-grid">
              <label>
                Authorized Person Name
                <input
                  required
                  value={assignForm.authorizedPersonName}
                  onChange={(e) => setAssignForm({ ...assignForm, authorizedPersonName: e.target.value })}
                  placeholder="e.g. Karthik Rao"
                />
              </label>
              <label>
                Contact Number
                <input
                  required
                  value={assignForm.authorizedPersonPhone}
                  onChange={(e) => setAssignForm({ ...assignForm, authorizedPersonPhone: e.target.value })}
                  placeholder="e.g. +91 98765 43210"
                />
              </label>
              <label>
                ID Proof Type
                <select
                  value={assignForm.authorizedPersonProofType}
                  onChange={(e) => setAssignForm({ ...assignForm, authorizedPersonProofType: e.target.value })}
                >
                  <option>Driving License</option>
                  <option>Aadhaar ID</option>
                  <option>AutoSphere Staff Badge</option>
                  <option>Passport</option>
                </select>
              </label>
              <label>
                ID Proof Number
                <input
                  required
                  value={assignForm.authorizedPersonProofNumber}
                  onChange={(e) => setAssignForm({ ...assignForm, authorizedPersonProofNumber: e.target.value })}
                  placeholder="e.g. KA01-20210045891"
                />
              </label>
              <label>
                Customer Passkey (leave blank to auto-generate)
                <div style={{ display: 'flex', gap: 6 }}>
                  <input
                    value={assignForm.customerPasskey}
                    onChange={(e) => setAssignForm({ ...assignForm, customerPasskey: e.target.value })}
                    placeholder="6-digit passkey"
                  />
                  <button
                    type="button"
                    className="outline-btn"
                    onClick={() => {
                      const code = String(Math.floor(100000 + Math.random() * 900000));
                      setAssignForm((prev) => ({
                        ...prev,
                        customerPasskey: code,
                        driverPasskey: code
                      }));
                    }}
                  >
                    Generate
                  </button>
                </div>
              </label>
              <label>
                Authorized Person Passkey (matches customer)
                <input
                  value={assignForm.driverPasskey}
                  onChange={(e) => setAssignForm({ ...assignForm, driverPasskey: e.target.value })}
                  placeholder="Matches customer passkey"
                />
              </label>
              <label className="wide">
                Upload ID Proof Scan (optional image/PDF)
                <input
                  type="file"
                  accept=".png,.jpg,.jpeg,.pdf,.webp"
                  onChange={(e) => setProofFile(e.target.files?.[0] || null)}
                />
              </label>
            </div>
            <button type="submit" className="btn-primary" disabled={busy}>
              <Upload size={15} /> Save Driver Proof & Issue Passkeys
            </button>
          </form>

          <div className="stage-controls">
            <h4>Update Live GPS Navigation Stage</h4>
            <div className="stage-btn-grid">
              {TRACKING_STAGES.map((st) => (
                <button
                  type="button"
                  key={st.key}
                  className={request.trackingStage === st.key ? 'btn-primary' : 'outline-btn'}
                  disabled={busy}
                  onClick={() => handleStageUpdate(st.key)}
                >
                  {st.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
