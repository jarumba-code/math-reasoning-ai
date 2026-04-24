import { int, mysqlEnum, mysqlTable, text, timestamp, varchar, boolean, json, longtext } from "drizzle-orm/mysql-core";

/**
 * Core user table backing auth flow with extended profile data.
 * Includes age collection and user preferences for memory management.
 */
export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  phone: varchar("phone", { length: 20 }),
  age: int("age"),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

/**
 * User preferences table for memory management and settings.
 * Stores reasoning mode preferences, UI settings, and personalization.
 */
export const userPreferences = mysqlTable("userPreferences", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  enableTreeOfThoughts: boolean("enableTreeOfThoughts").default(true).notNull(),
  enableSelfReflection: boolean("enableSelfReflection").default(true).notNull(),
  enableSelfConsistency: boolean("enableSelfConsistency").default(true).notNull(),
  enableWebSearch: boolean("enableWebSearch").default(true).notNull(),
  codeMode: boolean("codeMode").default(false).notNull(),
  theme: varchar("theme", { length: 20 }).default("dark").notNull(),
  language: varchar("language", { length: 10 }).default("en").notNull(),
  // Store additional preferences as JSON for flexibility
  customSettings: json("customSettings"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type UserPreferences = typeof userPreferences.$inferSelect;
export type InsertUserPreferences = typeof userPreferences.$inferInsert;

/**
 * Conversations table to store chat history per user.
 * Each conversation is a separate thread with multiple messages.
 */
export const conversations = mysqlTable("conversations", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  title: varchar("title", { length: 255 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Conversation = typeof conversations.$inferSelect;
export type InsertConversation = typeof conversations.$inferInsert;

/**
 * Messages table to store individual chat messages and AI responses.
 * Includes reasoning trace, confidence scores, and execution metadata.
 */
export const messages = mysqlTable("messages", {
  id: int("id").autoincrement().primaryKey(),
  conversationId: int("conversationId").notNull(),
  userId: int("userId").notNull(),
  role: mysqlEnum("role", ["user", "assistant"]).notNull(),
  content: longtext("content").notNull(),
  // Reasoning metadata
  reasoningTrace: longtext("reasoningTrace"),
  confidenceScore: int("confidenceScore"), // 0-100
  timeTaken: int("timeTaken"), // milliseconds
  // Code execution metadata
  generatedCode: longtext("generatedCode"),
  executionOutput: longtext("executionOutput"),
  // Reasoning mode flags used for this message
  usedTreeOfThoughts: boolean("usedTreeOfThoughts").default(false),
  usedSelfReflection: boolean("usedSelfReflection").default(false),
  usedSelfConsistency: boolean("usedSelfConsistency").default(false),
  usedWebSearch: boolean("usedWebSearch").default(false),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type Message = typeof messages.$inferSelect;
export type InsertMessage = typeof messages.$inferInsert;

/**
 * Web search results cache to avoid redundant searches.
 * Stores search queries and results with TTL for freshness.
 */
export const searchCache = mysqlTable("searchCache", {
  id: int("id").autoincrement().primaryKey(),
  query: varchar("query", { length: 500 }).notNull(),
  results: longtext("results").notNull(), // JSON array of search results
  expiresAt: timestamp("expiresAt").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type SearchCache = typeof searchCache.$inferSelect;
export type InsertSearchCache = typeof searchCache.$inferInsert;
