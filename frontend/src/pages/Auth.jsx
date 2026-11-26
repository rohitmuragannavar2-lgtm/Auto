
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ArrowRight, CarFront } from 'lucide-react';

export default function Auth({ register = false }) {

  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    phone: ''
  });

  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const { login, register: signup } = useAuth();
  const nav = useNavigate();

  // Redirect according to account role
  function getDashboardPath(role) {
    if (role === 'ADMIN') return '/admin';
    if (role === 'SERVICE') return '/service';
    return '/dashboard';
  }

  const change = e => {
    setForm({
      ...form,
      [e.target.name]: e.target.value
    });
  };

  async function submit(e) {
    e.preventDefault();

    setError('');
    setBusy(true);

    try {
      const user = register
        ? await signup(form)
        : await login({
            email: form.email,
            password: form.password
          });

      if (!user || !user.role) {
        throw new Error('Login response did not contain a user role.');
      }

      const role = String(user.role).toUpperCase();

      nav(getDashboardPath(role), { replace: true });

    } catch (err) {
      setError(
        err.response?.data?.message ||
        err.response?.data ||
        err.message ||
        'Unable to connect. Check that the backend is running.'
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-page">

      <div className="auth-visual">
        <div className="auth-visual-bg" />

        <div className="auth-visual-text">
          <p className="eyebrow">
            THE ROAD AHEAD STARTS HERE
          </p>

          <h1>
            Drive more.
            <br />
            <em>Worry less.</em>
          </h1>

          <p>
            Your complete vehicle ownership companion.
          </p>
        </div>

        <span className="auth-visual-note">
          AUTOSPHERE / OWNER EXPERIENCE
        </span>
      </div>

      <div className="auth-panel">
        <div className="auth-card">

          <div className="auth-icon">
            <CarFront />
          </div>

          <p className="eyebrow dark">
            WELCOME TO AUTOSPHERE
          </p>

          <h2>
            {register ? 'Create your account' : 'Welcome back.'}
          </h2>

          <p className="muted">
            {register
              ? 'Start managing every vehicle in one place.'
              : 'Sign in to continue to your AutoSphere workspace.'}
          </p>

          <form onSubmit={submit}>

            {register && (
              <>
                <label>
                  Full name
                  <input
                    name="name"
                    placeholder="Your name"
                    value={form.name}
                    onChange={change}
                    required
                    maxLength="100"
                  />
                </label>

                <label>
                  Phone number
                  <input
                    name="phone"
                    placeholder="10-digit phone number"
                    value={form.phone}
                    onChange={change}
                  />
                </label>
              </>
            )}

            <label>
              Email address
              <input
                type="email"
                name="email"
                placeholder="you@example.com"
                value={form.email}
                onChange={change}
                required
              />
            </label>

            <label>
              Password
              <input
                type="password"
                name="password"
                placeholder={
                  register
                    ? 'At least 8 characters'
                    : 'Enter your password'
                }
                value={form.password}
                onChange={change}
                required
                minLength={register ? 8 : 1}
              />
            </label>

            {error && (
              <div className="error-msg">
                {String(error)}
              </div>
            )}

            <button
              className="btn-primary auth-submit"
              disabled={busy}
            >
              {busy
                ? 'Please wait...'
                : register
                  ? 'Create account'
                  : 'Sign in'}

              <ArrowRight size={18} />
            </button>

          </form>

          <p className="auth-switch">
            {register
              ? 'Already have an account?'
              : 'New to AutoSphere?'}

            {' '}

            <Link to={register ? '/login' : '/register'}>
              {register ? 'Sign in' : 'Create an account'}
            </Link>
          </p>

        </div>
      </div>

    </main>
  );
}
