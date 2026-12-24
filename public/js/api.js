/** REST API Client for Personal LifeOS Backend (Python Server + Static Browser-Local Fallback) */

import { handleLocalRequest } from "./local-backend.js";

const SERVER_URL_KEY = "lifeos_server_url";
const TOKEN_KEY = "lifeos_session_token";

// null = auto-detect, 'server' = Python REST backend, 'local' = browser localStorage engine
let resolvedBackendMode = null;

function isKnownStaticHost() {
  try {
    const { protocol, hostname } = window.location;
    if (protocol === "file:") return true;
    return hostname.endsWith(".github.io") || hostname === "github.io";
  } catch (_) {
    return false;
  }
}

export function isLocalBrowserMode() {
  if (getServerUrl()) return false;
  if (resolvedBackendMode === "local") return true;
  if (resolvedBackendMode === "server") return false;
  return isKnownStaticHost();
}

export function getServerUrl() {
  try {
    return (localStorage.getItem(SERVER_URL_KEY) || "").trim().replace(/\/+$/, "");
  } catch (_) {
    return "";
  }
}

export function setServerUrl(url) {
  try {
    const clean = String(url || "").trim().replace(/\/+$/, "");
    if (clean) localStorage.setItem(SERVER_URL_KEY, clean);
    else localStorage.removeItem(SERVER_URL_KEY);
    resolvedBackendMode = null;
  } catch (_) {}
}

export function setStoredToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch (_) {}
}

function getStoredToken() {
  try {
    return localStorage.getItem(TOKEN_KEY) || "";
  } catch (_) {
    return "";
  }
}

async function request(url, options = {}) {
  const base = getServerUrl();

  if (!base && (resolvedBackendMode === "local" || (resolvedBackendMode === null && isKnownStaticHost()))) {
    resolvedBackendMode = "local";
    return handleLocalRequest(url, options);
  }

  const fullUrl = base ? `${base}${url}` : url;
  const token = getStoredToken();
  const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
  if (token) headers.Authorization = `Bearer ${token}`;

  const opts = {
    credentials: base ? "include" : "same-origin",
    headers,
    ...options,
  };
  if (opts.body && typeof opts.body !== "string") {
    opts.body = JSON.stringify(opts.body);
  }

  let res;
  try {
    res = await fetch(fullUrl, opts);
  } catch (netErr) {
    if (!base && resolvedBackendMode === null) {
      resolvedBackendMode = "local";
      return handleLocalRequest(url, options);
    }
    throw netErr;
  }

  const ctype = (res.headers.get("content-type") || "").toLowerCase();
  const isJson = ctype.includes("application/json");
  if (!base && resolvedBackendMode === null && (!isJson || res.status === 404 || res.status === 405 || res.status === 501)) {
    resolvedBackendMode = "local";
    return handleLocalRequest(url, options);
  }

  if (!base && resolvedBackendMode === null) {
    resolvedBackendMode = "server";
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

export const api = {
  // Auth
  me: () => request("/api/auth/me"),
  login: async (username, password) => {
    const res = await request("/api/auth/login", { method: "POST", body: { username, password } });
    if (res.session_token && getServerUrl()) setStoredToken(res.session_token);
    return res;
  },
  register: async (username, password, display_name, brand_name) => {
    const res = await request("/api/auth/register", {
      method: "POST",
      body: { username, password, display_name, brand_name },
    });
    if (res.session_token && getServerUrl()) setStoredToken(res.session_token);
    return res;
  },
  logout: async () => {
    try {
      await request("/api/auth/logout", { method: "POST" });
    } finally {
      setStoredToken("");
    }
  },
  deviceInfo: () => request("/api/device-info"),
  updateCredentials: (payload) =>
    request("/api/auth/credentials", { method: "PUT", body: payload }),

  // Bootstrap & Data
  bootstrap: () => request("/api/bootstrap"),
  exportData: () => request("/api/export"),
  clearData: () => request("/api/clear-data", { method: "POST" }),
  resetDemo: () => request("/api/reset-demo", { method: "POST" }),
  updateSettings: (patch) =>
    request("/api/settings", { method: "PUT", body: patch }),
  markAllNotificationsRead: () =>
    request("/api/notifications/read-all", { method: "POST" }),

  // Sales
  createSale: (body) => request("/api/sales", { method: "POST", body }),
  updateSale: (id, body) => request(`/api/sales/${id}`, { method: "PUT", body }),
  deleteSale: (id) => request(`/api/sales/${id}`, { method: "DELETE" }),

  // Expenses
  createExpense: (body) => request("/api/expenses", { method: "POST", body }),
  updateExpense: (id, body) => request(`/api/expenses/${id}`, { method: "PUT", body }),
  deleteExpense: (id) => request(`/api/expenses/${id}`, { method: "DELETE" }),

  // Routines
  createRoutine: (body) => request("/api/routines", { method: "POST", body }),
  updateRoutine: (id, body) => request(`/api/routines/${id}`, { method: "PUT", body }),
  deleteRoutine: (id) => request(`/api/routines/${id}`, { method: "DELETE" }),

  // School & Study
  createStudy: (body) => request("/api/study", { method: "POST", body }),
  updateStudy: (id, body) => request(`/api/study/${id}`, { method: "PUT", body }),
  deleteStudy: (id) => request(`/api/study/${id}`, { method: "DELETE" }),

  // Calendar Events
  createEvent: (body) => request("/api/events", { method: "POST", body }),
  updateEvent: (id, body) => request(`/api/events/${id}`, { method: "PUT", body }),
  deleteEvent: (id) => request(`/api/events/${id}`, { method: "DELETE" }),

  // Savings Goals & Rules
  createGoal: (body) => request("/api/savings-goals", { method: "POST", body }),
  updateGoal: (id, body) => request(`/api/savings-goals/${id}`, { method: "PUT", body }),
  depositGoal: (id, amount) =>
    request(`/api/savings-goals/${id}/deposit`, { method: "POST", body: { amount } }),
  deleteGoal: (id) => request(`/api/savings-goals/${id}`, { method: "DELETE" }),
  updateRule: (id, body) => request(`/api/saving-rules/${id}`, { method: "PUT", body }),

  // Investments
  createInvestment: (body) => request("/api/investments", { method: "POST", body }),
  updateInvestment: (id, body) =>
    request(`/api/investments/${id}`, { method: "PUT", body }),
  deleteInvestment: (id) => request(`/api/investments/${id}`, { method: "DELETE" }),
};
