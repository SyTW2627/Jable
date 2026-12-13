import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { readdir, rm } from "node:fs/promises";

// Las fotos subidas en los tests van a una carpeta temporal (antes de importar la app, que sirve /uploads)
const uploads = vi.hoisted(() => {
  const dir = `${process.env.TMPDIR ?? "/tmp"}/jable-test-uploads-${process.pid}`;
  process.env.UPLOADS_DIR = dir;
  return { dir };
});

const mocks = vi.hoisted(() => ({
  refreshConditions: vi.fn(),
  prisma: {
    user: {
      findUnique: vi.fn(),
      create: vi.fn(),
    },
    beach: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    conditions: {
      findMany: vi.fn(),
    },
    preferences: {
      upsert: vi.fn(),
    },
    favorite: {
      findMany: vi.fn(),
      upsert: vi.fn(),
      deleteMany: vi.fn(),
    },
    report: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      delete: vi.fn(),
    },
    reportVote: {
      findUnique: vi.fn(),
      create: vi.fn(),
      delete: vi.fn(),
      count: vi.fn(),
    },
  },
}));

vi.mock("../src/db.js", () => ({ prisma: mocks.prisma }));
// El panel de administración pide las condiciones de una playa nueva: en los tests no se llama a Open-Meteo
vi.mock("../src/conditions/refresh.js", () => ({ refreshConditions: mocks.refreshConditions }));

import { app } from "../src/app.js";

const password = "test-password";
const publicUser = { id: 1, email: "ana@example.com", name: "Ana", role: "USER" };
let userRecord: typeof publicUser & { passwordHash: string };
let server: ReturnType<typeof app.listen>;
let baseUrl: string;

async function request(path: string, init?: RequestInit) {
  const response = await fetch(`${baseUrl}${path}`, init);
  const body = response.status === 204 ? null : await response.json();
  return { response, body };
}

function authCookie(role = "USER") {
  const token = jwt.sign({ userId: 1, role }, process.env.JWT_SECRET!);
  return `token=${token}`;
}

beforeAll(async () => {
  userRecord = { ...publicUser, passwordHash: await bcrypt.hash(password, 4) };
  server = app.listen(0);
  await once(server, "listening");
  const address = server.address() as AddressInfo;
  baseUrl = `http://127.0.0.1:${address.port}`;
});

afterAll(async () => {
  await rm(uploads.dir, { recursive: true, force: true });
  await rm(process.env.CLIENT_DIST!, { recursive: true, force: true });
  await new Promise<void>((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  });
});

beforeEach(() => {
  vi.resetAllMocks();
  mocks.prisma.user.findUnique.mockResolvedValue(null);
  mocks.prisma.user.create.mockResolvedValue(publicUser);
  mocks.prisma.beach.findMany.mockResolvedValue([]);
  mocks.prisma.beach.findUnique.mockResolvedValue(null);
  mocks.prisma.preferences.upsert.mockResolvedValue({ wantsSurf: false });
  mocks.refreshConditions.mockResolvedValue({ beaches: 41, saved: 0, deleted: 0, errors: [] });
});

