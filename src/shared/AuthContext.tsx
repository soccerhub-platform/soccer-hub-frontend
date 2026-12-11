import React, { createContext, useContext, useEffect, useState } from 'react';
import { ApiError, getApiUrl } from './api';
import {
  clearStoredUser,
  readStoredUser,
  subscribeAuthChanges,
  writeStoredUser,
} from './auth-storage';

export interface User {
  email: string;
  roles: string[];        // массив ролей, гибко на будущее
  accessToken: string;
  refreshToken?: string;
  passwordChangeRequired?: boolean;
}

export type Role = string;

export interface AuthContextType {
  user: User | null;
  login: (identifier: string, password: string, role?: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const buildLoginPayload = (identifier: string, password: string, role?: string) => {
  const login = identifier.trim();
  const payload = login.includes('@') ? { email: login, password } : { login, password };
  return role ? { ...payload, role } : payload;
};

export const AuthProvider: React.FC<React.PropsWithChildren> = ({ children }) => {
  const [user, setUser] = useState<User | null>(() => readStoredUser());

  useEffect(() => {
    return subscribeAuthChanges(() => {
      setUser(readStoredUser());
    });
  }, []);

  const login = async (identifier: string, password: string, role?: string) => {
    const response = await fetch(getApiUrl('/auth/login'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      // Role is optional: the default login must preserve every role returned by the server.
      // Supplying ADMIN here locked dispatchers and coaches out before routing could run.
      body: JSON.stringify(buildLoginPayload(identifier, password, role)),
    });

    if (!response.ok) {
      throw new ApiError('Login failed', response.status);
    }

    const data = await response.json();

    const newUser: User = {
      email: data.email || identifier.trim(),
      roles: Array.isArray(data.roles) && data.roles.length > 0 ? data.roles : role ? [role] : [],
      accessToken: data.accessToken,
      refreshToken: data.refreshToken,
      passwordChangeRequired: data.passwordChangeRequired,
    };

    writeStoredUser(newUser);
    setUser(newUser);
  };

  const logout = () => {
    clearStoredUser();
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
};
