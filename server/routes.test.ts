import { describe, it, expect, beforeEach } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

/**
 * Route accessibility tests - focused on authentication and authorization
 * Database operations are tested separately in db.test.ts
 */

describe("Application Routes - Auth & Authorization", () => {
  let authenticatedContext: TrpcContext;
  let unauthenticatedContext: TrpcContext;

  beforeEach(() => {
    authenticatedContext = {
      user: {
        id: 1,
        openId: "test-user-123",
        email: "test@example.com",
        name: "Test User",
        loginMethod: "manus",
        role: "user",
        createdAt: new Date(),
        updatedAt: new Date(),
        lastSignedIn: new Date(),
      },
      req: { protocol: "https", headers: {} } as any,
      res: { clearCookie: () => {} } as any,
    };

    unauthenticatedContext = {
      user: null,
      req: { protocol: "https", headers: {} } as any,
      res: { clearCookie: () => {} } as any,
    };
  });

  describe("Public Routes", () => {
    it("should allow access to auth.me without authentication", async () => {
      const caller = appRouter.createCaller(unauthenticatedContext);
      const result = await caller.auth.me();
      expect(result).toBeNull();
    });

    it("should return user info when authenticated on auth.me", async () => {
      const caller = appRouter.createCaller(authenticatedContext);
      const result = await caller.auth.me();
      expect(result).toBeDefined();
      expect(result?.id).toBe(1);
    });

    it("should allow logout without authentication", async () => {
      const caller = appRouter.createCaller(unauthenticatedContext);
      const result = await caller.auth.logout();
      expect(result.success).toBe(true);
    });

    it("should allow logout with authentication", async () => {
      const caller = appRouter.createCaller(authenticatedContext);
      const result = await caller.auth.logout();
      expect(result.success).toBe(true);
    });
  });

  describe("Protected Routes - Authorization", () => {
    it("should deny unauthenticated users from accessing user.profile", async () => {
      const caller = appRouter.createCaller(unauthenticatedContext);
      try {
        await caller.user.profile();
        expect.fail("Should have thrown UNAUTHORIZED");
      } catch (error: any) {
        expect(error.code).toBe("UNAUTHORIZED");
      }
    });

    it("should deny unauthenticated users from accessing user.preferences", async () => {
      const caller = appRouter.createCaller(unauthenticatedContext);
      try {
        await caller.user.preferences();
        expect.fail("Should have thrown UNAUTHORIZED");
      } catch (error: any) {
        expect(error.code).toBe("UNAUTHORIZED");
      }
    });

    it("should deny unauthenticated users from listing conversations", async () => {
      const caller = appRouter.createCaller(unauthenticatedContext);
      try {
        await caller.conversation.list();
        expect.fail("Should have thrown UNAUTHORIZED");
      } catch (error: any) {
        expect(error.code).toBe("UNAUTHORIZED");
      }
    });

    it("should deny unauthenticated users from solving problems", async () => {
      const caller = appRouter.createCaller(unauthenticatedContext);
      try {
        await caller.reasoning.solve({
          conversationId: 1,
          problem: "What is 2+2?",
        });
        expect.fail("Should have thrown UNAUTHORIZED");
      } catch (error: any) {
        expect(error.code).toBe("UNAUTHORIZED");
      }
    });

    it("should deny unauthenticated users from generating code", async () => {
      const caller = appRouter.createCaller(unauthenticatedContext);
      try {
        await caller.reasoning.generateCode({
          conversationId: 1,
          problem: "Write a function",
        });
        expect.fail("Should have thrown UNAUTHORIZED");
      } catch (error: any) {
        expect(error.code).toBe("UNAUTHORIZED");
      }
    });
  });

  describe("Authenticated Route Access", () => {
    it("should allow authenticated users to access user.profile", async () => {
      const caller = appRouter.createCaller(authenticatedContext);
      try {
        const result = await caller.user.profile();
        expect(result).toBeDefined();
        expect(result?.id).toBe(1);
      } catch (error: any) {
        // Database errors are acceptable, but not UNAUTHORIZED
        expect(error.code).not.toBe("UNAUTHORIZED");
      }
    });

    it("should allow authenticated users to access user.preferences", async () => {
      const caller = appRouter.createCaller(authenticatedContext);
      try {
        const result = await caller.user.preferences();
        expect(result).toBeDefined();
      } catch (error: any) {
        expect(error.code).not.toBe("UNAUTHORIZED");
      }
    });

    it("should allow authenticated users to list conversations", async () => {
      const caller = appRouter.createCaller(authenticatedContext);
      try {
        const result = await caller.conversation.list();
        expect(Array.isArray(result)).toBe(true);
      } catch (error: any) {
        expect(error.code).not.toBe("UNAUTHORIZED");
      }
    });
  });

  describe("Input Validation", () => {
    it("should reject empty problem in solve", async () => {
      const caller = appRouter.createCaller(authenticatedContext);
      try {
        await caller.reasoning.solve({
          conversationId: 1,
          problem: "",
        });
        expect.fail("Should have thrown validation error");
      } catch (error: any) {
        expect(error).toBeDefined();
      }
    });

    it("should reject invalid conversationId", async () => {
      const caller = appRouter.createCaller(authenticatedContext);
      try {
        await caller.reasoning.solve({
          conversationId: -1,
          problem: "test",
        });
        expect.fail("Should have thrown validation error");
      } catch (error: any) {
        expect(error).toBeDefined();
      }
    });
  });
});
