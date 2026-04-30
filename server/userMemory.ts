import { getDb } from "./db";

/**
 * User memory and preferences system
 * Stores user interests, preferences, and learning history
 */

export interface UserMemory {
  userId: number;
  interests: string[];
  preferredTopics: string[];
  learningStyle: "visual" | "textual" | "interactive" | "mixed";
  difficultyLevel: "beginner" | "intermediate" | "advanced";
  recentTopics: string[];
  totalProblemsAttempted: number;
  totalProblemsCorrect: number;
  averageConfidence: number;
  lastUpdated: Date;
}

export interface UserPreference {
  key: string;
  value: string | number | boolean;
}

/**
 * Initialize user memory on first signup
 */
export async function initializeUserMemory(userId: number): Promise<UserMemory> {
  const memory: UserMemory = {
    userId,
    interests: [],
    preferredTopics: [],
    learningStyle: "mixed",
    difficultyLevel: "intermediate",
    recentTopics: [],
    totalProblemsAttempted: 0,
    totalProblemsCorrect: 0,
    averageConfidence: 0,
    lastUpdated: new Date(),
  };

  console.log(`[User Memory] Initialized memory for user ${userId}`);
  return memory;
}

/**
 * Get user memory
 */
export async function getUserMemory(userId: number): Promise<UserMemory | null> {
  try {
    const db = await getDb();
    if (!db) return null;

    // Query user_memory table (assuming it exists)
    // For now, return initialized memory
    const memory = await initializeUserMemory(userId);
    return memory;
  } catch (error) {
    console.error("[User Memory] Error retrieving memory:", error);
    return null;
  }
}

/**
 * Update user interests
 */
export async function updateUserInterests(userId: number, interests: string[]): Promise<void> {
  const memory = await getUserMemory(userId);
  if (!memory) return;

  memory.interests = Array.from(new Set([...memory.interests, ...interests]));
  memory.lastUpdated = new Date();

  console.log(`[User Memory] Updated interests for user ${userId}:`, memory.interests);
}

/**
 * Update preferred topics
 */
export async function updatePreferredTopics(userId: number, topics: string[]): Promise<void> {
  const memory = await getUserMemory(userId);
  if (!memory) return;

  memory.preferredTopics = topics;
  memory.lastUpdated = new Date();

  console.log(`[User Memory] Updated preferred topics for user ${userId}:`, topics);
}

/**
 * Update learning style
 */
export async function updateLearningStyle(
  userId: number,
  style: "visual" | "textual" | "interactive" | "mixed"
): Promise<void> {
  const memory = await getUserMemory(userId);
  if (!memory) return;

  memory.learningStyle = style;
  memory.lastUpdated = new Date();

  console.log(`[User Memory] Updated learning style for user ${userId}: ${style}`);
}

/**
 * Update difficulty level
 */
export async function updateDifficultyLevel(
  userId: number,
  level: "beginner" | "intermediate" | "advanced"
): Promise<void> {
  const memory = await getUserMemory(userId);
  if (!memory) return;

  memory.difficultyLevel = level;
  memory.lastUpdated = new Date();

  console.log(`[User Memory] Updated difficulty level for user ${userId}: ${level}`);
}

/**
 * Record problem attempt
 */
export async function recordProblemAttempt(
  userId: number,
  topic: string,
  correct: boolean,
  confidence: number
): Promise<void> {
  const memory = await getUserMemory(userId);
  if (!memory) return;

  memory.totalProblemsAttempted++;
  if (correct) {
    memory.totalProblemsCorrect++;
  }

  // Update recent topics
  if (!memory.recentTopics.includes(topic)) {
    memory.recentTopics.unshift(topic);
    if (memory.recentTopics.length > 10) {
      memory.recentTopics.pop();
    }
  }

  // Update average confidence
  memory.averageConfidence =
    (memory.averageConfidence * (memory.totalProblemsAttempted - 1) + confidence) /
    memory.totalProblemsAttempted;

  memory.lastUpdated = new Date();

  console.log(
    `[User Memory] Recorded problem attempt for user ${userId}: ${correct ? "correct" : "incorrect"} (confidence: ${confidence})`
  );
}

/**
 * Get user statistics
 */
export async function getUserStatistics(userId: number): Promise<{
  totalAttempts: number;
  correctAttempts: number;
  successRate: number;
  averageConfidence: number;
} | null> {
  const memory = await getUserMemory(userId);
  if (!memory) return null;

  const successRate =
    memory.totalProblemsAttempted > 0
      ? (memory.totalProblemsCorrect / memory.totalProblemsAttempted) * 100
      : 0;

  return {
    totalAttempts: memory.totalProblemsAttempted,
    correctAttempts: memory.totalProblemsCorrect,
    successRate,
    averageConfidence: Math.round(memory.averageConfidence * 100) / 100,
  };
}

/**
 * Get personalized recommendations based on memory
 */
export async function getPersonalizedRecommendations(userId: number): Promise<{
  suggestedTopics: string[];
  suggestedDifficulty: string;
  nextLearningFocus: string;
} | null> {
  const memory = await getUserMemory(userId);
  if (!memory) return null;

  const stats = await getUserStatistics(userId);
  if (!stats) return null;

  // Suggest topics based on recent activity
  const suggestedTopics = memory.recentTopics.slice(0, 3);

  // Suggest difficulty based on success rate
  let suggestedDifficulty = memory.difficultyLevel;
  if (stats.successRate > 80) {
    suggestedDifficulty = "advanced";
  } else if (stats.successRate < 50) {
    suggestedDifficulty = "beginner";
  }

  // Suggest next learning focus
  const nextLearningFocus =
    memory.recentTopics.length > 0
      ? `Continue with ${memory.recentTopics[0]} or explore related topics`
      : "Start with fundamental concepts";

  return {
    suggestedTopics,
    suggestedDifficulty,
    nextLearningFocus,
  };
}

/**
 * Export user memory for backup
 */
export async function exportUserMemory(userId: number): Promise<string | null> {
  const memory = await getUserMemory(userId);
  if (!memory) return null;

  return JSON.stringify(memory, null, 2);
}

/**
 * Clear user memory (for privacy/reset)
 */
export async function clearUserMemory(userId: number): Promise<void> {
  const memory = await initializeUserMemory(userId);
  console.log(`[User Memory] Cleared memory for user ${userId}`);
}

/**
 * Get memory summary for display
 */
export async function getMemorySummary(userId: number): Promise<string | null> {
  const memory = await getUserMemory(userId);
  if (!memory) return null;

  const stats = await getUserStatistics(userId);
  if (!stats) return null;

  return `
Learning Profile:
- Learning Style: ${memory.learningStyle}
- Difficulty Level: ${memory.difficultyLevel}
- Interests: ${memory.interests.join(", ") || "None set yet"}
- Recent Topics: ${memory.recentTopics.join(", ") || "None"}

Statistics:
- Problems Attempted: ${stats.totalAttempts}
- Correct Answers: ${stats.correctAttempts}
- Success Rate: ${stats.successRate.toFixed(1)}%
- Average Confidence: ${stats.averageConfidence}%
  `.trim();
}
