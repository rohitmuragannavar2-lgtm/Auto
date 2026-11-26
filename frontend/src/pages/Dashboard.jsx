
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CarFront, Wrench, CalendarDays, Users, Plus, RefreshCw,
  Clock3, FileText, ClipboardList, UserRound, Trash2, Edit3,
  CheckCircle2, Upload, Download, TestTube2, LayoutDashboard,
  LogOut
} from 'lucide-react';

import api from '../services/api';
import BillingCenter from '../components/BillingCenter';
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
  ['requests', 'Service requests', Wrench],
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
  ['history', 'Service records', ClipboardList]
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

  const [showVehicle, setShowVehicle] = useState(false);
  const [editVehicle, setEditVehicle] = useState(null);
  const [vform, setVform] = useState(emptyVehicle);

  const [rform, setRform] = useState({
    vehicleId: '',
    serviceType: services[0],
    description: '',
    preferredDate: ''
  });

  const [aform, setAform] = useState({
    vehicleId: '',
    appointmentDate: '',
    appointmentTime: '10:00',
    serviceType: services[0]
  });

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

  async function load() {
    setLoading(true);
    setError('');

    try {
      const [v, r] = await Promise.all([
        api.get(isAdmin ? '/admin/vehicles' : '/vehicles'),
        api.get(isAdmin ? '/admin/service-requests' : '/service-requests')
      ]);

      setVehicles(v.data || []);
      setRequests(r.data || []);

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
            : Promise.resolve({ data: null })
      ]);

      setOwners(
        extras[0].status === 'fulfilled'
          ? extras[0].value.data || []
          : []
      );

      setRecords(
        extras[1].status === 'fulfilled'
          ? extras[1].value.data || []
          : []
      );

      setDocuments(
        extras[2].status === 'fulfilled'
          ? extras[2].value.data || []
          : []
      );

      setTestDrives(
        extras[3].status === 'fulfilled'
          ? extras[3].value.data || []
          : []
      );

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
                ? 'Manage customer, vehicle and workshop operations.'
                : isService
                  ? 'Manage workshop requests, vehicles and maintenance records.'
                  : 'Your vehicle ownership, service and booking workspace.'}
            </p>
          </div>

          <button className="outline-btn" onClick={load}>
            <RefreshCw size={15} /> Refresh
          </button>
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
            {/* OVERVIEW */}
            {t === 'bills' && isOwner && <BillingCenter />}
            {t === 'billing' && isAdmin && <BillingCenter admin />}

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
                      {stat('Upcoming appointments', stats.upcomingAppointments ?? appointments.length, CalendarDays)}
                      {stat('Completed services', stats.completedServices ?? requests.filter(x => x.status === 'COMPLETED').length, CheckCircle2)}
                      {stat('Test-drive bookings', testDrives.length, TestTube2)}
                    </>
                  ) : isService ? (
                    <>
                      {stat('Total vehicles', vehicles.length, CarFront)}
                      {stat('Total requests', requests.length, Wrench)}
                      {stat('Pending requests', requests.filter(x => x.status === 'PENDING').length, Clock3)}
                      {stat('In service', requests.filter(x => x.status === 'IN_SERVICE').length, ClipboardList)}
                      {stat('Completed requests', requests.filter(x => x.status === 'COMPLETED').length, CheckCircle2)}
                      {stat('Service records', records.length, FileText)}
                    </>
                  ) : (
                    <>
                      {stat('My vehicles', vehicles.length, CarFront)}
                      {stat('Service requests', requests.length, Wrench)}
                      {stat('Pending requests', requests.filter(x => x.status === 'PENDING').length, Clock3)}
                      {stat('Appointments', appointments.filter(x => !['CANCELLED', 'COMPLETED'].includes(x.status)).length, CalendarDays)}
                    </>
                  )}
                </div>

                {isOwner && (
                  <div className="quick-actions">
                    <button onClick={() => openVehicle()}>
                      <Plus /> Add vehicle
                    </button>
                    <button onClick={() => setT('requests')}>
                      <Wrench /> Request service
                    </button>
                    <button onClick={() => setT('appointments')}>
                      <CalendarDays /> Book appointment
                    </button>
                    <button onClick={() => setT('documents')}>
                      <Upload /> Upload document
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

            {/* SERVICE REQUESTS */}
            {t === 'requests' && (
              <>
                <div className="panel-heading">
                  <h2>
                    {isAdmin
                      ? 'All service requests'
                      : isService
                        ? 'Workshop service requests'
                        : 'Your service requests'}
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
                    onSubmit={e => {
                      e.preventDefault();
                      act(() => api.post('/service-requests', rform), 'Service request submitted.');
                    }}
                  >
                    <h3>Submit a service request</h3>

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
                        <textarea required value={rform.description} onChange={e => setRform({ ...rform, description: e.target.value })} />
                      </label>
                    </div>

                    <button className="btn-primary" disabled={!vehicles.length}>
                      Submit request
                    </button>
                  </form>
                )}

                {table(
                  ['Request', 'Vehicle', 'Service', 'Description', 'Preferred date', 'Status', 'Action'],
                  requests
                    .filter(r => statusFilter === 'ALL' || r.status === statusFilter)
                    .map(r => (
                      <tr key={r.id}>
                        <td>#{r.id}<small>{r.createdAt || ''}</small></td>
                        <td>{vehicleName(r.vehicleId)}</td>
                        <td>{r.serviceType}</td>
                        <td>{r.description || '—'}</td>
                        <td>{r.preferredDate || '—'}</td>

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
                          {isAdmin && (
                            <button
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
                              Add note
                            </button>
                          )}

                          {isOwner && r.status === 'PENDING' && (
                            <button
                              className="text-btn"
                              onClick={() => act(
                                () => api.put(`/service-requests/${r.id}/cancel`),
                                'Request cancelled.'
                              )}
                            >
                              Cancel
                            </button>
                          )}
                        </td>
                      </tr>
                    ))
                )}
              </>
            )}

            {/* APPOINTMENTS */}
            {t === 'appointments' && isOwner && (
              <>
                <div className="panel-heading"><h2>Appointments</h2></div>

                <form
                  className="form-panel"
                  onSubmit={e => {
                    e.preventDefault();
                    act(() => api.post('/appointments', aform), 'Appointment request submitted.');
                  }}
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
                  </div>

                  <button className="btn-primary" disabled={!vehicles.length}>Request appointment</button>
                </form>

                {appointments.length ? table(
                  ['Appointment', 'Vehicle', 'Service', 'Status', 'Action'],
                  appointments.map(a => (
                    <tr key={a.id}>
                      <td>{a.appointmentDate}<small>{a.appointmentTime}</small></td>
                      <td>{vehicleName(a.vehicleId)}</td>
                      <td>{a.serviceType}</td>
                      <td>{status(a.status)}</td>
                      <td>
                        {!['CANCELLED', 'COMPLETED'].includes(a.status) && (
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
                  <select value={vform.warrantyStatus || 'Unknown'} onChange={e => setVform({ ...vform, warrantyStatus: e.target.value })}>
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
