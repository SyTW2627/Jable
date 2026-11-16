export interface AuthUser {
  id: number;
  name: string;
  email: string;
  role: string;
}

const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:3000";

async function request(path: string, options: RequestInit = {}) {
  const response = await fetch(`${API_URL}/auth${path}`, {
    ...options,
    credentials: "include",
    headers: { "Content-Type": "application/json", ...options.headers },
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null) as { error?: string } | null;
    throw new Error(body?.error ?? "No se pudo completar la solicitud");
  }
  return response;
}

export async function getCurrentUser() {
  const response = await request("/me");
  return (await response.json() as { user: AuthUser | null }).user;
}

export async function signIn(email: string, password: string) {
  const response = await request("/signin", { method: "POST", body: JSON.stringify({ email, password }) });
  return (await response.json() as { user: AuthUser }).user;
}

export async function signUp(name: string, email: string, password: string) {
  const response = await request("/signup", { method: "POST", body: JSON.stringify({ name, email, password }) });
  return (await response.json() as { user: AuthUser }).user;
}

export async function signOut() {
  await request("/signout", { method: "POST" });
}