import type { Express } from "express";
import { getDb } from "../db";

/**
 * Health check endpoint for Docker and monitoring
 */
export function setupHealthCheck(app: Express) {
  app.get("/health", async (req, res) => {
    try {
      const db = await getDb();
      
      const health = {
        status: "ok",
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        environment: process.env.NODE_ENV || "production",
        database: db ? "connected" : "disconnected",
        memory: {
          heapUsed: Math.round(process.memoryUsage().heapUsed / 1024 / 1024),
          heapTotal: Math.round(process.memoryUsage().heapTotal / 1024 / 1024),
        },
      };

      res.status(200).json(health);
    } catch (error) {
      console.error("[Health Check] Error:", error);
      res.status(503).json({
        status: "error",
        timestamp: new Date().toISOString(),
        error: "Service unavailable",
      });
    }
  });

  // Readiness check (for Kubernetes)
  app.get("/ready", async (req, res) => {
    try {
      const db = await getDb();
      if (!db) {
        return res.status(503).json({ ready: false, reason: "Database not available" });
      }
      res.status(200).json({ ready: true });
    } catch (error) {
      res.status(503).json({ ready: false, reason: "Service error" });
    }
  });

  // Liveness check (for Kubernetes)
  app.get("/live", (req, res) => {
    res.status(200).json({ alive: true });
  });
}
