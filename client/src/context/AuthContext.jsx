import React, { createContext, useContext, useState, useEffect } from 'react';

const AuthContext = createContext(null);

const getStoredToken = () =>
  localStorage.getItem('isuzugo_token') || sessionStorage.getItem('isuzugo_token') || null;

const getStoredUser = () => {
  const saved = localStorage.getItem('isuzugo_user') || sessionStorage.getItem('isuzugo_user');
  try {
    return saved ? JSON.parse(saved) : null;
  } catch {
    return null;
  }
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(getStoredUser);
  const [token, setToken] = useState(getStoredToken);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (token) {
      fetch('/api/auth/me', {
        headers: { Authorization: `Bearer ${token}` },
      })
        .then(res => {
          if (!res.ok) throw new Error('Unauthorized');
          return res.json();
        })
        .then(data => {
          setUser(data);
          const storage = localStorage.getItem('isuzugo_token') ? localStorage : sessionStorage;
          storage.setItem('isuzugo_user', JSON.stringify(data));
        })
        .catch(() => logout())
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, [token]);

  const login = (newToken, newUser, rememberMe = true) => {
    setToken(newToken);
    setUser(newUser);
    localStorage.removeItem('isuzugo_token');
    localStorage.removeItem('isuzugo_user');
    sessionStorage.removeItem('isuzugo_token');
    sessionStorage.removeItem('isuzugo_user');

    const storage = rememberMe ? localStorage : sessionStorage;
    storage.setItem('isuzugo_token', newToken);
    storage.setItem('isuzugo_user', JSON.stringify(newUser));
  };

  const logout = () => {
    setToken(null);
    setUser(null);
    localStorage.removeItem('isuzugo_token');
    localStorage.removeItem('isuzugo_user');
    sessionStorage.removeItem('isuzugo_token');
    sessionStorage.removeItem('isuzugo_user');
  };

  const setUserData = (newUser) => {
    setUser(newUser);
    const storage = localStorage.getItem('isuzugo_token') ? localStorage : sessionStorage;
    storage.setItem('isuzugo_user', JSON.stringify(newUser));
  };

  return (
    <AuthContext.Provider value={{ user, token, loading, login, logout, setUserData }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
