import React, { createContext, useContext, useEffect, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import type { AuthSessionResponseDTO, AuthUserDTO, CompanyDTO } from '@resolveai/shared-types';
import { api, getStoredTokens, setStoredTokens } from '../lib/api';
import { clearOfflineDemoSandbox, isOfflineDemoSandbox } from '../lib/demoSandbox';

interface AuthContextValue {
  user: AuthUserDTO | null;
  company: CompanyDTO | null;
  isDemo: boolean;
  loading: boolean;
  socketConnected: boolean;
  socket: Socket | null;
  applySession: (session: AuthSessionResponseDTO) => void;
  startDemoSession: () => Promise<void>;
  logout: () => void;
  refreshMe: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUserDTO | null>(null);
  const [company, setCompany] = useState<CompanyDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [socket, setSocket] = useState<Socket | null>(null);
  const [socketConnected, setSocketConnected] = useState(false);

  const connectSocket = (accessToken: string) => {
    const url = import.meta.env.VITE_SOCKET_URL ?? '';
    const client = io(url, {
      auth: { token: accessToken },
      transports: ['websocket', 'polling'],
    });
    client.on('connect', () => setSocketConnected(true));
    client.on('disconnect', () => setSocketConnected(false));
    setSocket(client);
    return client;
  };

  useEffect(() => {
    let activeSocket: Socket | null = null;
    if (isOfflineDemoSandbox()) {
      api
        .getMe()
        .then((res) => {
          setUser(res.user);
          setCompany(res.company);
        })
        .catch(() => clearOfflineDemoSandbox())
        .finally(() => setLoading(false));
      return;
    }

    const tokens = getStoredTokens();
    if (!tokens?.accessToken) {
      setLoading(false);
      return;
    }

    api
      .getMe()
      .then((res) => {
        setUser(res.user);
        setCompany(res.company);
        const latestTokens = getStoredTokens();
        if (latestTokens?.accessToken) {
          activeSocket = connectSocket(latestTokens.accessToken);
        }
      })
      .catch(() => {
        setStoredTokens(null);
      })
      .finally(() => setLoading(false));

    return () => {
      activeSocket?.disconnect();
    };
  }, []);

  const applySession = (session: AuthSessionResponseDTO) => {
    if (!isOfflineDemoSandbox()) {
      setStoredTokens(session.tokens);
      socket?.disconnect();
      connectSocket(session.tokens.accessToken);
    }
    setUser(session.user);
    setCompany(session.company);
  };

  const startDemoSession = async () => {
    const session = await api.startDemoSession();
    applySession(session);
  };

  const logout = () => {
    const tokens = getStoredTokens();
    if (tokens?.refreshToken && !isOfflineDemoSandbox()) {
      void api.logout(tokens.refreshToken).catch(() => {});
    }
    clearOfflineDemoSandbox();
    setStoredTokens(null);
    setUser(null);
    setCompany(null);
    socket?.disconnect();
    setSocket(null);
    setSocketConnected(false);
  };

  const refreshMe = async () => {
    const res = await api.getMe();
    setUser(res.user);
    setCompany(res.company);
  };

  const isDemo = user?.role === 'demo_visitor' || Boolean(user?.isDemo);

  return (
    <AuthContext.Provider
      value={{
        user,
        company,
        isDemo,
        loading,
        socketConnected,
        socket,
        applySession,
        startDemoSession,
        logout,
        refreshMe,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
