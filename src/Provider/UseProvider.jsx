// FILE: src/context/UseProvider.jsx
import { createContext, useState, useContext, useEffect } from "react";
import AxiosInstance from "../components/AxiosInstance";

const UserContext = createContext();
export const useUser = () => useContext(UserContext);

/** Try a few common me-endpoints until one works */
async function getMe() {
  const endpoints = ["user/", "users/me/", "auth/me/"];
  let lastErr;
  for (const ep of endpoints) {
    try {
      const res = await AxiosInstance.get(ep);
      return res.data;
    } catch (e) {
      lastErr = e;
      // keep trying next endpoint unless it's a hard 404/401—still keep looping
    }
  }
  throw lastErr || new Error("No /me endpoint responded");
}

/** Ensure a role string exists for ProtectedRoute */
function normalizeUser(u) {
  if (!u) return null;

  // Try common fields first
  let role =
    u.role ||
    u.user_type ||
    (Array.isArray(u.groups) && u.groups[0]?.name) ||
    (u.is_superuser || u.is_staff ? "Admin" : null);

  // Optional: map numeric role to string if backend uses numbers
  // if (typeof role === "number") role = ({1:"Admin", 2:"Teacher", 3:"Student"}[role]) || "Student";

  return { ...u, role };
}

export const UserProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    const storedUser = localStorage.getItem("user");
    return storedUser ? JSON.parse(storedUser) : null;
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const token =
    localStorage.getItem("access_token") || localStorage.getItem("token");

  const fetchUserData = async () => {
    if (!token) {
      setError("No token found. Please log in.");
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      setError(null);

      const raw = await getMe();
      const data = normalizeUser(raw);

      if (!data?.role) {
        // If your ProtectedRoute needs role, enforce a default or infer it here
        console.warn("No explicit role found on user. Set one on the backend or map here.");
      }

      setUser(data);
      localStorage.setItem("user", JSON.stringify(data));
    } catch (err) {
      console.error(err);
      const status = err?.response?.status;
      setError(err?.message || "Failed to fetch user data.");

      // Auto sign-out on 401
      if (status === 401) {
        localStorage.removeItem("access_token");
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        setUser(null);
      }
    } finally {
      setLoading(false);
    }
  };

  const refreshUser = () => fetchUserData();

  const signOut = () => {
    localStorage.removeItem("access_token");
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setUser(null);
  };

  useEffect(() => {
    // Fetch on mount if we have a token and no user in memory
    if (token && !user) fetchUserData();
  }, [token]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <UserContext.Provider value={{ user, loading, error, refreshUser, signOut }}>
      {loading ? <div>Loading...</div> : children}
    </UserContext.Provider>
  );
};
