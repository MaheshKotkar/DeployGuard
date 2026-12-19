import { createContext, useContext, useEffect, useState } from "react";
import { api } from "../services/api";

export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get("/auth/me").then((res) => setUser(res.data.data.user)).catch(() => setUser(null)).finally(() => setLoading(false));
    const handler = () => setUser(null);
    window.addEventListener("deployguard:unauthorized", handler);
    return () => window.removeEventListener("deployguard:unauthorized", handler);
  }, []);

  const login = async (values, expectedRole) => {
    const res = await api.post("/auth/login", values);
    const authenticatedUser = res.data.data.user;
    if (expectedRole && authenticatedUser.role !== expectedRole) {
      await api.post("/auth/logout");
      const error = new Error(expectedRole === "REVIEWER"
        ? "This account does not have Reviewer access. Use Developer sign-in or contact your administrator."
        : "This is a Reviewer account. Use Reviewer sign-in.");
      error.code = "ROLE_MISMATCH";
      throw error;
    }
    setUser(authenticatedUser);
    return authenticatedUser;
  };
  const register = async (values) => {
    const res = await api.post("/auth/register", values);
    setUser(res.data.data.user);
    return res.data.data.user;
  };
  const logout = async () => {
    await api.post("/auth/logout");
    setUser(null);
  };

  return <AuthContext.Provider value={{ user, loading, login, register, logout }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