describe("health and beach routes", () => {
  it("reports a healthy server", async () => {
    const { response, body } = await request("/health");
    expect(response.status).toBe(200);
    expect(body).toEqual({ status: "ok" });
  });

  it("returns beaches ordered by name with the conditions of the current hour", async () => {
    vi.useFakeTimers({ now: new Date("2026-11-21T13:42:00Z"), toFake: ["Date"] });
    const current = { time: "2026-11-21T13:00:00.000Z", waveHeight: 0.4 };
    mocks.prisma.beach.findMany.mockResolvedValue([
      { slug: "playa-a", conditions: [current], reports: [{ type: "JELLYFISH", level: 2, createdAt: "2026-11-21T12:00:00.000Z" }] },
      { slug: "playa-b", conditions: [], reports: [] },
    ]);

    const { response, body } = await request("/beaches");
    vi.useRealTimers();

    expect(response.status).toBe(200);
    expect(body).toEqual([
      { slug: "playa-a", current, reports: [{ type: "JELLYFISH", level: 2, createdAt: "2026-11-21T12:00:00.000Z" }] },
      { slug: "playa-b", current: null, reports: [] }, // sin datos del cron todavía
    ]);
    const args = mocks.prisma.beach.findMany.mock.calls[0]![0];
    expect(args.orderBy).toEqual({ name: "asc" });
    expect(args.include.conditions.where).toEqual({ time: new Date("2026-11-21T13:00:00Z") });
    expect(args.include.reports.where).toEqual({ expiresAt: { gt: new Date("2026-11-21T13:42:00Z") } }); // solo vigentes
  });

  it("returns the hourly conditions of a beach from the last 24 hours on", async () => {
    vi.useFakeTimers({ now: new Date("2026-11-21T13:42:00Z"), toFake: ["Date"] });
    const hours = [{ time: "2026-11-21T13:00:00.000Z", waveHeight: 0.4 }];
    mocks.prisma.beach.findUnique.mockResolvedValue({ id: 7 });
    mocks.prisma.conditions.findMany.mockResolvedValue(hours);

    const { response, body } = await request("/beaches/playa-a/conditions");
    vi.useRealTimers();

    expect(response.status).toBe(200);
    expect(body).toEqual(hours);
    expect(mocks.prisma.conditions.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { beachId: 7, time: { gte: new Date("2026-11-20T13:42:00Z") } },
      orderBy: { time: "asc" },
    }));
  });

  it("returns 404 for the conditions of a beach that does not exist", async () => {
    const { response, body } = await request("/beaches/not-found/conditions");

    expect(response.status).toBe(404);
    expect(body).toEqual({ error: "Playa no encontrada" });
    expect(mocks.prisma.conditions.findMany).not.toHaveBeenCalled();
  });

  it("returns a beach by slug or a 404 when it does not exist", async () => {
    const beach = { slug: "playa-a", name: "Playa A" };
    mocks.prisma.beach.findUnique
      .mockResolvedValueOnce(beach)
      .mockResolvedValueOnce(null);

    const found = await request("/beaches/playa-a");
    const missing = await request("/beaches/not-found");

    expect(found.response.status).toBe(200);
    expect(found.body).toEqual(beach);
    expect(missing.response.status).toBe(404);
    expect(missing.body).toEqual({ error: "Playa no encontrada" });
    expect(mocks.prisma.beach.findUnique).toHaveBeenNthCalledWith(
      1,
      { where: { slug: "playa-a" } },
    );
  });
});

