import { afterEach, describe, expect, it, vi } from "vitest";
import { getCurrentUser, signIn, signOut, signUp } from "../src/auth";

const user = { id: 7, name: "Ana", email: "ana@example.com", role: "user" };

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("auth API", () => {
  it("gets the current user with cookie credentials", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(user));
    vi.stubGlobal("fetch", fetchMock);

    await expect(getCurrentUser()).resolves.toEqual(user);
    expect(fetchMock).toHaveBeenCalledWith(
      "http://localhost:3000/auth/me",
      expect.objectContaining({
        credentials: "include",
        headers: { "Content-Type": "application/json" },
      }),
    );
  });

  it("sends credentials to sign in", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(user));
    vi.stubGlobal("fetch", fetchMock);

    await expect(signIn("ana@example.com", "secret123")).resolves.toEqual(user);
    expect(fetchMock).toHaveBeenCalledWith(
      "http://localhost:3000/auth/login",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ email: "ana@example.com", password: "secret123" }),
      }),
    );
  });

  it("registers and then signs in", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(jsonResponse({}))
      .mockResolvedValueOnce(jsonResponse(user));
    vi.stubGlobal("fetch", fetchMock);

    await expect(signUp("Ana", "ana@example.com", "secret123")).resolves.toEqual(user);
    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      "http://localhost:3000/auth/register",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ name: "Ana", email: "ana@example.com", password: "secret123" }),
      }),
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      "http://localhost:3000/auth/login",
      expect.objectContaining({ method: "POST" }),
    );
  });

  it("logs out with a POST request", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({}));
    vi.stubGlobal("fetch", fetchMock);

    await expect(signOut()).resolves.toBeUndefined();
    expect(fetchMock).toHaveBeenCalledWith(
      "http://localhost:3000/auth/logout",
      expect.objectContaining({ method: "POST" }),
    );
  });

  it("surfaces API errors and uses a helpful fallback for an unknown route", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(
      jsonResponse({ error: "Credenciales incorrectas" }, 401),
    ).mockResolvedValueOnce(new Response("", { status: 404 })));

    await expect(getCurrentUser()).rejects.toThrow("Credenciales incorrectas");
    await expect(getCurrentUser()).rejects.toThrow(
      "La API no reconoce esta ruta. Reinicia el servidor y vuelve a intentarlo.",
    );
  });

  it("uses the HTTP status fallback when an error body has no message", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse({}, 503)));

    await expect(getCurrentUser()).rejects.toThrow(
      "No se pudo completar la solicitud (HTTP 503)",
    );
  });
});
