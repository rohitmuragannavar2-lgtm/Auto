import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState
} from 'react';

import api from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('as_user'));
    } catch {
      return null;
    }
  });

  useEffect(() => {
    const clearUser = () => setUser(null);

    window.addEventListener('as:unauthorized', clearUser);
    return () => window.removeEventListener('as:unauthorized', clearUser);
  }, []);

  const saveSession = (data) => {
    localStorage.setItem('as_token', data.token);

    const authenticatedUser = {
      id: data.id,
      name: data.name,
      email: data.email,
      role: String(data.role || '').toUpperCase()
    };

    localStorage.setItem('as_user', JSON.stringify(authenticatedUser));
    setUser(authenticatedUser);

    return authenticatedUser;
  };

  const login = async (credentials) => {
    const response = await api.post('/auth/login', credentials);
    return saveSession(response.data);
  };

  const register = async (details) => {
    const response = await api.post('/auth/register', details);
    return saveSession(response.data);
  };

  const logout = () => {
    api.post('/auth/logout').catch(() => {});
    localStorage.removeItem('as_token');
    localStorage.removeItem('as_user');
    setUser(null);
  };

  const value = useMemo(
    () => ({ user, login, register, logout }),
    [user]
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
