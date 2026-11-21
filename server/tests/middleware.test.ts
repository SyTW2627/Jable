import type { Response, NextFunction } from "express";
import { describe, expect, it, vi } from "vitest";
import { requireRole } from "../src/middleware/auth.js";

function responseWithRole(role: "USER" | "ADMIN") {
  return {
    locals: { session: { userId: 1, role } },
    status: vi.fn().mockReturnThis(),
    json: vi.fn(),
  } as unknown as Response;
}

describe("requireRole", () => {
  it("calls next when the session has the required role", () => {
    const response = responseWithRole("ADMIN");
    const next = vi.fn() as NextFunction;

    requireRole("ADMIN")({} as never, response, next);

    expect(next).toHaveBeenCalledOnce();
    expect(response.status).not.toHaveBeenCalled();
  });

  it("returns 403 when the session role does not match", () => {
    const response = responseWithRole("USER");
    const next = vi.fn() as NextFunction;

    requireRole("ADMIN")({} as never, response, next);

    expect(response.status).toHaveBeenCalledWith(403);
    expect(response.json).toHaveBeenCalledWith({ error: "No tienes permiso" });
    expect(next).not.toHaveBeenCalled();
  });
});
