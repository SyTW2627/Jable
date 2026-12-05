export interface AuthUser {
  id: number;
  name: string;
  email: string;
  role: string;
  createdAt?: string; // fecha de alta ("En Jable desde…")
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
    const fallback = response.status === 404
      ? "La API no reconoce esta ruta. Reinicia el servidor y vuelve a intentarlo."
      : `No se pudo completar la solicitud (HTTP ${response.status})`;
    throw new Error(body?.error ?? fallback);
  }
  return response;
}

export async function getCurrentUser() {
  const response = await request("/me");
  return await response.json() as AuthUser;
}

export async function signIn(email: string, password: string) {
  const response = await request("/login", { method: "POST", body: JSON.stringify({ email, password }) });
  return await response.json() as AuthUser;
}

export async function signUp(name: string, email: string, password: string) {
  await request("/register", { method: "POST", body: JSON.stringify({ name, email, password }) });
  return signIn(email, password);
}

export async function signOut() {
  await request("/logout", { method: "POST" });
}