describe("authentication routes", () => {
  it.each([
    [{ email: "invalid", name: "Ana", password }, "Email no válido"],
    [{ email: "ana@example.com", name: "  ", password }, "El nombre es obligatorio"],
    [{ email: "ana@example.com", name: "Ana", password: "short" }, "La contraseña debe tener al menos 8 caracteres"],
  ])("rejects invalid registration data", async (body, error) => {
    const { response, body: result } = await request("/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    expect(response.status).toBe(400);
    expect(result).toEqual({ error });
    expect(mocks.prisma.user.findUnique).not.toHaveBeenCalled();
  });

  it("normalizes registration values and creates default preferences", async () => {
    mocks.prisma.user.create.mockResolvedValue(publicUser);

    const { response, body } = await request("/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "Ana@Example.com", name: " Ana ", password }),
    });

    expect(response.status).toBe(201);
    expect(body).toEqual(publicUser);
    expect(mocks.prisma.user.findUnique).toHaveBeenCalledWith({
      where: { email: "ana@example.com" },
    });
    const createCall = mocks.prisma.user.create.mock.calls[0]?.[0];
    if (!createCall) throw new Error("Expected Prisma user.create to be called");
    expect(createCall.data).toMatchObject({
      email: "ana@example.com",
      name: "Ana",
      preferences: { create: {} },
    });
    expect(await bcrypt.compare(password, createCall.data.passwordHash)).toBe(true);
  });

  it("rejects duplicate registration", async () => {
    mocks.prisma.user.findUnique.mockResolvedValue(userRecord);

    const { response, body } = await request("/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: publicUser.email, name: "Ana", password }),
    });

    expect(response.status).toBe(409);
    expect(body).toEqual({ error: "Ya existe una cuenta con ese email" });
    expect(mocks.prisma.user.create).not.toHaveBeenCalled();
  });

  it("rejects incomplete or incorrect login credentials", async () => {
    const missing = await request("/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: publicUser.email }),
    });
    expect(missing.response.status).toBe(400);

    mocks.prisma.user.findUnique.mockResolvedValueOnce(null).mockResolvedValueOnce(userRecord);
    const unknownUser = await request("/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: publicUser.email, password }),
    });
    const wrongPassword = await request("/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: publicUser.email, password: "wrong-password" }),
    });

    expect(unknownUser.response.status).toBe(401);
    expect(wrongPassword.response.status).toBe(401);
    expect(wrongPassword.body).toEqual({ error: "Email o contraseña incorrectos" });
  });

  it("logs in, sets a session cookie, and returns only public user fields", async () => {
    mocks.prisma.user.findUnique.mockResolvedValue(userRecord);

    const { response, body } = await request("/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: " ANA@EXAMPLE.COM ", password }),
    });

    expect(response.status).toBe(200);
    expect(body).toEqual(publicUser);
    const cookie = response.headers.get("set-cookie");
    expect(cookie).toContain("token=");
    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("SameSite=Lax");
    expect(mocks.prisma.user.findUnique).toHaveBeenCalledWith({
      where: { email: "ana@example.com" },
    });
  });

  it("clears the session cookie on logout", async () => {
    const { response } = await request("/auth/logout", { method: "POST" });
    expect(response.status).toBe(204);
    expect(response.headers.get("set-cookie")).toContain("token=");
    expect(response.headers.get("set-cookie")).toContain("Expires=");
  });

  it("requires a valid session and returns the current user", async () => {
    const unauthorized = await request("/auth/me");
    const invalidSession = await request("/auth/me", {
      headers: { Cookie: "token=invalid-token" },
    });
    expect(unauthorized.response.status).toBe(401);
    expect(unauthorized.body).toEqual({ error: "Tienes que iniciar sesión" });
    expect(invalidSession.response.status).toBe(401);
    expect(invalidSession.body).toEqual({ error: "Tienes que iniciar sesión" });

    mocks.prisma.user.findUnique.mockResolvedValue(publicUser);
    const current = await request("/auth/me", { headers: { Cookie: authCookie() } });
    expect(current.response.status).toBe(200);
    expect(current.body).toEqual(publicUser);
    expect(mocks.prisma.user.findUnique).toHaveBeenCalledWith({
      where: { id: 1 },
      select: { id: true, email: true, name: true, role: true, createdAt: true },
    });
  });

  it("clears a valid session when its user no longer exists", async () => {
    const { response, body } = await request("/auth/me", { headers: { Cookie: authCookie() } });
    expect(response.status).toBe(401);
    expect(body).toEqual({ error: "Tienes que iniciar sesión" });
    expect(response.headers.get("set-cookie")).toContain("Expires=");
  });
});

