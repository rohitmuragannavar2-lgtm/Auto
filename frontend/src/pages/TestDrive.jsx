import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CalendarDays } from 'lucide-react';

import api from '../services/api';
import { cars } from './Models';

export default function TestDrive() {
  const [searchParams] = useSearchParams();
  const [form, setForm] = useState({
    modelSlug: searchParams.get('model') || '',
    customerName: '',
    email: '',
    phone: '',
    preferredDate: '',
    preferredTime: '10:00',
    notes: ''
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  const change = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  };

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');

    try {
      await api.post('/test-drives', form);
      setDone(true);
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          requestError.response?.data ||
          'Booking could not be submitted. Please try again.'
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-page">
      <div className="auth-visual test-visual">
        <div className="auth-visual-bg" />
        <div className="auth-visual-text">
          <p className="eyebrow">BEHIND THE WHEEL</p>
          <h1>
            Feel the drive.
            <br />
            <em>Make it yours.</em>
          </h1>
          <p>Send a test-drive request with your preferred time.</p>
        </div>
      </div>

      <div className="auth-panel">
        <div className="auth-card">
          <div className="auth-icon">
            <CalendarDays />
          </div>
          <p className="eyebrow dark">TEST DRIVE REQUEST</p>
          <h2>{done ? 'Request received.' : 'Book your experience.'}</h2>

          {done ? (
            <>
              <p className="muted">
                Your request has been saved. The team can review and confirm it
                from the admin dashboard.
              </p>
              <Link className="btn-primary" to="/">
                Back to home
              </Link>
            </>
          ) : (
            <>
              <p className="muted">
                Complete the details below. A booking is pending until an
                administrator confirms it.
              </p>

              <form onSubmit={submit}>
                <label>
                  Vehicle model
                  <select
                    required
                    name="modelSlug"
                    value={form.modelSlug}
                    onChange={change}
                  >
                    <option value="">Select a model</option>
                    {cars.map((car) => (
                      <option value={car.slug} key={car.slug}>
                        {car.make} {car.name}
                      </option>
                    ))}
                  </select>
                </label>

                {[
                  ['customerName', 'Full name', 'text'],
                  ['email', 'Email address', 'email'],
                  ['phone', 'Phone number', 'tel']
                ].map(([name, label, type]) => (
                  <label key={name}>
                    {label}
                    <input
                      name={name}
                      type={type}
                      required
                      value={form[name]}
                      onChange={change}
                    />
                  </label>
                ))}

                <label>
                  Preferred date
                  <input
                    name="preferredDate"
                    type="date"
                    min={new Date().toISOString().slice(0, 10)}
                    required
                    value={form.preferredDate}
                    onChange={change}
                  />
                </label>

                <label>
                  Preferred time
                  <input
                    name="preferredTime"
                    type="time"
                    required
                    value={form.preferredTime}
                    onChange={change}
                  />
                </label>

                <label>
                  Notes (optional)
                  <textarea
                    name="notes"
                    value={form.notes}
                    onChange={change}
                  />
                </label>

                {error && <div className="error-msg">{String(error)}</div>}

                <button className="btn-primary auth-submit" disabled={busy}>
                  {busy ? 'Submitting...' : 'Submit booking request'}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </main>
  );
}
