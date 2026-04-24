import { eq, and, desc, lte } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { InsertUser, users, userPreferences, InsertUserPreferences, conversations, InsertConversation, messages, InsertMessage, searchCache, InsertSearchCache } from "../drizzle/schema";
import { ENV } from './_core/env';

let _db: ReturnType<typeof drizzle> | null = null;

// Lazily create the drizzle instance so local tooling can run without a DB.
export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

// ============================================================================
// USER OPERATIONS
// ============================================================================

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }

  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot upsert user: database not available");
    return;
  }

  try {
    const values: InsertUser = {
      openId: user.openId,
    };
    const updateSet: Record<string, unknown> = {};

    const textFields = ["name", "email", "phone", "loginMethod"] as const;
    type TextField = (typeof textFields)[number];

    const assignNullable = (field: TextField) => {
      const value = user[field];
      if (value === undefined) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };

    textFields.forEach(assignNullable);

    // Handle age field
    if (user.age !== undefined) {
      values.age = user.age;
      updateSet.age = user.age;
    }

    if (user.lastSignedIn !== undefined) {
      values.lastSignedIn = user.lastSignedIn;
      updateSet.lastSignedIn = user.lastSignedIn;
    }
    if (user.role !== undefined) {
      values.role = user.role;
      updateSet.role = user.role;
    } else if (user.openId === ENV.ownerOpenId) {
      values.role = 'admin';
      updateSet.role = 'admin';
    }

    if (!values.lastSignedIn) {
      values.lastSignedIn = new Date();
    }

    if (Object.keys(updateSet).length === 0) {
      updateSet.lastSignedIn = new Date();
    }

    await db.insert(users).values(values).onDuplicateKeyUpdate({
      set: updateSet,
    });
  } catch (error) {
    console.error("[Database] Failed to upsert user:", error);
    throw error;
  }
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get user: database not available");
    return undefined;
  }

  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

export async function getUserById(id: number) {
  const db = await getDb();
  if (!db) return undefined;

  const result = await db.select().from(users).where(eq(users.id, id)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

// ============================================================================
// USER PREFERENCES OPERATIONS
// ============================================================================

export async function getUserPreferences(userId: number) {
  const db = await getDb();
  if (!db) return undefined;

  const result = await db.select().from(userPreferences).where(eq(userPreferences.userId, userId)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

export async function createUserPreferences(userId: number, prefs?: Partial<InsertUserPreferences>) {
  const db = await getDb();
  if (!db) return undefined;

  const newPrefs: InsertUserPreferences = {
    userId,
    enableTreeOfThoughts: prefs?.enableTreeOfThoughts ?? true,
    enableSelfReflection: prefs?.enableSelfReflection ?? true,
    enableSelfConsistency: prefs?.enableSelfConsistency ?? true,
    enableWebSearch: prefs?.enableWebSearch ?? true,
    codeMode: prefs?.codeMode ?? false,
    theme: prefs?.theme ?? "dark",
    language: prefs?.language ?? "en",
    customSettings: prefs?.customSettings,
  };

  await db.insert(userPreferences).values(newPrefs);
  return getUserPreferences(userId);
}

export async function updateUserPreferences(userId: number, updates: Partial<InsertUserPreferences>) {
  const db = await getDb();
  if (!db) return undefined;

  await db.update(userPreferences)
    .set({
      ...updates,
      updatedAt: new Date(),
    })
    .where(eq(userPreferences.userId, userId));

  return getUserPreferences(userId);
}

// ============================================================================
// CONVERSATION OPERATIONS
// ============================================================================

export async function createConversation(userId: number, title?: string) {
  const db = await getDb();
  if (!db) return undefined;

  const result = await db.insert(conversations).values({
    userId,
    title: title || "New Conversation",
  });

  // Get the inserted conversation
  const conversationId = (result as any).insertId;
  const conv = await db.select().from(conversations).where(eq(conversations.id, conversationId)).limit(1);
  return conv.length > 0 ? conv[0] : undefined;
}

export async function getUserConversations(userId: number, limit: number = 50) {
  const db = await getDb();
  if (!db) return [];

  return db.select().from(conversations)
    .where(eq(conversations.userId, userId))
    .orderBy(desc(conversations.updatedAt))
    .limit(limit);
}

export async function getConversation(conversationId: number, userId: number) {
  const db = await getDb();
  if (!db) return undefined;

  const result = await db.select().from(conversations)
    .where(and(eq(conversations.id, conversationId), eq(conversations.userId, userId)))
    .limit(1);

  return result.length > 0 ? result[0] : undefined;
}

export async function updateConversationTitle(conversationId: number, userId: number, title: string) {
  const db = await getDb();
  if (!db) return undefined;

  await db.update(conversations)
    .set({ title, updatedAt: new Date() })
    .where(and(eq(conversations.id, conversationId), eq(conversations.userId, userId)));

  return getConversation(conversationId, userId);
}

export async function deleteConversation(conversationId: number, userId: number) {
  const db = await getDb();
  if (!db) return false;

  // Delete all messages in the conversation first
  await db.delete(messages).where(and(eq(messages.conversationId, conversationId), eq(messages.userId, userId)));

  // Delete the conversation
  const result = await db.delete(conversations)
    .where(and(eq(conversations.id, conversationId), eq(conversations.userId, userId)));

  return true;
}

// ============================================================================
// MESSAGE OPERATIONS
// ============================================================================

export async function createMessage(msg: InsertMessage) {
  const db = await getDb();
  if (!db) return undefined;

  const result = await db.insert(messages).values(msg);
  const messageId = (result as any).insertId;

  // Update conversation's updatedAt
  await db.update(conversations)
    .set({ updatedAt: new Date() })
    .where(eq(conversations.id, msg.conversationId));

  const created = await db.select().from(messages).where(eq(messages.id, messageId)).limit(1);
  return created.length > 0 ? created[0] : undefined;
}

export async function getConversationMessages(conversationId: number, userId: number, limit: number = 100) {
  const db = await getDb();
  if (!db) return [];

  return db.select().from(messages)
    .where(and(eq(messages.conversationId, conversationId), eq(messages.userId, userId)))
    .orderBy(messages.createdAt)
    .limit(limit);
}

export async function getMessage(messageId: number, userId: number) {
  const db = await getDb();
  if (!db) return undefined;

  const result = await db.select().from(messages)
    .where(and(eq(messages.id, messageId), eq(messages.userId, userId)))
    .limit(1);

  return result.length > 0 ? result[0] : undefined;
}

// ============================================================================
// SEARCH CACHE OPERATIONS
// ============================================================================

export async function getSearchCache(query: string) {
  const db = await getDb();
  if (!db) return undefined;

  const now = new Date();
  const result = await db.select().from(searchCache)
    .where(and(eq(searchCache.query, query), lte(searchCache.expiresAt, now)))
    .limit(1);

  return result.length > 0 ? result[0] : undefined;
}

export async function cacheSearchResults(query: string, results: any[], ttlMinutes: number = 60) {
  const db = await getDb();
  if (!db) return undefined;

  const expiresAt = new Date(Date.now() + ttlMinutes * 60 * 1000);

  await db.insert(searchCache).values({
    query,
    results: JSON.stringify(results),
    expiresAt,
  });
}

export async function cleanExpiredSearchCache() {
  const db = await getDb();
  if (!db) return;

  const now = new Date();
  await db.delete(searchCache).where(lte(searchCache.expiresAt, now));
}
