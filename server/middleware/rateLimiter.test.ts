import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { RateLimiter, createRateLimiters } from "./rateLimiter";
import type { Request, Response } from "express";

// Mock Express request and response
function createMockRequest(ip: string = "192.168.1.1", userId?: string): Partial<Request> {
  return {
    headers: {
      "x-forwarded-for": ip,
    },
    socket: {
      remoteAddress: ip,
    } as any,
    userId,
  } as any;
}

function createMockResponse(): Partial<Response> {
  const response: any = {
    status: vi.fn().mockReturnThis(),
    json: vi.fn().mockReturnThis(),
    set: vi.fn().mockReturnThis(),
  };
  return response;
}

describe("RateLimiter", () => {
  let limiter: RateLimiter;

  beforeEach(() => {
    limiter = new RateLimiter({
      windowMs: 1000, // 1 second for testing
      maxRequests: 3,
    });
  });

  afterEach(() => {
    limiter.stopCleanup();
  });

  describe("IP-based rate limiting", () => {
    it("should allow requests within limit", () => {
      const middleware = limiter.limitByIp();
      const req = createMockRequest("192.168.1.1");
      const res = createMockResponse();
      const next = vi.fn();

      middleware(req as Request, res as Response, next);
      middleware(req as Request, res as Response, next);

      expect(next).toHaveBeenCalledTimes(2);
      expect(res.status).not.toHaveBeenCalled();
    });

    it("should reject requests exceeding limit", () => {
      const middleware = limiter.limitByIp();
      const req = createMockRequest("192.168.1.1");
      const res = createMockResponse();
      const next = vi.fn();

      // Make 3 requests (within limit)
      middleware(req as Request, res as Response, next);
      middleware(req as Request, res as Response, next);
      middleware(req as Request, res as Response, next);

      // 4th request should be rejected
      middleware(req as Request, res as Response, next);

      expect(res.status).toHaveBeenCalledWith(429);
      expect(res.json).toHaveBeenCalled();
    });

    it("should track different IPs separately", () => {
      const middleware = limiter.limitByIp();
      const res = createMockResponse();
      const next = vi.fn();

      const req1 = createMockRequest("192.168.1.1");
      const req2 = createMockRequest("192.168.1.2");

      // Make 3 requests from IP1
      middleware(req1 as Request, res as Response, next);
      middleware(req1 as Request, res as Response, next);
      middleware(req1 as Request, res as Response, next);

      // Make 3 requests from IP2 (should all succeed)
      middleware(req2 as Request, res as Response, next);
      middleware(req2 as Request, res as Response, next);
      middleware(req2 as Request, res as Response, next);

      expect(next).toHaveBeenCalledTimes(6);
    });

    it("should reset after time window expires", async () => {
      const middleware = limiter.limitByIp();
      const req = createMockRequest("192.168.1.1");
      const res = createMockResponse();
      const next = vi.fn();

      // Use up the limit
      middleware(req as Request, res as Response, next);
      middleware(req as Request, res as Response, next);
      middleware(req as Request, res as Response, next);

      // Next request should be rejected
      middleware(req as Request, res as Response, next);
      expect(res.status).toHaveBeenCalledWith(429);

      // Wait for window to expire
      await new Promise(resolve => setTimeout(resolve, 1100));

      // Reset mocks
      vi.clearAllMocks();

      // Should allow new requests
      middleware(req as Request, res as Response, next);
      expect(next).toHaveBeenCalled();
    });
  });

  describe("User-based rate limiting", () => {
    it("should allow authenticated requests within limit", () => {
      const middleware = limiter.limitByUser();
      const req = createMockRequest("192.168.1.1", "user123");
      const res = createMockResponse();
      const next = vi.fn();

      middleware(req as Request, res as Response, next);
      middleware(req as Request, res as Response, next);

      expect(next).toHaveBeenCalledTimes(2);
    });

    it("should skip limiting for unauthenticated requests", () => {
      const middleware = limiter.limitByUser();
      const req = createMockRequest("192.168.1.1");
      const res = createMockResponse();
      const next = vi.fn();

      middleware(req as Request, res as Response, next);
      middleware(req as Request, res as Response, next);
      middleware(req as Request, res as Response, next);
      middleware(req as Request, res as Response, next);

      // All should be allowed since no userId
      expect(next).toHaveBeenCalledTimes(4);
    });

    it("should track different users separately", () => {
      const middleware = limiter.limitByUser();
      const res = createMockResponse();
      const next = vi.fn();

      const req1 = createMockRequest("192.168.1.1", "user1");
      const req2 = createMockRequest("192.168.1.1", "user2");

      // Make 3 requests from user1
      middleware(req1 as Request, res as Response, next);
      middleware(req1 as Request, res as Response, next);
      middleware(req1 as Request, res as Response, next);

      // Make 3 requests from user2 (should all succeed)
      middleware(req2 as Request, res as Response, next);
      middleware(req2 as Request, res as Response, next);
      middleware(req2 as Request, res as Response, next);

      expect(next).toHaveBeenCalledTimes(6);
    });
  });

  describe("Combined rate limiting", () => {
    it("should enforce both IP and user limits", () => {
      const middleware = limiter.limit();
      const res = createMockResponse();
      const next = vi.fn();

      const req = createMockRequest("192.168.1.1", "user123");

      // Make 3 requests (within limit)
      middleware(req as Request, res as Response, next);
      middleware(req as Request, res as Response, next);
      middleware(req as Request, res as Response, next);

      // 4th request should be rejected
      middleware(req as Request, res as Response, next);

      expect(res.status).toHaveBeenCalledWith(429);
    });

    it("should set Retry-After header", () => {
      const middleware = limiter.limitByIp();
      const req = createMockRequest("192.168.1.1");
      const res = createMockResponse();
      const next = vi.fn();

      // Use up the limit
      middleware(req as Request, res as Response, next);
      middleware(req as Request, res as Response, next);
      middleware(req as Request, res as Response, next);

      // Next request should be rejected with Retry-After
      middleware(req as Request, res as Response, next);

      expect(res.set).toHaveBeenCalledWith("Retry-After", expect.any(String));
    });
  });

  describe("Rate limiter status and reset", () => {
    it("should report current status", () => {
      const middleware = limiter.limitByIp();
      const req = createMockRequest("192.168.1.1");
      const res = createMockResponse();
      const next = vi.fn();

      middleware(req as Request, res as Response, next);

      const status = limiter.getStatus();
      expect(status.ipLimits).toBe(1);
      expect(status.config.maxRequests).toBe(3);
    });

    it("should reset all limits", () => {
      const middleware = limiter.limitByIp();
      const req = createMockRequest("192.168.1.1");
      const res = createMockResponse();
      const next = vi.fn();

      middleware(req as Request, res as Response, next);

      let status = limiter.getStatus();
      expect(status.ipLimits).toBe(1);

      limiter.reset();

      status = limiter.getStatus();
      expect(status.ipLimits).toBe(0);
    });
  });

  describe("Rate limiter factory", () => {
    it("should create multiple limiters with different configs", () => {
      const limiters = createRateLimiters();

      expect(limiters.apiLimiter).toBeDefined();
      expect(limiters.trpcLimiter).toBeDefined();
      expect(limiters.reasoningLimiter).toBeDefined();
      expect(limiters.authLimiter).toBeDefined();
    });

    it("should have correct configurations", () => {
      const limiters = createRateLimiters();

      const apiStatus = limiters.apiLimiter.getStatus();
      expect(apiStatus.config.maxRequests).toBe(100);

      const trpcStatus = limiters.trpcLimiter.getStatus();
      expect(trpcStatus.config.maxRequests).toBe(200);

      const reasoningStatus = limiters.reasoningLimiter.getStatus();
      expect(reasoningStatus.config.maxRequests).toBe(30);

      const authStatus = limiters.authLimiter.getStatus();
      expect(authStatus.config.maxRequests).toBe(10);
    });
  });

  afterEach(() => {
    limiter.stopCleanup();
    const limiters = createRateLimiters();
    limiters.apiLimiter.stopCleanup();
    limiters.trpcLimiter.stopCleanup();
    limiters.reasoningLimiter.stopCleanup();
    limiters.authLimiter.stopCleanup();
  });
});
