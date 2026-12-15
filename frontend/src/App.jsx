
import {
  Routes,
  Route,
  Navigate,
  Link,
  useNavigate,
  useLocation
} from 'react-router-dom';

import { useAuth } from './context/AuthContext';

import {
  CarFront,
  Menu,
  ArrowUpRight,
  LogOut,
  UserRound
} from 'lucide-react';

import { useState } from 'react';

import Home from './pages/Home';
import Auth from './pages/Auth';
import Dashboard from './pages/Dashboard';
import Models from './pages/Models';
import ModelDetails from './pages/ModelDetails';
import Innovation from './pages/Innovation';
import Discover from './pages/Discover';
import TestDrive from './pages/TestDrive';
import PaymentProcessing from './pages/PaymentProcessing';
import PaymentCompleted from './pages/PaymentCompleted';

function getDashboardPath(role) {
  const normalizedRole = String(role || '').toUpperCase();

  if (normalizedRole === 'ADMIN') return '/admin';
  if (normalizedRole === 'SERVICE') return '/service';
  return '/dashboard';
}

function Header() {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const [open, setOpen] = useState(false);

  const goOut = () => {
    logout();
    setOpen(false);
    nav('/');
  };

  return (
    <header className="header">
      <Link to="/" className="brand">
        <span className="brand-mark">
          <CarFront size={22} />
        </span>
        AUTOSPHERE<span className="brand-dot">.</span>
      </Link>

      <button
        className="mobile-menu"
        aria-label="Toggle navigation"
        onClick={() => setOpen(!open)}
      >
        <Menu />
      </button>

      <nav
        className={open ? 'nav open' : 'nav'}
        onClick={() => setOpen(false)}
      >
        <Link
          className={loc.pathname === '/models' ? 'active' : ''}
          to="/models"
        >
          Models
        </Link>

        <Link to="/innovation">Innovation</Link>
        <Link to="/discover">Discover</Link>
        <a href="/#services">Services</a>

        {user ? (
          <>
            <Link
              to={getDashboardPath(user.role)}
              className="nav-cta"
            >
              <UserRound size={16} />
              Dashboard
            </Link>

            <button className="nav-logout" onClick={goOut}>
              <LogOut size={16} />
              Logout
            </button>
          </>
        ) : (
          <>
            <Link to="/test-drive">Book a test drive</Link>

            <Link className="nav-cta" to="/login">
              Sign in <ArrowUpRight size={16} />
            </Link>
          </>
        )}
      </nav>
    </header>
  );
}

function Guard({ children, role }) {
  const { user } = useAuth();

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (String(user.role || '').toUpperCase() !== role) {
    return (
      <Navigate
        to={getDashboardPath(user.role)}
        replace
      />
    );
  }

  return children;
}

export default function App() {
  return (
    <>
      <Header />

      <Routes>
        <Route path="/" element={<Home />} />

        <Route path="/models" element={<Models />} />
        <Route path="/models/:slug" element={<ModelDetails />} />

        <Route path="/innovation" element={<Innovation />} />
        <Route path="/discover" element={<Discover />} />
        <Route path="/test-drive" element={<TestDrive />} />

        <Route path="/login" element={<Auth />} />
        <Route path="/register" element={<Auth register />} />

        {/* OWNER DASHBOARD */}
        <Route
          path="/dashboard/*"
          element={
            <Guard role="OWNER">
              <Dashboard />
            </Guard>
          }
        />

        {/* ADMIN DASHBOARD */}
        <Route
          path="/admin/*"
          element={
            <Guard role="ADMIN">
              <Dashboard admin />
            </Guard>
          }
        />

        {/* OWNER RAZORPAY PAYMENT PAGES */}
        <Route
          path="/payment/processing"
          element={
            <Guard role="OWNER">
              <PaymentProcessing />
            </Guard>
          }
        />
        <Route
          path="/payment/completed"
          element={
            <Guard role="OWNER">
              <PaymentCompleted />
            </Guard>
          }
        />

        {/* SERVICE DASHBOARD */}
        <Route
          path="/service/*"
          element={
            <Guard role="SERVICE">
              <Dashboard service />
            </Guard>
          }
        />

        <Route
          path="*"
          element={<Navigate to="/" replace />}
        />
      </Routes>
    </>
  );
}