describe("preference routes", () => {
  it("requires a session", async () => {
    const { response, body } = await request("/preferences");
    expect(response.status).toBe(401);
    expect(body).toEqual({ error: "Tienes que iniciar sesión" });
    expect(mocks.prisma.preferences.upsert).not.toHaveBeenCalled();
  });

  it("gets or creates preferences for the authenticated user", async () => {
    const preferences = { wantsSurf: true, preferredSurface: "SAND" };
    mocks.prisma.preferences.upsert.mockResolvedValue(preferences);

    const { response, body } = await request("/preferences", {
      headers: { Cookie: authCookie() },
    });

    expect(response.status).toBe(200);
    expect(body).toEqual(preferences);
    expect(mocks.prisma.preferences.upsert).toHaveBeenCalledWith({
      where: { userId: 1 },
      update: {},
      create: { userId: 1 },
      omit: { id: true, userId: true },
    });
  });

  it("updates valid numeric, boolean, nullable, and surface preferences", async () => {
    const patch = {
      maxWaveHeight: 1.5,
      maxWindSpeed: null,
      minWaterTemperature: 20,
      preferredSurface: "MIXED",
      wantsCalmWater: true,
      wantsSurf: false,
      needsAccessible: true,
      needsLifeguard: false,
      wantsNudism: true,
      wantsBlueFlag: false,
      wantsBeachBar: true,
      needsParking: true,
      needsDogs: false,
      plans: ["calm", "kids"],
    };
    mocks.prisma.preferences.upsert.mockResolvedValue(patch);

    const { response, body } = await request("/preferences", {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: authCookie() },
      body: JSON.stringify(patch),
    });

    expect(response.status).toBe(200);
    expect(body).toEqual(patch);
    expect(mocks.prisma.preferences.upsert).toHaveBeenCalledWith({
      where: { userId: 1 },
      update: patch,
      create: { userId: 1, ...patch },
      omit: { id: true, userId: true },
    });
  });

  it.each([
    [{ maxWaveHeight: -1 }, "maxWaveHeight"],
    [{ maxWindSpeed: "20" }, "maxWindSpeed"],
    [{ wantsSurf: 1 }, "wantsSurf"],
    [{ preferredSurface: "WOOD" }, "preferredSurface"],
    [{ unexpected: true }, "unexpected"],
    [{ plans: "calm" }, "plans"],                // no es una lista
    [{ plans: ["calm", "snorkel"] }, "plans"],   // plan desconocido
    [{ plans: ["surf", "surf"] }, "plans"],      // repetido
  ])("rejects invalid preference values without writing", async (patch, field) => {
    const { response, body } = await request("/preferences", {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: authCookie() },
      body: JSON.stringify(patch),
    });

    expect(response.status).toBe(400);
    expect(body).toEqual({ error: `Valor no válido para ${field}` });
    expect(mocks.prisma.preferences.upsert).not.toHaveBeenCalled();
  });
});

describe("favorite routes", () => {
  const json = { "Content-Type": "application/json", Cookie: "" };
  const withSession = () => ({ ...json, Cookie: authCookie() });

  it("requires a session", async () => {
    const { response } = await request("/favorites");
    expect(response.status).toBe(401);
    expect(mocks.prisma.favorite.findMany).not.toHaveBeenCalled();
  });

  it("lists the user's favorite beaches by slug, newest first", async () => {
    mocks.prisma.favorite.findMany.mockResolvedValue([{ beach: { slug: "el-duque" } }, { beach: { slug: "benijo" } }]);

    const { response, body } = await request("/favorites", { headers: withSession() });

    expect(response.status).toBe(200);
    expect(body).toEqual(["el-duque", "benijo"]);
    expect(mocks.prisma.favorite.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { userId: 1 },
      orderBy: { createdAt: "desc" },
    }));
  });

  it("saves a favorite without duplicating it", async () => {
    mocks.prisma.beach.findUnique.mockResolvedValue({ id: 7 });

    const { response } = await request("/favorites/el-duque", { method: "PUT", headers: withSession() });

    expect(response.status).toBe(204);
    expect(mocks.prisma.favorite.upsert).toHaveBeenCalledWith({
      where: { userId_beachId: { userId: 1, beachId: 7 } },
      update: {},
      create: { userId: 1, beachId: 7 },
    });
  });

  it("removes a favorite", async () => {
    mocks.prisma.beach.findUnique.mockResolvedValue({ id: 7 });

    const { response } = await request("/favorites/el-duque", { method: "DELETE", headers: withSession() });

    expect(response.status).toBe(204);
    expect(mocks.prisma.favorite.deleteMany).toHaveBeenCalledWith({ where: { userId: 1, beachId: 7 } });
  });

  it("returns 404 for a beach that does not exist", async () => {
    const saved = await request("/favorites/no-existe", { method: "PUT", headers: withSession() });
    const removed = await request("/favorites/no-existe", { method: "DELETE", headers: withSession() });

    expect(saved.response.status).toBe(404);
    expect(removed.response.status).toBe(404);
    expect(mocks.prisma.favorite.upsert).not.toHaveBeenCalled();
    expect(mocks.prisma.favorite.deleteMany).not.toHaveBeenCalled();
  });
});

