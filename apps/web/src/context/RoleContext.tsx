import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { AuthUser, LoginResponse, User } from '../types';
import { apiFetch, ApiError, tokenStore, UNAUTHORIZED_EVENT, USE_MOCK } from '../lib/api';
import { loadMockUsers } from '../services/dashboardService';

interface RoleContextValue {
  currentUser: AuthUser | null;
  isLoggedIn: boolean;
  /** 重新整理頁面後，正在用已存的通行證向後端確認身分 */
  restoring: boolean;
  /** 帳密錯誤時丟出 ApiError */
  login: (username: string, password: string) => Promise<AuthUser>;
  logout: () => void;
  // ↓ 展示站（mock）專用：demo 帳號清單、免密碼切換身分。API 模式下 allUsers 為空陣列
  allUsers: User[];
  setCurrentUser: (user: AuthUser) => void;
  updateUser: (updated: User) => void;
}

const RoleContext = createContext<RoleContextValue | null>(null);

const stripPassword = ({ password: _password, ...u }: User): AuthUser => u;

export function RoleProvider({ children }: { children: React.ReactNode }) {
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [restoring, setRestoring] = useState(!USE_MOCK && tokenStore.get() !== null);
  const [allUsers, setAllUsers] = useState<User[]>([]);

  // 展示站：載入 demo 帳號（正式版建置時這段會被移除，不會打包假資料）
  useEffect(() => {
    if (USE_MOCK) loadMockUsers().then(setAllUsers);
  }, []);

  const logout = useCallback(() => {
    tokenStore.clear();
    setCurrentUser(null);
  }, []);

  // 重新整理後恢復登入：用 sessionStorage 裡的通行證問後端「我是誰」
  useEffect(() => {
    if (USE_MOCK || !tokenStore.get()) return;
    apiFetch<AuthUser>('/auth/me')
      .then(setCurrentUser)
      .catch(() => tokenStore.clear())
      .finally(() => setRestoring(false));
  }, []);

  // 任何 API 回 401（通行證過期、帳號被停用）就登出
  useEffect(() => {
    window.addEventListener(UNAUTHORIZED_EVENT, logout);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, logout);
  }, [logout]);

  const login = async (username: string, password: string): Promise<AuthUser> => {
    if (USE_MOCK) {
      const users = allUsers.length ? allUsers : await loadMockUsers();
      const user = users.find((u) => u.username === username.trim());
      if (!user || user.password !== password) throw new ApiError(401, '帳號或密碼錯誤');
      const authUser = stripPassword(user);
      setCurrentUser(authUser);
      return authUser;
    }
    const res = await apiFetch<LoginResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username: username.trim(), password }),
    });
    tokenStore.set(res.accessToken);
    setCurrentUser(res.user);
    return res.user;
  };

  const updateUser = (updated: User) => {
    setAllUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
    // If the updated user is the currently logged-in one, sync their session too
    if (currentUser?.id === updated.id) setCurrentUser(stripPassword(updated));
  };

  return (
    <RoleContext.Provider
      value={{ currentUser, isLoggedIn: currentUser !== null, restoring, login, logout, allUsers, setCurrentUser, updateUser }}
    >
      {children}
    </RoleContext.Provider>
  );
}

export function useRole(): RoleContextValue {
  const ctx = useContext(RoleContext);
  if (!ctx) throw new Error('useRole must be used within RoleProvider');
  return ctx;
}
