import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import {
  llmResponseCache,
  searchResultsCache,
  reasoningTraceCache,
  llmDeduplicator,
  searchDeduplicator,
  withCache,
  getCacheStats,
  clearAllCaches,
} from "./cache";

describe("Response Cache", () => {
  beforeEach(() => {
    clearAllCaches();
  });

  afterEach(() => {
    llmResponseCache.stopCleanup();
    searchResultsCache.stopCleanup();
    reasoningTraceCache.stopCleanup();
  });

  describe("Basic Cache Operations", () => {
    it("should set and get values from cache", () => {
      const testData = { result: "test", value: 42 };
      llmResponseCache.set("test-key", testData);

      const cached = llmResponseCache.get("test-key");
      expect(cached).toEqual(testData);
    });

    it("should generate consistent keys from objects", () => {
      const obj1 = { a: 1, b: 2 };
      const obj2 = { b: 2, a: 1 }; // Same content, different order

      llmResponseCache.set(obj1, "value1");
      const result = llmResponseCache.get(obj2);

      expect(result).toBe("value1");
    });

    it("should return null for missing keys", () => {
      const result = llmResponseCache.get("non-existent");
      expect(result).toBeNull();
    });

    it("should check if key exists in cache", () => {
      llmResponseCache.set("test-key", "value");

      expect(llmResponseCache.has("test-key")).toBe(true);
      expect(llmResponseCache.has("non-existent")).toBe(false);
    });

    it("should delete specific keys from cache", () => {
      llmResponseCache.set("test-key", "value");
      expect(llmResponseCache.has("test-key")).toBe(true);

      const deleted = llmResponseCache.delete("test-key");
      expect(deleted).toBe(true);
      expect(llmResponseCache.has("test-key")).toBe(false);
    });

    it("should clear all entries from cache", () => {
      llmResponseCache.set("key1", "value1");
      llmResponseCache.set("key2", "value2");

      llmResponseCache.clear();

      expect(llmResponseCache.get("key1")).toBeNull();
      expect(llmResponseCache.get("key2")).toBeNull();
    });
  });

  describe("TTL and Expiration", () => {
    it("should expire entries after TTL", async () => {
      // Set with 0.1 second TTL
      llmResponseCache.set("test-key", "value", 0.1);

      expect(llmResponseCache.get("test-key")).toBe("value");

      // Wait for expiration
      await new Promise(resolve => setTimeout(resolve, 150));

      expect(llmResponseCache.get("test-key")).toBeNull();
    });

    it("should override default TTL", async () => {
      const cache = llmResponseCache;
      cache.set("test-key", "value", 0.05); // 50ms TTL

      await new Promise(resolve => setTimeout(resolve, 100));

      expect(cache.get("test-key")).toBeNull();
    });
  });

  describe("Cache Statistics", () => {
    it("should track cache hits and misses", () => {
      llmResponseCache.set("key1", "value1");

      // Hit
      llmResponseCache.get("key1");
      // Miss
      llmResponseCache.get("key2");
      // Hit
      llmResponseCache.get("key1");

      const stats = llmResponseCache.getStats();

      expect(stats.hits).toBe(2);
      expect(stats.misses).toBe(1);
      expect(stats.hitRate).toBeCloseTo(66.67, 1);
    });

    it("should report cache size", () => {
      llmResponseCache.set("key1", "value1");
      llmResponseCache.set("key2", "value2");

      const stats = llmResponseCache.getStats();
      expect(stats.size).toBe(2);
    });

    it("should calculate hit rate correctly", () => {
      llmResponseCache.set("key1", "value1");

      llmResponseCache.get("key1"); // Hit
      llmResponseCache.get("key1"); // Hit
      llmResponseCache.get("key2"); // Miss

      const stats = llmResponseCache.getStats();
      expect(stats.hitRate).toBeCloseTo(66.67, 1);
    });
  });

  describe("Request Deduplicator", () => {
    it("should deduplicate concurrent identical requests", async () => {
      let executionCount = 0;
      const executor = async () => {
        executionCount++;
        await new Promise(resolve => setTimeout(resolve, 50));
        return "result";
      };

      // Start multiple concurrent requests with same key
      const promise1 = llmDeduplicator.execute("test-key", executor);
      const promise2 = llmDeduplicator.execute("test-key", executor);
      const promise3 = llmDeduplicator.execute("test-key", executor);

      const results = await Promise.all([promise1, promise2, promise3]);

      // All should return same result
      expect(results).toEqual(["result", "result", "result"]);
      // But executor should only run once
      expect(executionCount).toBe(1);
    });

    it("should handle different keys separately", async () => {
      let executionCount = 0;
      const executor = async () => {
        executionCount++;
        return "result";
      };

      await llmDeduplicator.execute("key1", executor);
      await llmDeduplicator.execute("key2", executor);

      expect(executionCount).toBe(2);
    });

    it("should report pending request count", async () => {
      const slowExecutor = async () => {
        await new Promise(resolve => setTimeout(resolve, 100));
        return "result";
      };

      const promise1 = llmDeduplicator.execute("key1", slowExecutor);
      const promise2 = llmDeduplicator.execute("key2", slowExecutor);

      expect(llmDeduplicator.getPendingCount()).toBeGreaterThan(0);

      await Promise.all([promise1, promise2]);

      expect(llmDeduplicator.getPendingCount()).toBe(0);
    });

    it("should clear pending requests", async () => {
      const slowExecutor = async () => {
        await new Promise(resolve => setTimeout(resolve, 100));
        return "result";
      };

      llmDeduplicator.execute("key1", slowExecutor);
      llmDeduplicator.execute("key2", slowExecutor);

      llmDeduplicator.clear();

      expect(llmDeduplicator.getPendingCount()).toBe(0);
    });
  });

  describe("Cache Middleware", () => {
    it("should cache results from executor", async () => {
      let executionCount = 0;
      const executor = async () => {
        executionCount++;
        return "result";
      };

      const cachedExecutor = withCache(llmResponseCache, llmDeduplicator);

      const result1 = await cachedExecutor({ query: "test" }, executor);
      const result2 = await cachedExecutor({ query: "test" }, executor);

      expect(result1).toBe("result");
      expect(result2).toBe("result");
      expect(executionCount).toBe(1); // Only executed once
    });

    it("should respect custom TTL in cache middleware", async () => {
      let executionCount = 0;
      const executor = async () => {
        executionCount++;
        return "result";
      };

      const cachedExecutor = withCache(llmResponseCache, llmDeduplicator, 0.05);

      await cachedExecutor({ query: "test" }, executor);

      // Wait for expiration
      await new Promise(resolve => setTimeout(resolve, 100));

      await cachedExecutor({ query: "test" }, executor);

      expect(executionCount).toBe(2); // Executed again after expiration
    });
  });

  describe("Global Cache Statistics", () => {
    it("should provide stats for all cache types", () => {
      llmResponseCache.set("key1", "value1");
      searchResultsCache.set("key2", "value2");
      reasoningTraceCache.set("key3", "value3");

      const stats = getCacheStats();

      expect(stats.llmResponse.size).toBe(1);
      expect(stats.searchResults.size).toBe(1);
      expect(stats.reasoningTrace.size).toBe(1);
      expect(stats.pendingLLMRequests).toBe(0);
      expect(stats.pendingSearchRequests).toBe(0);
    });
  });

  describe("Clear All Caches", () => {
    it("should clear all cache instances", () => {
      llmResponseCache.set("key1", "value1");
      searchResultsCache.set("key2", "value2");
      reasoningTraceCache.set("key3", "value3");

      clearAllCaches();

      expect(llmResponseCache.get("key1")).toBeNull();
      expect(searchResultsCache.get("key2")).toBeNull();
      expect(reasoningTraceCache.get("key3")).toBeNull();
    });
  });
});