describe("report routes", () => {
  const withSession = (role = "USER") => ({ "Content-Type": "application/json", Cookie: authCookie(role) });
  const row = {
    id: 3, type: "JELLYFISH", level: 2, comment: "En la zona de las rocas",
    createdAt: new Date("2026-12-05T10:00:00Z"), expiresAt: new Date("2026-12-05T16:00:00Z"),
    userId: 7, user: { name: "Carla Rodríguez" }, _count: { votes: 4 }, votes: [],
  };

  it("lists the active reports of a beach, also without a session, without the authors' full names", async () => {
    mocks.prisma.beach.findUnique.mockResolvedValue({ id: 9 });
    mocks.prisma.report.findMany.mockResolvedValue([row]);

    const { response, body } = await request("/beaches/el-duque/reports");

    expect(response.status).toBe(200);
    expect(body).toEqual([expect.objectContaining({ id: 3, author: "Carla R.", usefulCount: 4, votedByMe: false, mine: false })]);
    expect(mocks.prisma.report.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { beachId: 9, expiresAt: { gt: expect.any(Date) } },
      orderBy: { createdAt: "desc" },
    }));
  });

  it("needs a session to report", async () => {
    const { response } = await request("/beaches/el-duque/reports", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type: "CROWDED" }),
    });
    expect(response.status).toBe(401);
    expect(mocks.prisma.report.create).not.toHaveBeenCalled();
  });

  it("creates a report whose expiry depends on its type", async () => {
    vi.useFakeTimers({ now: new Date("2026-12-05T12:00:00Z"), toFake: ["Date"] });
    mocks.prisma.beach.findUnique.mockResolvedValue({ id: 9 });
    mocks.prisma.report.findFirst.mockResolvedValue(null);
    mocks.prisma.report.create.mockResolvedValue({ ...row, userId: 1, user: { name: "Ana" }, _count: { votes: 0 } });

    const { response, body } = await request("/beaches/el-duque/reports", {
      method: "POST", headers: withSession(), body: JSON.stringify({ type: "JELLYFISH", level: 2, comment: "En la zona de las rocas" }),
    });
    vi.useRealTimers();

    expect(response.status).toBe(201);
    expect(body).toMatchObject({ mine: true, author: "Ana" });
    expect(mocks.prisma.report.create.mock.calls[0]![0].data).toEqual({
      type: "JELLYFISH", level: 2, comment: "En la zona de las rocas", userId: 1, beachId: 9,
      expiresAt: new Date("2026-12-05T18:00:00Z"), // medusas: 6 h
    });
  });

  it("rejects invalid reports and a second active report of the same type", async () => {
    mocks.prisma.beach.findUnique.mockResolvedValue({ id: 9 });

    const invalid = await request("/beaches/el-duque/reports", { method: "POST", headers: withSession(), body: JSON.stringify({ type: "OTHER" }) });
    mocks.prisma.report.findFirst.mockResolvedValue({ id: 1 });
    const duplicate = await request("/beaches/el-duque/reports", { method: "POST", headers: withSession(), body: JSON.stringify({ type: "CROWDED" }) });

    expect(invalid.response.status).toBe(400);
    expect(duplicate.response.status).toBe(409);
    expect(duplicate.body).toEqual({ error: "Ya tienes un reporte de este tipo vigente en esta playa" });
    expect(mocks.prisma.report.create).not.toHaveBeenCalled();
  });

  it("returns 404 for the reports of a beach that does not exist", async () => {
    const list = await request("/beaches/no-existe/reports");
    const create = await request("/beaches/no-existe/reports", { method: "POST", headers: withSession(), body: JSON.stringify({ type: "CROWDED" }) });
    expect(list.response.status).toBe(404);
    expect(create.response.status).toBe(404);
  });

  it("toggles useful on someone else's report", async () => {
    mocks.prisma.report.findUnique.mockResolvedValue({ id: 3, userId: 7 });
    mocks.prisma.reportVote.findUnique.mockResolvedValueOnce(null).mockResolvedValueOnce({ userId: 1, reportId: 3 });
    mocks.prisma.reportVote.count.mockResolvedValueOnce(5).mockResolvedValueOnce(4);

    const marked = await request("/reports/3/useful", { method: "POST", headers: withSession() });
    const unmarked = await request("/reports/3/useful", { method: "POST", headers: withSession() });

    expect(marked.body).toEqual({ usefulCount: 5, votedByMe: true });
    expect(unmarked.body).toEqual({ usefulCount: 4, votedByMe: false });
    expect(mocks.prisma.reportVote.create).toHaveBeenCalledWith({ data: { userId: 1, reportId: 3 } });
    expect(mocks.prisma.reportVote.delete).toHaveBeenCalledWith({ where: { userId_reportId: { userId: 1, reportId: 3 } } });
  });

  it("does not let you mark your own report as useful", async () => {
    mocks.prisma.report.findUnique.mockResolvedValue({ id: 3, userId: 1 });

    const { response } = await request("/reports/3/useful", { method: "POST", headers: withSession() });

    expect(response.status).toBe(400);
    expect(mocks.prisma.reportVote.create).not.toHaveBeenCalled();
  });

  it("lets only the author or an admin delete a report", async () => {
    mocks.prisma.report.findUnique.mockResolvedValue({ id: 3, userId: 7 });

    const stranger = await request("/reports/3", { method: "DELETE", headers: withSession("USER") });
    const admin = await request("/reports/3", { method: "DELETE", headers: withSession("ADMIN") });

    expect(stranger.response.status).toBe(403);
    expect(admin.response.status).toBe(204);
    expect(mocks.prisma.report.delete).toHaveBeenCalledTimes(1);
  });

  it("lets the author delete their own report", async () => {
    mocks.prisma.report.findUnique.mockResolvedValue({ id: 3, userId: 1 });

    const { response } = await request("/reports/3", { method: "DELETE", headers: withSession() });

    expect(response.status).toBe(204);
  });

  it("returns 404 for a report that does not exist", async () => {
    mocks.prisma.report.findUnique.mockResolvedValue(null);
    const missing = await request("/reports/99", { method: "DELETE", headers: withSession() });
    const notANumber = await request("/reports/abc/useful", { method: "POST", headers: withSession() });
    expect(missing.response.status).toBe(404);
    expect(notANumber.response.status).toBe(404);
  });

  it("lists your reports with their beach and how useful they were", async () => {
    mocks.prisma.report.findMany.mockResolvedValue([
      { id: 3, type: "CROWDED", level: null, comment: null, createdAt: "2026-12-05T10:00:00.000Z",
        expiresAt: "2026-12-05T13:00:00.000Z", beach: { name: "El Duque", slug: "el-duque" }, _count: { votes: 2 } },
    ]);

    const { response, body } = await request("/reports/mine", { headers: withSession() });

    expect(response.status).toBe(200);
    expect(body).toEqual([expect.objectContaining({ id: 3, beach: { name: "El Duque", slug: "el-duque" }, usefulCount: 2 })]);
    expect(mocks.prisma.report.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { userId: 1 } }));
  });
});

