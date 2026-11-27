export const API_URL = import.meta.env.VITE_API_URL ?? "";

export type Role = "client" | "analyst" | "admin";
export type User = {
  id: number;
  login: string;
  role: Role;
  first_name?: string;
  last_name?: string;
  email?: string;
  phone?: string;
  address?: string;
  avatar_url?: string;
  created_at?: string;
};

const TOKEN_KEY = "efa_token";
const USER_KEY = "efa_user";

let accessToken: string | null = localStorage.getItem(TOKEN_KEY);

export function getStoredUser(): User | null {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? (JSON.parse(raw) as User) : null;
  } catch {
    return null;
  }
}

export function setAccessToken(token: string | null) {
  accessToken = token;
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export function setSession(token: string | null, user: User | null) {
  accessToken = token;
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
  if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
  else localStorage.removeItem(USER_KEY);
}

export function updateStoredUser(user: User) {
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearSession() {
  setSession(null, null);
}

export async function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  if (accessToken) headers.set("Authorization", `Bearer ${accessToken}`);
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  return fetch(`${API_URL}${path}`, { ...init, headers });
}

export async function login(loginName: string, password: string) {
  const res = await apiFetch("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ login: loginName, password }),
  });
  if (!res.ok) throw new Error("Неверный логин или пароль");
  const data = await res.json();
  setSession(data.token, data.user);
  return data.user as User;
}

export async function register(loginName: string, password: string) {
  const res = await apiFetch("/api/auth/register", {
    method: "POST",
    body: JSON.stringify({ login: loginName, password }),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error === "login_taken" ? "Такой e-mail уже зарегистрирован" : "Ошибка регистрации");
  }
  const data = await res.json();
  setSession(data.token, data.user);
  return data.user as User;
}

export function getTrackerSessionId(): string {
  const KEY = "efa_session_id";
  let id = sessionStorage.getItem(KEY);
  if (!id) {
    id = crypto.randomUUID();
    sessionStorage.setItem(KEY, id);
  }
  return id;
}
