"use client";

import { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { getStoredAuth, storeAuth, clearAuth, login as apiLogin, register as apiRegister } from "@/lib/auth";
import { getSocket, disconnectSocket } from "@/lib/socket";
import { Socket } from "socket.io-client";

interface AuthContextType {
  isAuthenticated: boolean;
  username: string | null;
  token: string | null;
  socket: Socket | null;
  login: (username: string, password: string) => Promise<void>;
  register: (username: string, password: string) => Promise<void>;
  logout: () => void;
  isLoading: boolean;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [username, setUsername] = useState<string | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [socket, setSocket] = useState<Socket | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const connectSocket = (authToken: string) => {
    disconnectSocket();
    const sock = getSocket(authToken);
    sock.connect();
    setSocket(sock);
  };

  useEffect(() => {
    const stored = getStoredAuth();
    if (stored) {
      setToken(stored.token);
      setUsername(stored.username);
      setIsAuthenticated(true);
      connectSocket(stored.token);
    }
    setIsLoading(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once on mount
  }, []);

  const login = async (user: string, password: string) => {
    const res = await apiLogin(user, password);
    storeAuth(res.token, res.username);
    setToken(res.token);
    setUsername(res.username);
    setIsAuthenticated(true);
    connectSocket(res.token);
  };

  const register = async (user: string, password: string) => {
    const res = await apiRegister(user, password);
    storeAuth(res.token, res.username);
    setToken(res.token);
    setUsername(res.username);
    setIsAuthenticated(true);
    connectSocket(res.token);
  };

  const logout = () => {
    clearAuth();
    disconnectSocket();
    setToken(null);
    setUsername(null);
    setIsAuthenticated(false);
    setSocket(null);
  };

  return (
    <AuthContext.Provider
      value={{
        isAuthenticated,
        username,
        token,
        socket,
        login,
        register,
        logout,
        isLoading,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
