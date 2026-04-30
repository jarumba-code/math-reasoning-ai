import type { Request, Response, NextFunction } from "express";

/**
 * Rate limiter configuration
 */
interface RateLimitConfig {
  windowMs: number; // Time window in milliseconds
  maxRequests: number; // Max requests per window
  message?: string;
  statusCode?: number;
}

interface RequestRecord {
  count: number;
  resetTime: number;
}

/**
 * In-memory rate limiter for Express
 * Tracks requests by IP address and user ID
 */
export class RateLimiter {
  private ipRecords: Map<string, RequestRecord> = new Map();
  private userRecords: Map<string, RequestRecord> = new Map();
  private config: RateLimitConfig;
  private cleanupInterval: NodeJS.Timeout | null = null;

  constructor(config: RateLimitConfig) {
    this.config = {
      windowMs: 60000, // 1 minute default
      maxRequests: 100,
      statusCode: 429,
      message: "Too many requests, please try again later.",
    };
    this.config = { ...this.config, ...config };

    // Cleanup old records every 5 minutes
    this.startCleanup();
  }

  /**
   * Get client IP address from request
   */
  private getClientIp(req: Request): string {
    return (
      (req.headers["x-forwarded-for"] as string)?.split(",")[0] ||
      req.socket.remoteAddress ||
      "unknown"
    );
  }

  /**
   * Check if request is within rate limit
   */
  private isWithinLimit(record: RequestRecord): boolean {
    const now = Date.now();
    if (now > record.resetTime) {
      // Reset window has passed
      return true;
    }
    return record.count < this.config.maxRequests;
  }

  /**
   * Update request record
   */
  private updateRecord(record: RequestRecord): void {
    const now = Date.now();
    if (now > record.resetTime) {
      // Reset window
      record.count = 1;
      record.resetTime = now + this.config.windowMs;
    } else {
      record.count++;
    }
  }

  /**
   * Rate limit by IP address
   */
  limitByIp() {
    return (req: Request, res: Response, next: NextFunction) => {
      const ip = this.getClientIp(req);
      const now = Date.now();

      let record = this.ipRecords.get(ip);
      if (!record) {
        record = {
          count: 1,
          resetTime: now + this.config.windowMs,
        };
        this.ipRecords.set(ip, record);
        return next();
      }

      if (!this.isWithinLimit(record)) {
        const retryAfter = Math.ceil(
          (record.resetTime - now) / 1000
        );
        res.set("Retry-After", retryAfter.toString());
        return res.status(this.config.statusCode!).json({
          error: this.config.message,
          retryAfter,
        });
      }

      this.updateRecord(record);
      next();
    };
  }

  /**
   * Rate limit by user ID (requires authentication)
   */
  limitByUser() {
    return (req: Request, res: Response, next: NextFunction) => {
      // Get user ID from context (assumes auth middleware sets it)
      const userId = (req as any).userId;
      if (!userId) {
        return next(); // Skip if not authenticated
      }

      const now = Date.now();
      let record = this.userRecords.get(userId);

      if (!record) {
        record = {
          count: 1,
          resetTime: now + this.config.windowMs,
        };
        this.userRecords.set(userId, record);
        return next();
      }

      if (!this.isWithinLimit(record)) {
        const retryAfter = Math.ceil(
          (record.resetTime - now) / 1000
        );
        res.set("Retry-After", retryAfter.toString());
        return res.status(this.config.statusCode!).json({
          error: this.config.message,
          retryAfter,
        });
      }

      this.updateRecord(record);
      next();
    };
  }

  /**
   * Combined rate limiter (IP + User)
   */
  limit() {
    return (req: Request, res: Response, next: NextFunction) => {
      const ip = this.getClientIp(req);
      const userId = (req as any).userId;
      const now = Date.now();

      // Check IP limit
      let ipRecord = this.ipRecords.get(ip);
      if (!ipRecord) {
        ipRecord = {
          count: 1,
          resetTime: now + this.config.windowMs,
        };
        this.ipRecords.set(ip, ipRecord);
      } else if (!this.isWithinLimit(ipRecord)) {
        const retryAfter = Math.ceil(
          (ipRecord.resetTime - now) / 1000
        );
        res.set("Retry-After", retryAfter.toString());
        return res.status(this.config.statusCode!).json({
          error: this.config.message,
          retryAfter,
        });
      } else {
        this.updateRecord(ipRecord);
      }

      // Check user limit if authenticated
      if (userId) {
        let userRecord = this.userRecords.get(userId);
        if (!userRecord) {
          userRecord = {
            count: 1,
            resetTime: now + this.config.windowMs,
          };
          this.userRecords.set(userId, userRecord);
        } else if (!this.isWithinLimit(userRecord)) {
          const retryAfter = Math.ceil(
            (userRecord.resetTime - now) / 1000
          );
          res.set("Retry-After", retryAfter.toString());
          return res.status(this.config.statusCode!).json({
            error: this.config.message,
            retryAfter,
          });
        } else {
          this.updateRecord(userRecord);
        }
      }

      next();
    };
  }

  /**
   * Get current limits status
   */
  getStatus() {
    return {
      ipLimits: this.ipRecords.size,
      userLimits: this.userRecords.size,
      config: this.config,
    };
  }

  /**
   * Reset all limits
   */
  reset(): void {
    this.ipRecords.clear();
    this.userRecords.clear();
  }

  /**
   * Start automatic cleanup of expired records
   */
  private startCleanup(): void {
    this.cleanupInterval = setInterval(() => {
      const now = Date.now();
      let ipRemoved = 0;
      let userRemoved = 0;

      // Cleanup IP records
      this.ipRecords.forEach((record, ip) => {
        if (now > record.resetTime) {
          this.ipRecords.delete(ip);
          ipRemoved++;
        }
      });

      // Cleanup user records
      this.userRecords.forEach((record, userId) => {
        if (now > record.resetTime) {
          this.userRecords.delete(userId);
          userRemoved++;
        }
      });

      if (ipRemoved > 0 || userRemoved > 0) {
        console.log(
          `[RateLimiter] Cleanup: removed ${ipRemoved} IP records, ${userRemoved} user records`
        );
      }
    }, 5 * 60 * 1000); // Every 5 minutes
  }

  /**
   * Stop cleanup interval
   */
  stopCleanup(): void {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
    }
  }
}

/**
 * Create rate limiters for different endpoints
 */
export const createRateLimiters = () => {
  // General API rate limiter: 100 requests per minute per IP
  const apiLimiter = new RateLimiter({
    windowMs: 60 * 1000,
    maxRequests: 100,
  });

  // tRPC rate limiter: 200 requests per minute per user
  const trpcLimiter = new RateLimiter({
    windowMs: 60 * 1000,
    maxRequests: 200,
  });

  // Reasoning endpoint limiter: 30 requests per 5 minutes per user
  // (expensive operation)
  const reasoningLimiter = new RateLimiter({
    windowMs: 5 * 60 * 1000,
    maxRequests: 30,
  });

  // Auth endpoint limiter: 10 attempts per 15 minutes per IP
  const authLimiter = new RateLimiter({
    windowMs: 15 * 60 * 1000,
    maxRequests: 10,
  });

  return {
    apiLimiter,
    trpcLimiter,
    reasoningLimiter,
    authLimiter,
  };
};
