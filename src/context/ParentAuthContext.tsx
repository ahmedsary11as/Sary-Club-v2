import React, { createContext, useContext, useState, useEffect } from 'react';
import { Player } from '../types';

export interface ParentUser {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  whatsapp?: string;
  last_login_at?: string;
}

interface ParentAuthContextType {
  parent: ParentUser | null;
  childrenList: Player[];
  token: string | null;
  loading: boolean;
  selectedChildId: string | null;
  setSelectedChildId: (id: string | null) => void;
  login: (emailOrPhone: string, password: string) => Promise<void>;
  logout: () => void;
  refreshParent: () => Promise<void>;
}

const ParentAuthContext = createContext<ParentAuthContextType | undefined>(undefined);

export const ParentAuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [parent, setParent] = useState<ParentUser | null>(null);
  const [childrenList, setChildrenList] = useState<Player[]>([]);
  const [token, setToken] = useState<string | null>(localStorage.getItem('sarys_club_parent_token'));
  const [loading, setLoading] = useState<boolean>(true);
  const [selectedChildId, setSelectedChildId] = useState<string | null>(null);

  const refreshParent = async () => {
    const savedToken = localStorage.getItem('sarys_club_parent_token');
    if (!savedToken) {
      setParent(null);
      setChildrenList([]);
      setToken(null);
      setLoading(false);
      return;
    }

    try {
      const response = await fetch('/api/parent-auth/me', {
        headers: {
          'Authorization': `Bearer ${savedToken}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error('Parent session expired or invalid.');
      }

      const data = await response.json();
      if (data?.parent) {
        setParent(data.parent);
        setChildrenList(data.children || []);
        setToken(savedToken);
        if (data.children && data.children.length > 0 && !selectedChildId) {
          setSelectedChildId(data.children[0].id);
        }
      } else {
        throw new Error('Invalid parent response format.');
      }
    } catch (err) {
      console.warn('Parent session check failed:', err);
      localStorage.removeItem('sarys_club_parent_token');
      setToken(null);
      setParent(null);
      setChildrenList([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshParent();
  }, []);

  const login = async (emailOrPhone: string, password: string) => {
    const response = await fetch('/api/parent-auth/login', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ email: emailOrPhone, password }),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || 'Failed to sign in to parent portal.');
    }

    if (!data.token || !data.parent) {
      throw new Error('Server response missing authentication token.');
    }

    localStorage.setItem('sarys_club_parent_token', data.token);
    setToken(data.token);
    setParent(data.parent);
    setChildrenList(data.children || []);
    if (data.children && data.children.length > 0) {
      setSelectedChildId(data.children[0].id);
    }
  };

  const logout = () => {
    localStorage.removeItem('sarys_club_parent_token');
    setToken(null);
    setParent(null);
    setChildrenList([]);
    setSelectedChildId(null);
  };

  return (
    <ParentAuthContext.Provider
      value={{
        parent,
        childrenList,
        token,
        loading,
        selectedChildId,
        setSelectedChildId,
        login,
        logout,
        refreshParent,
      }}
    >
      {children}
    </ParentAuthContext.Provider>
  );
};

export function useParentAuth() {
  const context = useContext(ParentAuthContext);
  if (!context) {
    throw new Error('useParentAuth must be used within a ParentAuthProvider');
  }
  return context;
}