describe("admin routes", () => {
  const as = (role: string) => ({ "Content-Type": "application/json", Cookie: authCookie(role) });
  const newBeach = { name: "Playa de El Médano", municipality: "Granadilla de Abona", latitude: 28.044, longitude: -16.537 };

  it("needs a session and the ADMIN role", async () => {
    const anonymous = await request("/admin/beaches", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(newBeach),
    });
    const user = await request("/admin/beaches", { method: "POST", headers: as("USER"), body: JSON.stringify(newBeach) });

    expect(anonymous.response.status).toBe(401);
    expect(user.response.status).toBe(403);
    expect(mocks.prisma.beach.create).not.toHaveBeenCalled();
  });

  it("creates a beach with a slug from its name and asks for its conditions", async () => {
    mocks.prisma.beach.findFirst.mockResolvedValue(null);
    mocks.prisma.beach.create.mockImplementation(({ data }) => Promise.resolve({ id: 41, ...data }));

    const { response, body } = await request("/admin/beaches", {
      method: "POST", headers: as("ADMIN"), body: JSON.stringify({ ...newBeach, hasLifeguard: true, surface: null }),
    });

    expect(response.status).toBe(201);
    expect(body).toEqual(expect.objectContaining({ slug: "playa-de-el-medano", osmId: "manual/playa-de-el-medano", island: "TENERIFE" }));
    expect(mocks.prisma.beach.create).toHaveBeenCalledWith({
      data: { ...newBeach, island: "TENERIFE", hasLifeguard: true, surface: null, slug: "playa-de-el-medano", osmId: "manual/playa-de-el-medano" },
    });
    expect(mocks.refreshConditions).toHaveBeenCalledOnce();
  });

  it("still creates the beach if Open-Meteo fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    mocks.prisma.beach.findFirst.mockResolvedValue(null);
    mocks.prisma.beach.create.mockResolvedValue({ id: 41 });
    mocks.refreshConditions.mockRejectedValue(new Error("Open-Meteo no respondió"));

    const { response } = await request("/admin/beaches", { method: "POST", headers: as("ADMIN"), body: JSON.stringify(newBeach) });

    expect(response.status).toBe(201);
  });

  it("rejects invalid data with the reason", async () => {
    const { response, body } = await request("/admin/beaches", {
      method: "POST", headers: as("ADMIN"), body: JSON.stringify({ ...newBeach, latitude: -16.5 }),
    });

    expect(response.status).toBe(400);
    expect(body.error).toMatch(/latitud/);
    expect(mocks.prisma.beach.create).not.toHaveBeenCalled();
  });

  it("rejects a name without letters or numbers", async () => {
    const { response } = await request("/admin/beaches", {
      method: "POST", headers: as("ADMIN"), body: JSON.stringify({ ...newBeach, name: "¡¡¡" }),
    });
    expect(response.status).toBe(400);
  });

  it("returns 409 if the name or the OpenStreetMap id are already used", async () => {
    mocks.prisma.beach.findFirst.mockResolvedValueOnce({ slug: "playa-de-el-medano" });
    const sameName = await request("/admin/beaches", { method: "POST", headers: as("ADMIN"), body: JSON.stringify(newBeach) });

    mocks.prisma.beach.findFirst.mockResolvedValueOnce({ slug: "el-medano" });
    const sameOsm = await request("/admin/beaches", {
      method: "POST", headers: as("ADMIN"), body: JSON.stringify({ ...newBeach, osmId: "way/123" }),
    });

    expect(sameName.response.status).toBe(409);
    expect(sameName.body.error).toBe("Ya hay una playa con ese nombre");
    expect(sameOsm.response.status).toBe(409);
    expect(sameOsm.body.error).toMatch(/OpenStreetMap/);
    expect(mocks.prisma.beach.findFirst).toHaveBeenLastCalledWith({
      where: { OR: [{ slug: "playa-de-el-medano" }, { osmId: "way/123" }] }, select: { slug: true },
    });
  });

  it("edits only the fields sent and keeps the slug", async () => {
    mocks.prisma.beach.findUnique.mockResolvedValue({ id: 5 });
    mocks.prisma.beach.update.mockResolvedValue({ id: 5, slug: "el-duque", orientation: 230 });

    const { response, body } = await request("/admin/beaches/el-duque", {
      method: "PATCH", headers: as("ADMIN"), body: JSON.stringify({ orientation: 230, blueFlag: null }),
    });

    expect(response.status).toBe(200);
    expect(body).toEqual({ id: 5, slug: "el-duque", orientation: 230 });
    expect(mocks.prisma.beach.update).toHaveBeenCalledWith({ where: { id: 5 }, data: { orientation: 230, blueFlag: null } });
    expect(mocks.refreshConditions).not.toHaveBeenCalled();
  });

  it("asks for new conditions when a beach is moved", async () => {
    mocks.prisma.beach.findUnique.mockResolvedValue({ id: 5 });
    mocks.prisma.beach.update.mockResolvedValue({ id: 5 });

    await request("/admin/beaches/el-duque", { method: "PATCH", headers: as("ADMIN"), body: JSON.stringify({ latitude: 28.09 }) });

    expect(mocks.refreshConditions).toHaveBeenCalledOnce();
  });

  it("returns 404 and 400 when editing a missing beach or with invalid data", async () => {
    const missing = await request("/admin/beaches/no-existe", { method: "PATCH", headers: as("ADMIN"), body: JSON.stringify({ orientation: 90 }) });

    mocks.prisma.beach.findUnique.mockResolvedValue({ id: 5 });
    const invalid = await request("/admin/beaches/el-duque", { method: "PATCH", headers: as("ADMIN"), body: JSON.stringify({ slug: "otro" }) });

    expect(missing.response.status).toBe(404);
    expect(invalid.response.status).toBe(400);
    expect(mocks.prisma.beach.update).not.toHaveBeenCalled();
  });
});

