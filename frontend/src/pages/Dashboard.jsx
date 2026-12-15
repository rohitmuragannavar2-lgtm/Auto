import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bell, CarFront, Wrench, CalendarDays, Users, Plus, RefreshCw,
  Clock3, FileText, ClipboardList, UserRound, Trash2, Edit3,
  CheckCircle2, Upload, Download, TestTube2, LayoutDashboard,
  LogOut, Navigation, ShieldCheck, PackageCheck
} from 'lucide-react';

import api from '../services/api';
import BillingCenter from '../components/BillingCenter';
import ServiceCharts from '../components/ServiceCharts';
import PartsCatalogSelector from '../components/PartsCatalogSelector';
import PickupNavigationTracker from '../components/PickupNavigationTracker';
import WarrantyCenter from '../components/WarrantyCenter';
import { useAuth } from '../context/AuthContext';

const emptyVehicle = {
  make: '',
  modelName: '',
  modelYear: new Date().getFullYear(),
  registrationNumber: '',
  vin: '',
  purchaseDate: '',
  colour: '',
  fuelType: 'Petrol',
  transmission: 'Manual',
  mileageKm: 0,
  nextServiceDate: '',
  warrantyStatus: 'Unknown'
};

const services = [
  'General service', 'Oil change', 'Brake inspection',
  'Tyre and alignment', 'Engine diagnosis', 'AC service',
  'Battery check', 'Body repair', 'Other'
];

const tabsOwner = [
  ['overview', 'Overview', LayoutDashboard],
  ['vehicles', 'My vehicles', CarFront],
  ['requests', 'Service & parts', Wrench],
  ['tracking', 'Pickup & tracking', Navigation],
  ['warranty', 'Warranty & claims', ShieldCheck],
  ['appointments', 'Appointments', CalendarDays],
  ['history', 'Service history', ClipboardList],
  ['documents', 'Documents', FileText],
  ['test-drives', 'Test drives', TestTube2],
  ['profile', 'My profile', UserRound],
  ['bills', 'Bills & notifications', FileText]
];

const tabsAdmin = [
  ['overview', 'Overview', LayoutDashboard],
  ['owners', 'Owners', Users],
  ['vehicles', 'Vehicles', CarFront],
  ['requests', 'Service requests', Wrench],
  ['tracking', 'Pickup dispatch', Navigation],
  ['warranty', 'Warranty claims', ShieldCheck],
  ['appointments', 'Appointments', CalendarDays],
  ['history', 'Service records', ClipboardList],
  ['documents', 'Documents', FileText],
  ['test-drives', 'Test drives', TestTube2],
  ['billing', 'Billing & notifications', FileText]
];

const tabsService = [
  ['overview', 'Overview', LayoutDashboard],
  ['vehicles', 'All vehicles', CarFront],
  ['requests', 'Service requests', Wrench],
  ['tracking', 'Pickup & tracking', Navigation],
  ['warranty', 'Part warranties', ShieldCheck],
  ['history', 'Service records', ClipboardList],
  ['notifications', 'Notifications', Bell]
];

