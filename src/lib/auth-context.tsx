import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import {
  loginUser,
  signupUser,
  getCurrentUser,
  updateUser as updateUserApi,
  saveToken,
} from "@/lib/api";

export type AppRole = "main_admin" | "restaurant_admin" | "waiter" | "chef" | "cashier";

const APP_ROLES = ["main_admin", "restaurant_admin", "waiter", "chef", "cashier"] as const;
export function isAppRole(value: unknown): value is AppRole {
  return typeof value === "string" && APP_ROLES.includes(value as AppRole);
}

export type BackendUser = {
  id: string;
  name: string;
  email: string;
  role: AppRole;
  restaurantId?: string | Record<string, unknown>;
  phone?: string;
  location?: string;
  createdAt?: string;
  updatedAt?: string;
  isActive?: boolean;
};

interface AuthState {
  user: BackendUser | null;
  role: AppRole | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (name: string, email: string, password: string, role: AppRole) => Promise<void>;
  signOut: () => Promise<void>;
  refreshUser: () => Promise<void>;
  updateProfile: (data: Partial<Pick<BackendUser, "name" | "phone" | "location">>) => Promise<void>;
}

const AuthContext = createContext<AuthState | undefined>(undefined);
const TOKEN_STORAGE_KEY = "SERVIA_AUTH_TOKEN";

function parseRole(value: unknown): AppRole | null {
  if (isAppRole(value)) return value;
  return null;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<BackendUser | null>(null);
  const [role, setRole] = useState<AppRole | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token =
      typeof window !== "undefined" ? window.localStorage.getItem(TOKEN_STORAGE_KEY) : null;
    if (!token) {
      setLoading(false);
      return;
    }

    const fetchUser = async () => {
      try {
        const response = await getCurrentUser();
        const userData = response.data as BackendUser;
        setUser(userData);
        setRole(parseRole(userData.role));
      } catch (error) {
        console.error("Failed to refresh user:", error);
        saveToken(null);
        setUser(null);
        setRole(null);
      } finally {
        setLoading(false);
      }
    };

    fetchUser();
  }, []);

  const signIn = async (email: string, password: string) => {
    const response = await loginUser(email, password);
    const payload = response.data as { user: BackendUser; token: string };
    saveToken(payload.token);
    setUser(payload.user);
    setRole(parseRole(payload.user.role));
  };

  const signUp = async (name: string, email: string, password: string, role: AppRole) => {
    const response = await signupUser(name, email, password, role);
    const payload = response.data as { user: BackendUser; token: string };
    saveToken(payload.token);
    setUser(payload.user);
    setRole(parseRole(payload.user.role));
  };

  const signOut = async () => {
    saveToken(null);
    setUser(null);
    setRole(null);
  };

  const refreshUser = async () => {
    try {
      const response = await getCurrentUser();
      const userData = response.data as BackendUser;
      setUser(userData);
      setRole(parseRole(userData.role));
    } catch (error) {
      console.error("Refresh user failed:", error);
      saveToken(null);
      setUser(null);
      setRole(null);
    }
  };

  const updateProfile = async (data: Partial<Pick<BackendUser, "name" | "phone" | "location">>) => {
    if (!user) throw new Error("No authenticated user");
    const response = await updateUserApi(user.id, data);
    const updatedUser = response.data as BackendUser;
    setUser(updatedUser);
    setRole(parseRole(updatedUser.role));
  };

  return (
    <AuthContext.Provider
      value={{ user, role, loading, signIn, signUp, signOut, refreshUser, updateProfile }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}

export const ROLE_LABELS: Record<AppRole, string> = {
  main_admin: "Main Admin",
  restaurant_admin: "Restaurant Admin",
  waiter: "Waiter",
  chef: "Chef",
  cashier: "Cashier",
};

export const ROLE_HOMES: Record<AppRole, string> = {
  main_admin: "/admin",
  restaurant_admin: "/restaurant",
  waiter: "/waiter",
  chef: "/chef",
  cashier: "/cashier",
};
