import axios from "axios";

const baseURL = import.meta.env.VITE_API_URL || "/api/v1";
const authHttp = axios.create({ baseURL, withCredentials: true, timeout: 15000 });
export const api = axios.create({ baseURL, withCredentials: true, timeout: 15000 });

let session = null;
let pendingRefresh;
let epoch = 0;
const listeners = new Set();
const refreshLock = "campusflow-session";

export const readSession = () => session;

export function subscribeSession(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function publish(value) {
  session = value;
  for (const listener of listeners) listener();
}

function withSessionLock(action) {
  return navigator.locks ? navigator.locks.request(refreshLock, action) : action();
}

export async function signIn(credentials) {
  const requestEpoch = ++epoch;
  const data = await withSessionLock(async () => {
    const response = await authHttp.post("/auth/login", credentials);
    return response.data.data;
  });
  if (requestEpoch === epoch) publish(data);
  return data;
}

export async function signOut() {
  epoch += 1;
  publish(null);
  await withSessionLock(() => authHttp.post("/auth/logout"));
}

export function refreshSession() {
  if (pendingRefresh) return pendingRefresh;
  const requestEpoch = epoch;

  pendingRefresh = withSessionLock(async () => {
    try {
      if (requestEpoch !== epoch) return session;
      const { data } = await authHttp.post("/auth/refresh");
      if (requestEpoch === epoch) publish(data.data);
      return session;
    } catch (error) {
      if (requestEpoch === epoch && [401, 403].includes(error.response?.status)) publish(null);
      throw error;
    }
  }).finally(() => { pendingRefresh = undefined; });

  return pendingRefresh;
}

api.interceptors.request.use((config) => {
  if (session?.accessToken) config.headers.set("Authorization", `Bearer ${session.accessToken}`);
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    if (error.response?.status !== 401 || !original || original.retried || !session) throw error;

    original.retried = true;
    const sent = original.headers.get("Authorization");
    const current = `Bearer ${session.accessToken}`;
    const next = sent === current ? await refreshSession() : session;
    if (!next) throw error;
    return api.request(original);
  }
);