export default function Dashboard({
  admin = false,
  service = false
}) {
  const { user, logout } = useAuth();
  const nav = useNavigate();

  const isAdmin = admin || user?.role === 'ADMIN';
  const isService = !isAdmin && (service || user?.role === 'SERVICE');
  const isOwner = !isAdmin && !isService;

  const [t, setT] = useState('overview');
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const [vehicles, setVehicles] = useState([]);
  const [requests, setRequests] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [owners, setOwners] = useState([]);
  const [records, setRecords] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [testDrives, setTestDrives] = useState([]);
  const [stats, setStats] = useState({});
  const [analytics, setAnalytics] = useState(null);
  const [catalog, setCatalog] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [showBellMenu, setShowBellMenu] = useState(false);

  const [selectedRequest, setSelectedRequest] = useState(null);
  const [requestItems, setRequestItems] = useState([]);
  const [loadingItems, setLoadingItems] = useState(false);
  const [staffSelectedParts, setStaffSelectedParts] = useState([]);
  const [prefillBilling, setPrefillBilling] = useState(null);

  const [showVehicle, setShowVehicle] = useState(false);
  const [editVehicle, setEditVehicle] = useState(null);
  const [vform, setVform] = useState(emptyVehicle);

  const [rform, setRform] = useState({
    vehicleId: '',
    serviceType: services[0],
    description: '',
    preferredDate: '',
    pickupRequired: false,
    dropRequired: false,
    pickupAddress: '',
    dropAddress: ''
  });
  const [selectedParts, setSelectedParts] = useState([]);

  const [aform, setAform] = useState({
    vehicleId: '',
    appointmentDate: '',
    appointmentTime: '10:00',
    serviceType: services[0],
    pickupRequired: true,
    dropRequired: true,
    pickupAddress: '',
    dropAddress: ''
  });

  const [quickPickupForm, setQuickPickupForm] = useState({
    vehicleId: '',
    serviceType: services[0],
    preferredDate: new Date().toISOString().slice(0, 10),
    pickupRequired: true,
    dropRequired: true,
    pickupAddress: '',
    dropAddress: ''
  });
  const [showQuickPickup, setShowQuickPickup] = useState(false);

  const [pform, setPform] = useState({
    name: user?.name || '',
    phone: user?.phone || ''
  });

  const [recordForm, setRecordForm] = useState({
    vehicleId: '',
    serviceDate: '',
    description: '',
    maintenanceDetails: '',
    partsReplaced: '',
    remarks: '',
    status: 'COMPLETED'
  });

  const [docFile, setDocFile] = useState(null);
  const [docVehicle, setDocVehicle] = useState('');
  const [docType, setDocType] = useState('INSURANCE');
  const [listSearch, setListSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [selectedOwner, setSelectedOwner] = useState(null);

  const routeTabs = isAdmin
    ? tabsAdmin
    : isService
      ? tabsService
      : tabsOwner;

  async function loadNotifications() {
    try {
      const res = await api.get('/notifications');
      setNotifications(res.data || []);
    } catch {
      // ignore background notification error
    }
  }

  async function load() {
    setLoading(true);
    setError('');

    try {
      const [v, r] = await Promise.all([
        api.get(isAdmin ? '/admin/vehicles' : '/vehicles'),
        api.get(isAdmin ? '/admin/service-requests' : '/service-requests')
      ]);

      setVehicles(v.data || []);
      const reqList = r.data || [];
      setRequests(reqList);

      if (selectedRequest) {
        const refreshed = reqList.find((x) => x.id === selectedRequest.id);
        if (refreshed) setSelectedRequest(refreshed);
      }

      if (isAdmin || isOwner) {
        const a = await api.get(
          isAdmin ? '/admin/appointments' : '/appointments'
        );
        setAppointments(a.data || []);
      } else {
        setAppointments([]);
      }

      const extras = await Promise.allSettled([
        isAdmin ? api.get('/admin/owners') : Promise.resolve({ data: [] }),
        api.get(isAdmin ? '/admin/service-records' : '/service-records'),
        isAdmin || isOwner
          ? api.get(isAdmin ? '/admin/documents' : '/documents')
          : Promise.resolve({ data: [] }),
        isAdmin || isOwner
          ? api.get(isAdmin ? '/admin/test-drives' : '/test-drives')
          : Promise.resolve({ data: [] }),
        isAdmin
          ? api.get('/admin/dashboard')
          : isOwner
            ? api.get('/owners/me')
            : Promise.resolve({ data: null }),
        api.get('/analytics/charts'),
        api.get('/catalog'),
        api.get('/notifications')
      ]);

      setOwners(extras[0].status === 'fulfilled' ? extras[0].value.data || [] : []);
      setRecords(extras[1].status === 'fulfilled' ? extras[1].value.data || [] : []);
      setDocuments(extras[2].status === 'fulfilled' ? extras[2].value.data || [] : []);
      setTestDrives(extras[3].status === 'fulfilled' ? extras[3].value.data || [] : []);

      if (extras[4].status === 'fulfilled' && extras[4].value.data) {
        if (isAdmin) {
          setStats(extras[4].value.data);
        } else if (isOwner) {
          setPform({
            name: extras[4].value.data.name || user?.name || '',
            phone: extras[4].value.data.phone || ''
          });
        }
      }

      if (extras[5].status === 'fulfilled') setAnalytics(extras[5].value.data);
      if (extras[6].status === 'fulfilled') setCatalog(extras[6].value.data || []);
      if (extras[7].status === 'fulfilled') setNotifications(extras[7].value.data || []);
    } catch (e) {
      setError(
        e.response?.data?.message ||
        'Could not load dashboard. Check backend connection.'
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [admin, service, user?.role]);

  async function openRequestDetail(req) {
    setSelectedRequest(req);
    setStaffSelectedParts([]);
    setLoadingItems(true);
    try {
      const res = await api.get(`/service-requests/${req.id}/items`);
      setRequestItems(res.data || []);
    } catch {
      setRequestItems([]);
    } finally {
      setLoadingItems(false);
    }
  }

  async function addPartsToExistingRequest(requestId) {
    if (!staffSelectedParts.length) return;
    setError('');
    try {
      await api.post(`/service-requests/${requestId}/items`, {
        items: staffSelectedParts.map((p) => ({
          catalogItemId: p.catalogItemId,
          quantity: p.quantity
        }))
      });
      setMsg('Selected parts added with prices included automatically.');
      setStaffSelectedParts([]);
      await openRequestDetail(selectedRequest);
      await load();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not add parts to request.');
    }
  }

  async function sendToAdminForBilling(requestId, markCompleted = true) {
    setError('');
    try {
      const res = await api.post(`/service-requests/${requestId}/submit-to-admin`, {
        markCompleted
      });
      setMsg(res.data?.message || 'Parts and service data sent to Admin.');
      await openRequestDetail(selectedRequest);
      await load();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not submit data to Admin.');
    }
  }

  async function attachPart(requestId, itemId) {
    setError('');
    try {
      const res = await api.put(`/service-requests/${requestId}/items/${itemId}/attach`);
      setMsg(res.data?.message || 'Part installed and warranty activated.');
      await openRequestDetail(selectedRequest);
      await load();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not install part.');
    }
  }

  async function markNotificationRead(id) {
    try {
      await api.put(`/notifications/${id}/read`);
      await loadNotifications();
    } catch {
      // ignore
    }
  }

  async function act(fn, success) {
    setError('');

    try {
      await fn();
      setMsg(success);
      setShowVehicle(false);
      setEditVehicle(null);
      setVform(emptyVehicle);
      await load();
    } catch (e) {
      setError(
        e.response?.data?.message ||
        e.response?.data ||
        'The action failed. Please try again.'
      );
    }
  }

  const stat = (label, val, Icon) => (
    <div className="stat-card">
      <span>{label}</span>
      <strong>{val ?? 0}</strong>
      <Icon />
    </div>
  );

  const status = value => (
    <span className={`status ${String(value || '').toLowerCase()}`}>
      {String(value || 'PENDING').replaceAll('_', ' ')}
    </span>
  );

  const vehicleName = id => {
    const v = vehicles.find(x => x.id === id);
    return v
      ? `${v.make} ${v.modelName} (${v.registrationNumber})`
      : `Vehicle #${id}`;
  };

  function openVehicle(vehicle) {
    if (isService) return;

    setEditVehicle(vehicle || null);
    setVform(vehicle ? { ...emptyVehicle, ...vehicle } : emptyVehicle);
    setShowVehicle(true);
  }

  async function saveVehicle(e) {
    e.preventDefault();

    await act(
      () => editVehicle
        ? api.put(`/vehicles/${editVehicle.id}`, vform)
        : api.post('/vehicles', vform),
      editVehicle ? 'Vehicle updated.' : 'Vehicle added.'
    );
  }

  async function submitServiceRequest(e) {
    e.preventDefault();
    const payload = {
      vehicleId: Number(rform.vehicleId),
      serviceType: rform.serviceType,
      description: rform.description,
      preferredDate: rform.preferredDate || null,
      pickupRequired: rform.pickupRequired,
      dropRequired: rform.dropRequired,
      pickupAddress: rform.pickupRequired ? rform.pickupAddress : null,
      dropAddress: rform.dropRequired ? (rform.dropAddress || rform.pickupAddress) : null,
      selectedItems: selectedParts.map((p) => ({
        catalogItemId: p.catalogItemId,
        quantity: p.quantity
      }))
    };

    await act(async () => {
      await api.post('/service-requests', payload);
      setRform({
        vehicleId: '',
        serviceType: services[0],
        description: '',
        preferredDate: '',
        pickupRequired: false,
        dropRequired: false,
        pickupAddress: '',
        dropAddress: ''
      });
      setSelectedParts([]);
    }, 'Service request submitted with selected parts and tracking.');
  }

  async function submitQuickPickup(e) {
    e.preventDefault();
    await act(async () => {
      await api.post('/service-requests', {
        vehicleId: Number(quickPickupForm.vehicleId),
        serviceType: quickPickupForm.serviceType,
        description: 'Doorstep Pickup & Drop Service Booking',
        preferredDate: quickPickupForm.preferredDate || null,
        pickupRequired: quickPickupForm.pickupRequired,
        dropRequired: quickPickupForm.dropRequired,
        pickupAddress: quickPickupForm.pickupRequired ? quickPickupForm.pickupAddress : null,
        dropAddress: quickPickupForm.dropRequired ? (quickPickupForm.dropAddress || quickPickupForm.pickupAddress) : null,
        selectedItems: []
      });
      setShowQuickPickup(false);
      setQuickPickupForm({
        vehicleId: '',
        serviceType: services[0],
        preferredDate: new Date().toISOString().slice(0, 10),
        pickupRequired: true,
        dropRequired: true,
        pickupAddress: '',
        dropAddress: ''
      });
    }, 'Pickup & drop booked! Admin will assign your authorized person and issue your passkey.');
  }

  async function submitAppointment(e) {
    e.preventDefault();
    await act(async () => {
      await api.post('/appointments', {
        vehicleId: Number(aform.vehicleId),
        appointmentDate: aform.appointmentDate,
        appointmentTime: aform.appointmentTime,
        serviceType: aform.serviceType,
        pickupRequired: aform.pickupRequired,
        dropRequired: aform.dropRequired,
        pickupAddress: aform.pickupRequired ? aform.pickupAddress : null,
        dropAddress: aform.dropRequired ? (aform.dropAddress || aform.pickupAddress) : null
      });
      setAform({
        vehicleId: '',
        appointmentDate: '',
        appointmentTime: '10:00',
        serviceType: services[0],
        pickupRequired: true,
        dropRequired: true,
        pickupAddress: '',
        dropAddress: ''
      });
    }, aform.pickupRequired || aform.dropRequired
      ? 'Appointment & pickup/drop booked! Track live status & passkey below.'
      : 'Appointment request submitted.');
  }

  async function uploadDocument(e) {
    e.preventDefault();
    if (!docFile) return;

    const fd = new FormData();
    fd.append('file', docFile);
    fd.append('vehicleId', docVehicle);
    fd.append('documentType', docType);

    await act(
      () => api.post('/documents', fd, {
        headers: { 'Content-Type': 'multipart/form-data' }
      }),
      'Document uploaded.'
    );

    setDocFile(null);
  }

  async function downloadDocument(d) {
    try {
      const res = await api.get(`/documents/${d.id}/download`, {
        responseType: 'blob'
      });

      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');

      a.href = url;
      a.download = d.originalFilename;
      a.click();

      URL.revokeObjectURL(url);
    } catch {
      setError('Could not download this document.');
    }
  }

  function table(headers, rows) {
    return (
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              {headers.map(h => <th key={h}>{h}</th>)}
            </tr>
          </thead>
          <tbody>{rows}</tbody>
        </table>
      </div>
    );
  }

  async function updateServiceRequest(id, newStatus) {
    await act(
      () => api.put(
        `/service-requests/service/${id}/status`,
        { status: newStatus }
      ),
      `Service request #${id} updated.`
    );
  }

  async function saveServiceRecord(e) {
    e.preventDefault();

    await act(
      () => api.post('/service-records/service', recordForm),
      'Service record created.'
    );

    setRecordForm({
      vehicleId: '',
      serviceDate: '',
      description: '',
      maintenanceDetails: '',
      partsReplaced: '',
      remarks: '',
      status: 'COMPLETED'
    });
  }

  const unreadCount = notifications.filter((n) => !n.readAt).length;
  const pickupRequests = requests.filter((r) => r.pickupRequired || r.dropRequired);

  return (
    <main className="workspace">
      <aside className="side-nav">
        <div className="side-brand">
          AUTOSPHERE <span>PORTAL</span>
        </div>

        <p className="side-label">
          {isAdmin
            ? 'ADMINISTRATION'
            : isService
              ? 'SERVICE WORKSHOP'
              : 'OWNER SPACE'}
        </p>

        {routeTabs.map(([id, label, Icon]) => (
          <button
            key={id}
            className={t === id ? 'side-link active' : 'side-link'}
            onClick={() => setT(id)}
          >
            <Icon size={17} />
            {label}
          </button>
        ))}

        <div className="side-bottom">
          <span>{user?.name}</span>
          <small>{user?.email}</small>
          <button
            className="side-link"
            onClick={() => {
              logout();
              nav('/');
            }}
          >
            <LogOut size={16} /> Sign out
          </button>
        </div>
      </aside>

      <section className="workspace-main">
        <div className="workspace-top">
          <div>
            <p className="eyebrow dark">
              {isAdmin
                ? 'CONTROL CENTRE'
                : isService
                  ? 'SERVICE WORKSHOP'
                  : 'YOUR AUTOSPHERE'}
            </p>

            <h1>
              {t === 'overview'
                ? isAdmin
                  ? 'Operations overview'
                  : isService
                    ? `Welcome, ${user?.name?.split(' ')[0] || 'Staff'}.`
                    : `Welcome, ${user?.name?.split(' ')[0] || 'Driver'}.`
                : routeTabs.find(x => x[0] === t)?.[1]}
            </h1>

            <p className="muted">
              {isAdmin
                ? 'Manage customers, pickup dispatch, parts warranties, and billing.'
                : isService
                  ? 'Manage workshop requests, part installations, and pickup tracking.'
                  : 'Book services, track vehicle pickup/drop, manage warranties & invoices.'}
            </p>
          </div>

          <div className="top-actions-bar">
            <div className="bell-wrap">
              <button
                type="button"
                className="outline-btn bell-btn"
                onClick={() => setShowBellMenu(!showBellMenu)}
              >
                <Bell size={15} />
                Notifications
                {unreadCount > 0 && <span className="bell-badge">{unreadCount}</span>}
              </button>

              {showBellMenu && (
                <div className="bell-dropdown">
                  <div className="bell-dropdown-head">
                    <b>Recent Notifications ({unreadCount} unread)</b>
                    <button
                      type="button"
                      className="text-btn"
                      onClick={() => {
                        setShowBellMenu(false);
                        setT(isAdmin ? 'billing' : isService ? 'notifications' : 'bills');
                      }}
                    >
                      View all
                    </button>
                  </div>
                  {notifications.length === 0 ? (
                    <p className="muted" style={{ padding: 12 }}>No notifications yet.</p>
                  ) : (
                    notifications.slice(0, 6).map((n) => (
                      <div key={n.id} className={`bell-item ${n.readAt ? 'read' : 'unread'}`}>
                        <b>{n.title}</b>
                        <p>{n.message}</p>
                        {!n.readAt && (
                          <button
                            type="button"
                            className="text-btn"
                            onClick={() => markNotificationRead(n.id)}
                          >
                            Mark read
                          </button>
                        )}
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>

            <button className="outline-btn" onClick={load}>
              <RefreshCw size={15} /> Refresh
            </button>
          </div>
        </div>

        {msg && (
          <div className="success-msg" onClick={() => setMsg('')}>
            <CheckCircle2 size={16} /> {msg}
            <button>×</button>
          </div>
        )}

        {error && (
          <div className="error-msg" onClick={() => setError('')}>
            {String(error)}
            <button>×</button>
          </div>
        )}

        {loading ? (
          <div className="loading">Loading your workspace…</div>
        ) : (
          <>
            {t === 'bills' && isOwner && <BillingCenter onNotify={loadNotifications} />}
            {t === 'billing' && isAdmin && <BillingCenter admin prefillBilling={prefillBilling} onNotify={loadNotifications} />}
            {t === 'notifications' && isService && <BillingCenter service onNotify={loadNotifications} />}

            {t === 'warranty' && (
              <WarrantyCenter admin={isAdmin} service={isService} onNotify={loadNotifications} />
            )}

            {/* PICKUP & DROP LIVE TRACKING TAB */}
            {t === 'tracking' && (
              <>
                <div className="panel-heading">
                  <div>
                    <p className="eyebrow dark">LIVE VEHICLE LOGISTICS</p>
                    <h2>Pickup & drop navigation & passkey security</h2>
                  </div>
                  {isOwner && pickupRequests.length > 0 && (
                    <button
                      type="button"
                      className="btn-primary"
                      onClick={() => setShowQuickPickup(!showQuickPickup)}
                    >
                      <Plus size={16} /> {showQuickPickup ? 'Hide booking form' : 'Book pickup & drop'}
                    </button>
                  )}
                </div>

                <div className="pickup-howto-banner">
                  <div>
                    <b>1. Book Pickup / Drop</b>
                    <small>Select Pickup or Drop and enter your address below (or inside Appointments / Service booking).</small>
                  </div>
                  <div>
                    <b>2. Receive Driver & Passkey</b>
                    <small>Admin assigns the authorized person (name, phone, ID proof) and sends your 6-digit Customer Passkey here & in Notifications.</small>
                  </div>
                  <div>
                    <b>3. Match Passkey & Handover</b>
                    <small>Ask the pickup/drop person for their passkey. Enter it to verify both match before handing over your vehicle.</small>
                  </div>
                </div>

                {isOwner && (pickupRequests.length === 0 || showQuickPickup) && (
                  <form className="form-panel" onSubmit={submitQuickPickup}>
                    <h3>Book vehicle pickup & drop</h3>
                    <div className="form-grid">
                      <label>
                        Vehicle
                        <select
                          required
                          value={quickPickupForm.vehicleId}
                          onChange={(e) => setQuickPickupForm({ ...quickPickupForm, vehicleId: e.target.value })}
                        >
                          <option value="">Select vehicle</option>
                          {vehicles.map((v) => (
                            <option key={v.id} value={v.id}>{vehicleName(v.id)}</option>
                          ))}
                        </select>
                      </label>

                      <label>
                        Service type
                        <select
                          value={quickPickupForm.serviceType}
                          onChange={(e) => setQuickPickupForm({ ...quickPickupForm, serviceType: e.target.value })}
                        >
                          {services.map((x) => <option key={x}>{x}</option>)}
                        </select>
                      </label>

                      <label>
                        Preferred date
                        <input
                          type="date"
                          required
                          min={new Date().toISOString().slice(0, 10)}
                          value={quickPickupForm.preferredDate}
                          onChange={(e) => setQuickPickupForm({ ...quickPickupForm, preferredDate: e.target.value })}
                        />
                      </label>

                      <div className="pickup-booking-box wide">
                        <div className="pickup-toggles">
                          <label className="checkbox-pill">
                            <input
                              type="checkbox"
                              checked={quickPickupForm.pickupRequired}
                              onChange={(e) => setQuickPickupForm({ ...quickPickupForm, pickupRequired: e.target.checked })}
                            />
                            <span>Vehicle Pickup (Live GPS + Passkey)</span>
                          </label>
                          <label className="checkbox-pill">
                            <input
                              type="checkbox"
                              checked={quickPickupForm.dropRequired}
                              onChange={(e) => setQuickPickupForm({ ...quickPickupForm, dropRequired: e.target.checked })}
                            />
                            <span>Vehicle Drop After Service</span>
                          </label>
                        </div>

                        <div className="form-grid" style={{ marginTop: 12 }}>
                          {quickPickupForm.pickupRequired && (
                            <label>
                              Pickup Address
                              <input
                                required
                                value={quickPickupForm.pickupAddress}
                                onChange={(e) => setQuickPickupForm({ ...quickPickupForm, pickupAddress: e.target.value })}
                                placeholder="Flat / Street / Landmark for vehicle pickup"
                              />
                            </label>
                          )}
                          {quickPickupForm.dropRequired && (
                            <label>
                              Drop Address
                              <input
                                required
                                value={quickPickupForm.dropAddress}
                                onChange={(e) => setQuickPickupForm({ ...quickPickupForm, dropAddress: e.target.value })}
                                placeholder="Address for vehicle drop delivery"
                              />
                            </label>
                          )}
                        </div>
                      </div>
                    </div>

                    <button
                      type="submit"
                      className="btn-primary"
                      disabled={!vehicles.length || (!quickPickupForm.pickupRequired && !quickPickupForm.dropRequired)}
                    >
                      Confirm Pickup & Drop Booking
                    </button>
                    {!vehicles.length && (
                      <p className="muted" style={{ marginTop: 8 }}>
                        Add a vehicle in My vehicles first to book pickup & drop.
                      </p>
                    )}
                  </form>
                )}

                {pickupRequests.length === 0 ? (
                  !isOwner && (
                    <div className="empty">
                      <Navigation />
                      <b>No pickup or drop bookings yet</b>
                      <span>Customer bookings with Pickup or Drop enabled will appear here for dispatch and passkey assignment.</span>
                    </div>
                  )
                ) : (
                  pickupRequests.map((req) => (
                    <PickupNavigationTracker
                      key={req.id}
                      request={req}
                      role={user?.role}
                      onUpdated={load}
                      onNotify={(text) => {
                        setMsg(text);
                        loadNotifications();
                      }}
                    />
                  ))
                )}
              </>
            )}

            {/* OVERVIEW */}
            {t === 'overview' && (
              <>
                <div className="stats-grid">
                  {isAdmin ? (
                    <>
                      {stat('Registered owners', stats.owners ?? owners.length, Users)}
                      {stat('Total vehicles', stats.vehicles ?? vehicles.length, CarFront)}
                      {stat('Service requests', stats.serviceRequests ?? requests.length, Wrench)}
                      {stat('Pending requests', stats.pendingRequests ?? requests.filter(x => x.status === 'PENDING').length, Clock3)}
                      {stat('Approved requests', stats.approvedRequests ?? requests.filter(x => x.status === 'APPROVED').length, CheckCircle2)}
                      {stat('Pickup/drop active', pickupRequests.length, Navigation)}
                      {stat('Completed services', stats.completedServices ?? requests.filter(x => x.status === 'COMPLETED').length, CheckCircle2)}
                      {stat('Test-drive bookings', testDrives.length, TestTube2)}
                    </>
                  ) : isService ? (
                    <>
                      {stat('Total vehicles', vehicles.length, CarFront)}
                      {stat('Total requests', requests.length, Wrench)}
                      {stat('Pending requests', requests.filter(x => x.status === 'PENDING').length, Clock3)}
                      {stat('In service', requests.filter(x => x.status === 'IN_SERVICE').length, ClipboardList)}
                      {stat('Pickup/drop jobs', pickupRequests.length, Navigation)}
                      {stat('Service records', records.length, FileText)}
                    </>
                  ) : (
                    <>
                      {stat('My vehicles', vehicles.length, CarFront)}
                      {stat('Service requests', requests.length, Wrench)}
                      {stat('Active pickups', pickupRequests.length, Navigation)}
                      {stat('Unread alerts', unreadCount, Bell)}
                    </>
                  )}
                </div>

                {/* 3 SERVICE OVERVIEW GRAPH CHARTS */}
                <ServiceCharts analytics={analytics} requests={requests} />

                {isOwner && (
                  <div className="quick-actions">
                    <button onClick={() => openVehicle()}>
                      <Plus /> Add vehicle
                    </button>
                    <button onClick={() => setT('requests')}>
                      <Wrench /> Book service & parts
                    </button>
                    <button onClick={() => setT('tracking')}>
                      <Navigation /> Track pickup/drop
                    </button>
                    <button onClick={() => setT('warranty')}>
                      <ShieldCheck /> Warranty claims
                    </button>
                  </div>
                )}

                <div className="dashboard-columns">
                  <section className="data-panel">
                    <div className="panel-heading">
                      <div>
                        <p className="eyebrow dark">GARAGE</p>
                        <h2>{isOwner ? 'My vehicles' : 'Recent vehicles'}</h2>
                      </div>
                      <button className="text-btn" onClick={() => setT('vehicles')}>
                        View all
                      </button>
                    </div>

                    {vehicles.length ? table(
                      ['Vehicle', 'Registration', 'Fuel', 'Mileage'],
                      vehicles.slice(0, 5).map(v => (
                        <tr key={v.id}>
                          <td>
                            <b>{v.make} {v.modelName}</b>
                            <small>{v.modelYear || '—'}</small>
                          </td>
                          <td>{v.registrationNumber}</td>
                          <td>{v.fuelType || '—'}</td>
                          <td>{v.mileageKm || 0} km</td>
                        </tr>
                      ))
                    ) : (
                      <div className="empty">
                        <CarFront />
                        <b>No vehicles yet</b>
                      </div>
                    )}
                  </section>

                  <section className="data-panel">
                    <div className="panel-heading">
                      <div>
                        <p className="eyebrow dark">WORKSHOP</p>
                        <h2>Latest service requests</h2>
                      </div>
                      <button className="text-btn" onClick={() => setT('requests')}>
                        View all
                      </button>
                    </div>

                    {requests.length ? table(
                      ['Request', 'Vehicle', 'Service', 'Status'],
                      requests.slice(0, 5).map(r => (
                        <tr key={r.id}>
                          <td>#{r.id}</td>
                          <td>{vehicleName(r.vehicleId)}</td>
                          <td>{r.serviceType}</td>
                          <td>{status(r.status)}</td>
                        </tr>
                      ))
                    ) : (
                      <div className="empty">
                        <Wrench />
                        <b>No service requests</b>
                      </div>
                    )}
                  </section>
                </div>
              </>
            )}

            {/* VEHICLES */}
            {t === 'vehicles' && (
              <>
                <div className="panel-heading">
                  <h2>{isOwner ? 'My vehicle garage' : 'All vehicles'}</h2>
                  <div className="panel-tools">
                    <input
                      className="table-search"
                      placeholder="Search registration / make"
                      value={listSearch}
                      onChange={e => setListSearch(e.target.value)}
                    />
                    {isOwner && (
                      <button className="btn-primary" onClick={() => openVehicle()}>
                        <Plus size={16} /> Add vehicle
                      </button>
                    )}
                  </div>
                </div>

                {table(
                  isAdmin
                    ? ['Vehicle', 'Owner', 'Registration', 'VIN', 'Purchase date', 'Fuel / transmission', 'Mileage']
                    : ['Vehicle', 'Registration', 'VIN', 'Purchase date', 'Fuel / transmission', 'Mileage', 'Actions'],
                  vehicles
                    .filter(v =>
                      `${v.make} ${v.modelName} ${v.registrationNumber} ${v.vin || ''}`
                        .toLowerCase()
                        .includes(listSearch.toLowerCase())
                    )
                    .map(v => (
                      <tr key={v.id}>
                        <td>
                          <b>{v.make} {v.modelName}</b>
                          <small>{v.modelYear || ''} · {v.colour || ''}</small>
                        </td>

                        {isAdmin && (
                          <td>
                            {owners.find(o => o.id === v.ownerId)?.name || `Owner #${v.ownerId}`}
                          </td>
                        )}

                        <td>{v.registrationNumber}</td>
                        <td>{v.vin || '—'}</td>
                        <td>{v.purchaseDate || '—'}</td>
                        <td>{v.fuelType || '—'} / {v.transmission || '—'}</td>
                        <td>{v.mileageKm || 0} km</td>

                        {isOwner && (
                          <td>
                            <button className="icon-btn" onClick={() => openVehicle(v)}>
                              <Edit3 size={15} />
                            </button>
                            <button
                              className="icon-btn danger"
                              onClick={() =>
                                confirm('Delete this vehicle?') &&
                                act(() => api.delete(`/vehicles/${v.id}`), 'Vehicle deleted.')
                              }
                            >
                              <Trash2 size={15} />
                            </button>
                          </td>
                        )}
                      </tr>
                    ))
                )}
              </>
            )}

            {/* SERVICE REQUESTS + VISUAL PARTS + PICKUP/DROP BOOKING */}
            {t === 'requests' && (
              <>
                <div className="panel-heading">
                  <h2>
                    {isAdmin
                      ? 'All service requests'
                      : isService
                        ? 'Workshop service requests'
                        : 'Service booking & parts catalog'}
                  </h2>

                  <div className="panel-tools">
                    {(isAdmin || isService) && (
                      <select
                        className="table-search"
                        value={statusFilter}
                        onChange={e => setStatusFilter(e.target.value)}
                      >
                        <option value="ALL">All statuses</option>
                        {['PENDING', 'APPROVED', 'IN_SERVICE', 'COMPLETED', 'REJECTED', 'CANCELLED'].map(s => (
                          <option key={s}>{s}</option>
                        ))}
                      </select>
                    )}

                    {isOwner && (
                      <button
                        className="btn-primary"
                        onClick={() => document.getElementById('request-form')?.scrollIntoView({ behavior: 'smooth' })}
                      >
                        <Plus size={16} /> New request
                      </button>
                    )}
                  </div>
                </div>

                {isOwner && (
                  <form
                    id="request-form"
                    className="form-panel"
                    onSubmit={submitServiceRequest}
                  >
                    <h3>Book service, select parts & request pickup/drop</h3>

                    <div className="form-grid">
                      <label>
                        Vehicle
                        <select required value={rform.vehicleId} onChange={e => setRform({ ...rform, vehicleId: e.target.value })}>
                          <option value="">Select vehicle</option>
                          {vehicles.map(v => <option key={v.id} value={v.id}>{vehicleName(v.id)}</option>)}
                        </select>
                      </label>

                      <label>
                        Service type
                        <select value={rform.serviceType} onChange={e => setRform({ ...rform, serviceType: e.target.value })}>
                          {services.map(x => <option key={x}>{x}</option>)}
                        </select>
                      </label>

                      <label>
                        Preferred date
                        <input type="date" min={new Date().toISOString().slice(0, 10)} value={rform.preferredDate} onChange={e => setRform({ ...rform, preferredDate: e.target.value })} />
                      </label>

                      <label className="wide">
                        Problem description
                        <textarea required value={rform.description} onChange={e => setRform({ ...rform, description: e.target.value })} placeholder="Describe any vibration, tyre wear, battery issue, or maintenance request..." />
                      </label>

                      {/* PICKUP & DROP OPTIONS */}
                      <div className="pickup-booking-box wide">
                        <div className="pickup-toggles">
                          <label className="checkbox-pill">
                            <input
                              type="checkbox"
                              checked={rform.pickupRequired}
                              onChange={e => setRform({ ...rform, pickupRequired: e.target.checked })}
                            />
                            <span>Request Vehicle Pickup (with Live Tracking & Passkey)</span>
                          </label>
                          <label className="checkbox-pill">
                            <input
                              type="checkbox"
                              checked={rform.dropRequired}
                              onChange={e => setRform({ ...rform, dropRequired: e.target.checked })}
                            />
                            <span>Request Vehicle Drop after Service</span>
                          </label>
                        </div>

                        {(rform.pickupRequired || rform.dropRequired) && (
                          <div className="form-grid" style={{ marginTop: 12 }}>
                            {rform.pickupRequired && (
                              <label>
                                Pickup Address
                                <input
                                  required
                                  value={rform.pickupAddress}
                                  onChange={e => setRform({ ...rform, pickupAddress: e.target.value })}
                                  placeholder="Flat / Street / Landmark for vehicle pickup"
                                />
                              </label>
                            )}
                            {rform.dropRequired && (
                              <label>
                                Drop Address
                                <input
                                  required
                                  value={rform.dropAddress}
                                  onChange={e => setRform({ ...rform, dropAddress: e.target.value })}
                                  placeholder="Address for vehicle drop delivery"
                                />
                              </label>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* VISUAL PARTS SELECTOR */}
                    <div className="catalog-booking-section">
                      <h4>Click on any part image to add it to your service request (price calculates automatically)</h4>
                      <PartsCatalogSelector
                        catalog={catalog}
                        selectedItems={selectedParts}
                        onChange={setSelectedParts}
                      />
                    </div>

                    <button className="btn-primary" disabled={!vehicles.length} style={{ marginTop: 14 }}>
                      Submit Service Request
                      {selectedParts.length > 0 && ` (Est. ₹${selectedParts.reduce((s, i) => s + i.unitPrice * i.quantity, 0).toLocaleString('en-IN')})`}
                    </button>
                  </form>
                )}

                {table(
                  ['Request', 'Vehicle', 'Service', 'Pickup / Drop', 'Est. Parts', 'Status', 'Action'],
                  requests
                    .filter(r => statusFilter === 'ALL' || r.status === statusFilter)
                    .map(r => (
                      <tr key={r.id}>
                        <td>#{r.id}<small>{r.preferredDate || r.createdAt || ''}</small></td>
                        <td>{vehicleName(r.vehicleId)}</td>
                        <td>
                          {r.serviceType}
                          <small>{r.description?.slice(0, 45) || '—'}</small>
                        </td>
                        <td>
                          {r.pickupRequired || r.dropRequired ? (
                            <span className="pill-info">
                              {String(r.trackingStage || 'BOOKED').replaceAll('_', ' ')}
                            </span>
                          ) : 'Self drop'}
                        </td>
                        <td>₹{Number(r.estimatedTotal || 0).toFixed(2)}</td>

                        <td>
                          {isAdmin ? (
                            <select
                              value={r.status}
                              onChange={e => act(
                                () => api.put(`/admin/service-requests/${r.id}`, { status: e.target.value }),
                                `Request #${r.id} updated.`
                              )}
                            >
                              {['PENDING', 'APPROVED', 'IN_SERVICE', 'COMPLETED', 'REJECTED', 'CANCELLED'].map(s => <option key={s}>{s}</option>)}
                            </select>
                          ) : isService ? (
                            <select
                              value={r.status}
                              onChange={e => updateServiceRequest(r.id, e.target.value)}
                            >
                              {['PENDING', 'APPROVED', 'IN_SERVICE', 'COMPLETED', 'REJECTED', 'CANCELLED'].map(s => <option key={s}>{s}</option>)}
                            </select>
                          ) : status(r.status)}
                        </td>

                        <td>
                          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                            <button
                              type="button"
                              className="text-btn"
                              onClick={() => openRequestDetail(r)}
                            >
                              <PackageCheck size={14} /> Parts & Track
                            </button>

                            {isAdmin && (
                              <button
                                type="button"
                                className="text-btn"
                                onClick={() => {
                                  const note = prompt('Admin note (optional)', r.adminNote || '');
                                  if (note !== null) {
                                    act(
                                      () => api.put(`/admin/service-requests/${r.id}`, { status: r.status, adminNote: note }),
                                      'Admin note saved.'
                                    );
                                  }
                                }}
                              >
                                Note
                              </button>
                            )}

                            {isOwner && r.status === 'PENDING' && (
                              <button
                                type="button"
                                className="text-btn"
                                onClick={() => act(
                                  () => api.put(`/service-requests/${r.id}/cancel`),
                                  'Request cancelled.'
                                )}
                              >
                                Cancel
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                )}
              </>
            )}

            {/* APPOINTMENTS */}
            {t === 'appointments' && (isOwner || isAdmin) && (
              <>
                <div className="panel-heading"><h2>Appointments & Vehicle Pickup / Drop</h2></div>

                {isOwner && (
                  <form
                    className="form-panel"
                    onSubmit={submitAppointment}
                  >
                    <h3>Book a service appointment</h3>

                    <div className="form-grid">
                      <label>
                        Vehicle
                        <select required value={aform.vehicleId} onChange={e => setAform({ ...aform, vehicleId: e.target.value })}>
                          <option value="">Select vehicle</option>
                          {vehicles.map(v => <option key={v.id} value={v.id}>{vehicleName(v.id)}</option>)}
                        </select>
                      </label>

                      <label>
                        Service type
                        <select value={aform.serviceType} onChange={e => setAform({ ...aform, serviceType: e.target.value })}>
                          {services.map(x => <option key={x}>{x}</option>)}
                        </select>
                      </label>

                      <label>
                        Date
                        <input type="date" required min={new Date().toISOString().slice(0, 10)} value={aform.appointmentDate} onChange={e => setAform({ ...aform, appointmentDate: e.target.value })} />
                      </label>

                      <label>
                        Time
                        <input type="time" required value={aform.appointmentTime} onChange={e => setAform({ ...aform, appointmentTime: e.target.value })} />
                      </label>

                      <div className="pickup-booking-box wide">
                        <div className="pickup-toggles">
                          <label className="checkbox-pill">
                            <input
                              type="checkbox"
                              checked={aform.pickupRequired}
                              onChange={e => setAform({ ...aform, pickupRequired: e.target.checked })}
                            />
                            <span>Vehicle Pickup (Live Tracking & Passkey)</span>
                          </label>
                          <label className="checkbox-pill">
                            <input
                              type="checkbox"
                              checked={aform.dropRequired}
                              onChange={e => setAform({ ...aform, dropRequired: e.target.checked })}
                            />
                            <span>Vehicle Drop After Service</span>
                          </label>
                        </div>

                        {(aform.pickupRequired || aform.dropRequired) && (
                          <div className="form-grid" style={{ marginTop: 12 }}>
                            {aform.pickupRequired && (
                              <label>
                                Pickup Address
                                <input
                                  required
                                  value={aform.pickupAddress}
                                  onChange={e => setAform({ ...aform, pickupAddress: e.target.value })}
                                  placeholder="Flat / Street / Landmark for vehicle pickup"
                                />
                              </label>
                            )}
                            {aform.dropRequired && (
                              <label>
                                Drop Address
                                <input
                                  required
                                  value={aform.dropAddress}
                                  onChange={e => setAform({ ...aform, dropAddress: e.target.value })}
                                  placeholder="Address for vehicle drop delivery"
                                />
                              </label>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    <button className="btn-primary" disabled={!vehicles.length} style={{ marginTop: 12 }}>
                      {aform.pickupRequired || aform.dropRequired
                        ? 'Book Appointment with Pickup / Drop'
                        : 'Request appointment'}
                    </button>
                  </form>
                )}

                {/* PICKUP & DROP SECTION RIGHT AFTER SERVICE APPOINTMENT */}
                <div className="panel-heading" style={{ marginTop: 28 }}>
                  <div>
                    <p className="eyebrow dark">PICKUP & DROP TRACKING</p>
                    <h2>Pickup, drop & passkey verification</h2>
                  </div>
                </div>

                <div className="pickup-howto-banner">
                  <div>
                    <b>1. Enable Pickup / Drop above</b>
                    <small>Check Pickup or Drop when booking your service appointment and enter your address.</small>
                  </div>
                  <div>
                    <b>2. Admin Issues Driver Proof & Passkey</b>
                    <small>Admin assigns the authorized driver (contact + ID proof) and sends your 6-digit passkey here & in Notifications.</small>
                  </div>
                  <div>
                    <b>3. Match Passkey Before Handover</b>
                    <small>Verify that the authorized person’s passkey matches your Customer Passkey before handing over your car.</small>
                  </div>
                </div>

                {pickupRequests.length > 0 && pickupRequests.map((req) => (
                  <PickupNavigationTracker
                    key={`appt-track-${req.id}`}
                    request={req}
                    role={user?.role}
                    onUpdated={load}
                    onNotify={(text) => {
                      setMsg(text);
                      loadNotifications();
                    }}
                  />
                ))}

                <div className="panel-heading" style={{ marginTop: 24 }}>
                  <h2>Scheduled appointments</h2>
                </div>

                {appointments.length ? table(
                  ['Appointment', 'Vehicle', 'Service', 'Status', 'Action'],
                  appointments.map(a => (
                    <tr key={a.id}>
                      <td>{a.appointmentDate}<small>{a.appointmentTime}</small></td>
                      <td>{vehicleName(a.vehicleId)}</td>
                      <td>{a.serviceType}</td>
                      <td>
                        {isAdmin ? (
                          <select
                            value={a.status}
                            onChange={e => act(
                              () => api.put(`/admin/appointments/${a.id}`, { status: e.target.value }),
                              'Appointment updated.'
                            )}
                          >
                            {['PENDING', 'CONFIRMED', 'COMPLETED', 'CANCELLED'].map(s => <option key={s}>{s}</option>)}
                          </select>
                        ) : status(a.status)}
                      </td>
                      <td>
                        {isOwner && !['CANCELLED', 'COMPLETED'].includes(a.status) && (
                          <button className="text-btn" onClick={() => act(
                            () => api.put(`/appointments/${a.id}/cancel`),
                            'Appointment cancelled.'
                          )}>Cancel</button>
                        )}
                      </td>
                    </tr>
                  ))
                ) : <div className="empty"><CalendarDays /><b>No appointments</b></div>}
              </>
            )}

            {/* SERVICE HISTORY / RECORDS */}
            {t === 'history' && (
              <>
                <div className="panel-heading">
                  <h2>{isOwner ? 'Vehicle service history' : 'Service records'}</h2>
                </div>

                {(isAdmin || isService) && (
                  <form className="form-panel" onSubmit={saveServiceRecord}>
                    <h3>Create service record</h3>

                    <div className="form-grid">
                      <label>
                        Vehicle
                        <select required value={recordForm.vehicleId} onChange={e => setRecordForm({ ...recordForm, vehicleId: e.target.value })}>
                          <option value="">Select vehicle</option>
                          {vehicles.map(v => <option key={v.id} value={v.id}>{vehicleName(v.id)}</option>)}
                        </select>
                      </label>

                      <label>
                        Service date
                        <input type="date" required value={recordForm.serviceDate} onChange={e => setRecordForm({ ...recordForm, serviceDate: e.target.value })} />
                      </label>

                      <label>
                        Service description
                        <input required value={recordForm.description} onChange={e => setRecordForm({ ...recordForm, description: e.target.value })} />
                      </label>

                      <label>
                        Parts replaced
                        <input value={recordForm.partsReplaced} onChange={e => setRecordForm({ ...recordForm, partsReplaced: e.target.value })} />
                      </label>

                      <label className="wide">
                        Maintenance details
                        <textarea value={recordForm.maintenanceDetails} onChange={e => setRecordForm({ ...recordForm, maintenanceDetails: e.target.value })} />
                      </label>

                      <label className="wide">
                        Remarks
                        <textarea value={recordForm.remarks} onChange={e => setRecordForm({ ...recordForm, remarks: e.target.value })} />
                      </label>
                    </div>

                    <button className="btn-primary">Save service record</button>
                  </form>
                )}

                {records.length ? table(
                  ['Date', 'Vehicle', 'Description', 'Parts replaced', 'Remarks', 'Status'],
                  records.map(r => (
                    <tr key={r.id}>
                      <td>{r.serviceDate}</td>
                      <td>{vehicleName(r.vehicleId)}</td>
                      <td>{r.description}</td>
                      <td>{r.partsReplaced || '—'}</td>
                      <td>{r.remarks || r.maintenanceDetails || '—'}</td>
                      <td>{status(r.status || 'COMPLETED')}</td>
                    </tr>
                  ))
                ) : <div className="empty"><ClipboardList /><b>No service history available</b></div>}
              </>
            )}

            {/* DOCUMENTS */}
            {t === 'documents' && (isAdmin || isOwner) && (
              <>
                <div className="panel-heading"><h2>Vehicle documents</h2></div>

                {isOwner && (
                  <form className="form-panel" onSubmit={uploadDocument}>
                    <h3>Upload a document</h3>

                    <div className="form-grid">
                      <label>
                        Vehicle
                        <select required value={docVehicle} onChange={e => setDocVehicle(e.target.value)}>
                          <option value="">Select vehicle</option>
                          {vehicles.map(v => <option key={v.id} value={v.id}>{vehicleName(v.id)}</option>)}
                        </select>
                      </label>

                      <label>
                        Document type
                        <select value={docType} onChange={e => setDocType(e.target.value)}>
                          {['REGISTRATION', 'INSURANCE', 'WARRANTY', 'SERVICE', 'OTHER'].map(x => <option key={x}>{x}</option>)}
                        </select>
                      </label>

                      <label className="wide">
                        Choose file
                        <input type="file" accept=".pdf,.png,.jpg,.jpeg,.webp" required onChange={e => setDocFile(e.target.files[0])} />
                        <small>PDF or image, maximum 10 MB.</small>
                      </label>
                    </div>

                    <button className="btn-primary" disabled={!docFile || !docVehicle}>
                      <Upload size={16} /> Upload
                    </button>
                  </form>
                )}

                {documents.length ? table(
                  ['Document', 'Vehicle', 'Type', 'Uploaded', 'Actions'],
                  documents.map(d => (
                    <tr key={d.id}>
                      <td>{d.originalFilename}</td>
                      <td>{vehicleName(d.vehicleId)}</td>
                      <td>{d.documentType}</td>
                      <td>{d.createdAt || '—'}</td>
                      <td>
                        <button className="icon-btn" onClick={() => downloadDocument(d)}>
                          <Download size={15} />
                        </button>
                        {isOwner && (
                          <button
                            className="icon-btn danger"
                            onClick={() => confirm('Delete this document?') && act(
                              () => api.delete(`/documents/${d.id}`),
                              'Document deleted.'
                            )}
                          >
                            <Trash2 size={15} />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                ) : <div className="empty"><FileText /><b>No documents uploaded</b></div>}
              </>
            )}

            {/* TEST DRIVES */}
            {t === 'test-drives' && (isAdmin || isOwner) && (
              <>
                <div className="panel-heading"><h2>Test-drive bookings</h2></div>

                {testDrives.length ? table(
                  ['Booking', 'Customer', 'Vehicle', 'Date', 'Time', 'Status', 'Action'],
                  testDrives.map(d => (
                    <tr key={d.id}>
                      <td>#{d.id}</td>
                      <td>{d.customerName}<small>{d.email} · {d.phone}</small></td>
                      <td>{d.modelName || d.modelSlug}</td>
                      <td>{d.preferredDate}</td>
                      <td>{d.preferredTime}</td>
                      <td>
                        {isAdmin ? (
                          <select
                            value={d.status}
                            onChange={e => act(
                              () => api.put(`/admin/test-drives/${d.id}`, { status: e.target.value }),
                              'Test-drive booking updated.'
                            )}
                          >
                            {['PENDING', 'CONFIRMED', 'COMPLETED', 'CANCELLED'].map(s => <option key={s}>{s}</option>)}
                          </select>
                        ) : status(d.status)}
                      </td>
                      <td>
                        {isAdmin && (
                          <button className="text-btn" onClick={() => act(
                            () => api.put(`/admin/test-drives/${d.id}`, { status: 'CONFIRMED' }),
                            'Booking confirmed.'
                          )}>Confirm</button>
                        )}
                        {isOwner && !['CANCELLED', 'COMPLETED'].includes(d.status) && (
                          <button className="text-btn" onClick={() => act(
                            () => api.put(`/test-drives/${d.id}/cancel`),
                            'Test-drive request cancelled.'
                          )}>Cancel</button>
                        )}
                      </td>
                    </tr>
                  ))
                ) : <div className="empty"><CalendarDays /><b>No test-drive bookings</b></div>}
              </>
            )}

            {/* ADMIN OWNERS */}
            {t === 'owners' && isAdmin && (
              <>
                <div className="panel-heading">
                  <h2>Registered owners</h2>
                  <input
                    className="table-search"
                    placeholder="Search owner / email"
                    value={listSearch}
                    onChange={e => setListSearch(e.target.value)}
                  />
                </div>

                {table(
                  ['Owner', 'Email', 'Phone', 'Joined', 'Vehicles', 'Actions'],
                  owners
                    .filter(o => `${o.name} ${o.email} ${o.phone || ''}`.toLowerCase().includes(listSearch.toLowerCase()))
                    .map(o => (
                      <tr key={o.id}>
                        <td>{o.name}</td>
                        <td>{o.email}</td>
                        <td>{o.phone || '—'}</td>
                        <td>{o.createdAt || '—'}</td>
                        <td>{vehicles.filter(v => v.ownerId === o.id).length}</td>
                        <td>
                          <button className="text-btn" onClick={() => setSelectedOwner(o)}>
                            View details
                          </button>
                        </td>
                      </tr>
                    ))
                )}
              </>
            )}

            {/* OWNER PROFILE */}
            {t === 'profile' && isOwner && (
              <form
                className="form-panel profile-form"
                onSubmit={e => {
                  e.preventDefault();
                  act(() => api.put('/owners/me', pform), 'Profile updated.');
                }}
              >
                <h3>Personal information</h3>
                <label>
                  Full name
                  <input required maxLength="100" value={pform.name} onChange={e => setPform({ ...pform, name: e.target.value })} />
                </label>
                <label>
                  Email address
                  <input disabled value={user?.email || ''} />
                </label>
                <label>
                  Phone number
                  <input value={pform.phone} onChange={e => setPform({ ...pform, phone: e.target.value })} />
                </label>
                <button className="btn-primary">Save profile</button>
              </form>
            )}
          </>
        )}

        {/* SERVICE REQUEST DETAIL MODAL (PARTS, WARRANTY START, PICKUP TRACKING & PASSKEY) */}
        {selectedRequest && (
          <div className="modal-backdrop" onClick={() => setSelectedRequest(null)}>
            <div className="form-panel modal-card wide-modal" onClick={e => e.stopPropagation()}>
              <button type="button" className="modal-close" onClick={() => setSelectedRequest(null)}>×</button>
              <p className="eyebrow dark">SERVICE REQUEST #{selectedRequest.id}</p>
              <h3>{vehicleName(selectedRequest.vehicleId)} · {selectedRequest.serviceType}</h3>
              <p className="muted">{selectedRequest.description}</p>

              {/* REQUESTED & ATTACHED PARTS */}
              <div className="request-items-section">
                <h4>Requested & Installed Parts (Warranty starts upon workshop attachment)</h4>
                {loadingItems ? (
                  <p className="muted">Loading parts…</p>
                ) : requestItems.length === 0 ? (
                  <p className="muted">No catalog parts attached to this service request yet.</p>
                ) : (
                  <div className="request-parts-list">
                    {requestItems.map((it) => (
                      <div key={it.id} className="request-part-row">
                        <img src={it.imageUrl || '/parts/periodic-service.svg'} alt={it.itemName} />
                        <div className="request-part-info">
                          <b>{it.itemName} × {it.quantity}</b>
                          <small>
                            Price: {it.isFreeReplacement ? '₹0.00 (Free Warranty Replacement)' : `₹${Number(it.lineTotal || 0).toFixed(2)}`}
                          </small>
                          {it.installedAt ? (
                            <small className="text-ok">
                              Attached: {it.installedAt} · Warranty Expires: {it.warrantyExpiresAt}
                            </small>
                          ) : (
                            <small className="muted">
                              Pending installation ({it.warrantyDays} days warranty starts when attached)
                            </small>
                          )}
                        </div>
                        <div className="request-part-actions">
                          <span className={`status ${String(it.itemStatus || 'REQUESTED').toLowerCase()}`}>
                            {String(it.itemStatus || 'REQUESTED').replaceAll('_', ' ')}
                          </span>
                          {(isAdmin || isService) && it.itemStatus === 'REQUESTED' && (
                            <button
                              type="button"
                              className="btn-primary"
                              onClick={() => attachPart(selectedRequest.id, it.id)}
                            >
                              Attach / Install Part
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {(isAdmin || isService) && (
                  <div className="catalog-booking-section">
                    <h4>Click on part images to add parts to Request #{selectedRequest.id} (price included automatically)</h4>
                    <PartsCatalogSelector
                      catalog={catalog}
                      selectedItems={staffSelectedParts}
                      onChange={setStaffSelectedParts}
                    />
                    <div className="action-btn-row" style={{ marginTop: 12 }}>
                      {staffSelectedParts.length > 0 && (
                        <button
                          type="button"
                          className="btn-primary"
                          onClick={() => addPartsToExistingRequest(selectedRequest.id)}
                        >
                          Add Selected Parts (₹{staffSelectedParts.reduce((s, i) => s + i.unitPrice * i.quantity, 0).toLocaleString('en-IN')})
                        </button>
                      )}
                      {isService && (
                        <button
                          type="button"
                          className="outline-btn"
                          onClick={() => sendToAdminForBilling(selectedRequest.id, true)}
                        >
                          Send All Parts & Service Data to Admin
                        </button>
                      )}
                      {isAdmin && (
                        <button
                          type="button"
                          className="outline-btn"
                          onClick={() => {
                            const reqToBill = selectedRequest;
                            setSelectedRequest(null);
                            setPrefillBilling({
                              ownerId: reqToBill.ownerId,
                              serviceRequestId: reqToBill.id
                            });
                            setT('billing');
                          }}
                        >
                          Generate Bill for User
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {(selectedRequest.pickupRequired || selectedRequest.dropRequired) && (
                <PickupNavigationTracker
                  request={selectedRequest}
                  role={user?.role}
                  onUpdated={load}
                  onNotify={(text) => {
                    setMsg(text);
                    loadNotifications();
                  }}
                />
              )}
            </div>
          </div>
        )}

        {/* VEHICLE MODAL */}
        {showVehicle && isOwner && (
          <div className="modal-backdrop" onClick={() => setShowVehicle(false)}>
            <form
              className="form-panel modal-card"
              onClick={e => e.stopPropagation()}
              onSubmit={saveVehicle}
            >
              <button type="button" className="modal-close" onClick={() => setShowVehicle(false)}>×</button>
              <h3>{editVehicle ? 'Edit vehicle' : 'Register a vehicle'}</h3>

              <div className="form-grid">
                {[
                  ['make', 'Manufacturer'],
                  ['modelName', 'Model'],
                  ['modelYear', 'Model year'],
                  ['registrationNumber', 'Registration number'],
                  ['vin', 'VIN'],
                  ['colour', 'Colour'],
                  ['purchaseDate', 'Purchase date'],
                  ['mileageKm', 'Mileage (km)'],
                  ['nextServiceDate', 'Next service date']
                ].map(([key, label]) => (
                  <label key={key}>
                    {label}
                    <input
                      required={['make', 'modelName', 'registrationNumber'].includes(key)}
                      type={['modelYear', 'mileageKm'].includes(key)
                        ? 'number'
                        : key.toLowerCase().includes('date')
                          ? 'date'
                          : 'text'}
                      value={vform[key] || ''}
                      onChange={e => setVform({ ...vform, [key]: e.target.value })}
                    />
                  </label>
                ))}

                <label>
                  Fuel type
                  <select value={vform.fuelType || 'Petrol'} onChange={e => setVform({ ...vform, fuelType: e.target.value })}>
                    {['Petrol', 'Diesel', 'Electric', 'Hybrid', 'CNG', 'LPG'].map(x => <option key={x}>{x}</option>)}
                  </select>
                </label>

                <label>
                  Transmission
                  <select value={vform.transmission || 'Manual'} onChange={e => setVform({ ...vform, transmission: e.target.value })}>
                    {['Manual', 'Automatic', 'AMT', 'CVT', 'DCT'].map(x => <option key={x}>{x}</option>)}
                  </select>
                </label>

                <label>
                  Warranty status
                  <select value={vform.warrantyStatus || 'Unknown'} onChange={e => setVform({ ...vform, warrantyStatus: e.target.value })} >
                    {['Unknown', 'Active', 'Expired', 'Not applicable'].map(x => <option key={x}>{x}</option>)}
                  </select>
                </label>
              </div>

              <button className="btn-primary">
                {editVehicle ? 'Save changes' : 'Add vehicle'}
              </button>
            </form>
          </div>
        )}

        {/* OWNER DETAILS MODAL */}
        {selectedOwner && isAdmin && (
          <div className="modal-backdrop" onClick={() => setSelectedOwner(null)}>
            <div className="form-panel modal-card" onClick={e => e.stopPropagation()}>
              <button type="button" className="modal-close" onClick={() => setSelectedOwner(null)}>×</button>
              <p className="eyebrow dark">OWNER PROFILE</p>
              <h3>{selectedOwner.name}</h3>
              <p>{selectedOwner.email}</p>
              <p>{selectedOwner.phone || 'No phone number'}</p>
              <h3>Registered vehicles</h3>
              {vehicles.filter(v => v.ownerId === selectedOwner.id).map(v => (
                <p key={v.id}>
                  <b>{v.make} {v.modelName}</b> — {v.registrationNumber}
                </p>
              ))}
            </div>
          </div>
        )}
      </section>
    </main>
  );
}
