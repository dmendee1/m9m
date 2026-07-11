import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface AuthState {
  accessToken: string | null;
  userId: string | null;
  workspaceId: string | null;
  isLoggedIn: boolean;
  login: (token: string, userId: string, workspaceId: string) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      accessToken: null,
      userId: null,
      workspaceId: null,
      isLoggedIn: false,
      login: (accessToken, userId, workspaceId) =>
        set({ accessToken, userId, workspaceId, isLoggedIn: true }),
      logout: () =>
        set({ accessToken: null, userId: null, workspaceId: null, isLoggedIn: false }),
    }),
    { name: 'm9m-auth' },
  ),
);