describe("photo uploads", () => {
  const jpeg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(100)]);
  const upload = (body: Buffer, type: string, role = "ADMIN") =>
    request("/admin/photos", { method: "POST", headers: { "Content-Type": type, Cookie: authCookie(role) }, body: new Uint8Array(body) });

  it("saves a photo with a random name and serves it", async () => {
    const { response, body } = await upload(jpeg, "image/jpeg");

    expect(response.status).toBe(201);
    expect(body.url).toMatch(/^\/uploads\/[0-9a-f-]{36}\.jpg$/);
    expect(await readdir(uploads.dir)).toContain(body.url.split("/")[2]);

    const served = await fetch(`${baseUrl}${body.url}`);
    expect(served.status).toBe(200);
    expect(Buffer.from(await served.arrayBuffer()).equals(jpeg)).toBe(true);
  });

  it("decides the type by the file's bytes, not by what the browser says", async () => {
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]);
    const webp = Buffer.concat([Buffer.from("RIFF"), Buffer.alloc(4), Buffer.from("WEBP")]);

    expect((await upload(png, "image/jpeg")).body.url).toMatch(/\.png$/);
    expect((await upload(webp, "image/webp")).body.url).toMatch(/\.webp$/);
    expect((await upload(Buffer.from("<script>alert(1)</script>"), "image/png")).response.status).toBe(400);
    expect((await upload(jpeg, "text/plain")).response.status).toBe(400);
  });

  it("rejects photos over 5 MB and users who are not administrators", async () => {
    const big = Buffer.concat([jpeg, Buffer.alloc(5 * 1024 * 1024)]);
    const tooBig = await upload(big, "image/jpeg");

    expect(tooBig.response.status).toBe(413);
    expect(tooBig.body.error).toMatch(/5 MB/);
    expect((await upload(jpeg, "image/jpeg", "USER")).response.status).toBe(403);
  });
});

describe("compiled web (production)", () => {
  const asBrowser = { Accept: "text/html,application/xhtml+xml,*/*;q=0.8" };

  it("serves the web's files", async () => {
    const response = await fetch(`${baseUrl}/assets/app.js`);
    expect(response.status).toBe(200);
    expect(await response.text()).toBe("console.log('jable');");
  });

  it("returns index.html when the browser opens or reloads any page of the web", async () => {
    for (const path of ["/", "/playas/el-duque", "/perfil/favoritas", "/admin", "/admin/playas/el-duque"]) {
      const response = await fetch(`${baseUrl}${path}`, { headers: asBrowser });
      expect(response.status, path).toBe(200);
      expect(response.headers.get("content-type")).toMatch(/text\/html/);
      expect(await response.text()).toContain("<title>Jable</title>");
    }
  });

  it("keeps answering the API with JSON to the app's requests", async () => {
    mocks.prisma.beach.findMany.mockResolvedValue([]);

    const beaches = await request("/beaches");
    const admin = await request("/admin/beaches", { method: "POST" });

    expect(beaches.response.status).toBe(200);
    expect(beaches.body).toEqual([]);
    expect(admin.response.status).toBe(401);
  });
});
