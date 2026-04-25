import { createHash } from "crypto";

/**
 * In-memory cache for LLM responses and reasoning results
 * Implements TTL (Time-To-Live) and automatic cleanup
 */

interface CacheEntry<T> {
  value: T;
  timestamp: number;
  ttl: number; // milliseconds
  hits: number;
}

interface CacheStats {
  size: number;
  hits: number;
  misses: number;
  hitRate: number;
}

class ResponseCache<T> {
  private cache: Map<string, CacheEntry<T>> = new Map();
  private hits: number = 0;
  private misses: number = 0;
  private readonly defaultTTL: number;
  private cleanupInterval: NodeJS.Timeout | null = null;

  constructor(defaultTTLSeconds: number = 3600) {
    this.defaultTTL = defaultTTLSeconds * 1000;
    this.startCleanupInterval();
  }

  /**
   * Generate a cache key from input parameters
   */
  private generateKey(input: Record<string, any>): string {
    const sorted = JSON.stringify(input, Object.keys(input).sort());
    return createHash("sha256").update(sorted).digest("hex");
  }

  /**
   * Set a value in cache with optional TTL override
   */
  set(key: string | Record<string, any>, value: T, ttlSeconds?: number): void {
    const cacheKey = typeof key === "string" ? key : this.generateKey(key);
    const ttl = (ttlSeconds || this.defaultTTL / 1000) * 1000;

    this.cache.set(cacheKey, {
      value,
      timestamp: Date.now(),
      ttl,
      hits: 0,
    });
  }

  /**
   * Get a value from cache if it exists and hasn't expired
   */
  get(key: string | Record<string, any>): T | null {
    const cacheKey = typeof key === "string" ? key : this.generateKey(key);
    const entry = this.cache.get(cacheKey);

    if (!entry) {
      this.misses++;
      return null;
    }

    // Check if entry has expired
    const age = Date.now() - entry.timestamp;
    if (age > entry.ttl) {
      this.cache.delete(cacheKey);
      this.misses++;
      return null;
    }

    entry.hits++;
    this.hits++;
    return entry.value;
  }

  /**
   * Check if a key exists in cache
   */
  has(key: string | Record<string, any>): boolean {
    const cacheKey = typeof key === "string" ? key : this.generateKey(key);
    const entry = this.cache.get(cacheKey);

    if (!entry) return false;

    const age = Date.now() - entry.timestamp;
    if (age > entry.ttl) {
      this.cache.delete(cacheKey);
      return false;
    }

    return true;
  }

  /**
   * Delete a specific key from cache
   */
  delete(key: string | Record<string, any>): boolean {
    const cacheKey = typeof key === "string" ? key : this.generateKey(key);
    return this.cache.delete(cacheKey);
  }

  /**
   * Clear all entries from cache
   */
  clear(): void {
    this.cache.clear();
    this.hits = 0;
    this.misses = 0;
  }

  /**
   * Get cache statistics
   */
  getStats(): CacheStats {
    const totalRequests = this.hits + this.misses;
    return {
      size: this.cache.size,
      hits: this.hits,
      misses: this.misses,
      hitRate: totalRequests > 0 ? (this.hits / totalRequests) * 100 : 0,
    };
  }

  /**
   * Remove expired entries from cache
   */
  private cleanup(): void {
    const now = Date.now();
    let removed = 0;

    this.cache.forEach((entry, key) => {
      const age = now - entry.timestamp;
      if (age > entry.ttl) {
        this.cache.delete(key);
        removed++;
      }
    });

    if (removed > 0) {
      console.log(`[Cache] Cleaned up ${removed} expired entries`);
    }
  }

  /**
   * Start automatic cleanup interval
   */
  private startCleanupInterval(): void {
    // Run cleanup every 5 minutes
    this.cleanupInterval = setInterval(() => {
      this.cleanup();
    }, 5 * 60 * 1000);
  }

  /**
   * Stop cleanup interval (useful for testing)
   */
  stopCleanup(): void {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
    }
  }
}

/**
 * Request deduplication for concurrent identical queries
 * Prevents duplicate LLM calls when multiple users ask the same question
 */
class RequestDeduplicator<T> {
  private pendingRequests: Map<string, Promise<T>> = new Map();

  /**
   * Execute a request with deduplication
   * If the same request is already in progress, return the existing promise
   */
  async execute(
    key: string | Record<string, any>,
    executor: () => Promise<T>
  ): Promise<T> {
    const cacheKey = typeof key === "string" ? key : JSON.stringify(key);

    // If request is already pending, return the existing promise
    if (this.pendingRequests.has(cacheKey)) {
      console.log(`[Deduplicator] Reusing pending request for key: ${cacheKey}`);
      return this.pendingRequests.get(cacheKey)!;
    }

    // Create new promise and track it
    const promise = executor()
      .then(result => {
        this.pendingRequests.delete(cacheKey);
        return result;
      })
      .catch(error => {
        this.pendingRequests.delete(cacheKey);
        throw error;
      });

    this.pendingRequests.set(cacheKey, promise);
    return promise;
  }

  /**
   * Get pending request count
   */
  getPendingCount(): number {
    return this.pendingRequests.size;
  }

  /**
   * Clear all pending requests
   */
  clear(): void {
    this.pendingRequests.clear();
  }
}

// Create singleton instances for different cache types
export const llmResponseCache = new ResponseCache<any>(3600); // 1 hour TTL
export const searchResultsCache = new ResponseCache<any>(1800); // 30 minutes TTL
export const reasoningTraceCache = new ResponseCache<any>(7200); // 2 hours TTL

export const llmDeduplicator = new RequestDeduplicator<any>();
export const searchDeduplicator = new RequestDeduplicator<any>();

/**
 * Cache middleware for tRPC procedures
 * Automatically caches responses based on input
 */
export function withCache<T>(
  cache: ResponseCache<T>,
  deduplicator: RequestDeduplicator<T>,
  ttlSeconds?: number
) {
  return async (input: Record<string, any>, executor: () => Promise<T>): Promise<T> => {
    const key = JSON.stringify(input);

    // Check if result is already cached
    const cached = cache.get(key);
    if (cached) {
      console.log(`[Cache] Hit for key: ${key.substring(0, 50)}...`);
      return cached;
    }

    // Execute with deduplication
    const result = await deduplicator.execute(key, executor);

    // Cache the result
    cache.set(key, result, ttlSeconds);

    return result;
  };
}

/**
 * Get cache statistics for monitoring
 */
export function getCacheStats() {
  return {
    llmResponse: llmResponseCache.getStats(),
    searchResults: searchResultsCache.getStats(),
    reasoningTrace: reasoningTraceCache.getStats(),
    pendingLLMRequests: llmDeduplicator.getPendingCount(),
    pendingSearchRequests: searchDeduplicator.getPendingCount(),
  };
}

/**
 * Clear all caches (useful for testing or maintenance)
 */
export function clearAllCaches(): void {
  llmResponseCache.clear();
  searchResultsCache.clear();
  reasoningTraceCache.clear();
  llmDeduplicator.clear();
  searchDeduplicator.clear();
  console.log("[Cache] All caches cleared");
}
