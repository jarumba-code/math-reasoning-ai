import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, router, protectedProcedure } from "./_core/trpc";
import { z } from "zod";
import { solveProblem, generateAndExecuteCode } from "./reasoning";
import * as db from "./db";
import { TRPCError } from "@trpc/server";
import { llmResponseCache, llmDeduplicator, getCacheStats } from "./cache";
import { fileRouter } from "./fileRouters";

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return {
        success: true,
      } as const;
    }),
  }),

  // ============================================================================
  // USER PROFILE & PREFERENCES
  // ============================================================================
  user: router({
    profile: protectedProcedure.query(async ({ ctx }) => {
      return ctx.user;
    }),

    updateProfile: protectedProcedure
      .input(z.object({
        name: z.string().optional(),
        phone: z.string().optional(),
        age: z.number().int().min(1).max(150).optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        const updated = await db.upsertUser({
          openId: ctx.user!.openId,
          name: input.name,
          phone: input.phone,
          age: input.age,
        });
        return ctx.user;
      }),

    preferences: protectedProcedure.query(async ({ ctx }) => {
      let prefs = await db.getUserPreferences(ctx.user!.id);
      if (!prefs) {
        prefs = await db.createUserPreferences(ctx.user!.id);
      }
      return prefs;
    }),

    updatePreferences: protectedProcedure
      .input(z.object({
        enableTreeOfThoughts: z.boolean().optional(),
        enableSelfReflection: z.boolean().optional(),
        enableSelfConsistency: z.boolean().optional(),
        enableWebSearch: z.boolean().optional(),
        codeMode: z.boolean().optional(),
        theme: z.enum(["dark", "light"]).optional(),
        language: z.string().optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        const updated = await db.updateUserPreferences(ctx.user!.id, input);
        return updated;
      }),
  }),

  // ============================================================================
  // CONVERSATIONS
  // ============================================================================
  conversation: router({
    list: protectedProcedure
      .input(z.object({ limit: z.number().int().min(1).max(100).default(50) }).optional())
      .query(async ({ ctx, input }) => {
        return db.getUserConversations(ctx.user!.id, input?.limit || 50);
      }),

    create: protectedProcedure
      .input(z.object({ title: z.string().optional() }))
      .mutation(async ({ ctx, input }) => {
        const conv = await db.createConversation(ctx.user!.id, input.title);
        if (!conv) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
        return conv;
      }),

    get: protectedProcedure
      .input(z.object({ conversationId: z.number() }))
      .query(async ({ ctx, input }) => {
        const conv = await db.getConversation(input.conversationId, ctx.user!.id);
        if (!conv) throw new TRPCError({ code: "NOT_FOUND" });
        return conv;
      }),

    updateTitle: protectedProcedure
      .input(z.object({ conversationId: z.number(), title: z.string() }))
      .mutation(async ({ ctx, input }) => {
        const conv = await db.updateConversationTitle(input.conversationId, ctx.user!.id, input.title);
        if (!conv) throw new TRPCError({ code: "NOT_FOUND" });
        return conv;
      }),

    delete: protectedProcedure
      .input(z.object({ conversationId: z.number() }))
      .mutation(async ({ ctx, input }) => {
        const success = await db.deleteConversation(input.conversationId, ctx.user!.id);
        return { success };
      }),

    messages: protectedProcedure
      .input(z.object({ conversationId: z.number(), limit: z.number().int().min(1).max(100).default(100) }))
      .query(async ({ ctx, input }) => {
        // Verify conversation belongs to user
        const conv = await db.getConversation(input.conversationId, ctx.user!.id);
        if (!conv) throw new TRPCError({ code: "NOT_FOUND" });

        return db.getConversationMessages(input.conversationId, ctx.user!.id, input.limit);
      }),
  }),

  // ============================================================================
  // REASONING & PROBLEM SOLVING
  // ============================================================================
  reasoning: router({
    solve: protectedProcedure
      .input(z.object({
        conversationId: z.number(),
        problem: z.string().min(1),
        enableTreeOfThoughts: z.boolean().default(true),
        enableSelfReflection: z.boolean().default(true),
        enableSelfConsistency: z.boolean().default(true),
        enableWebSearch: z.boolean().default(false),
      }))
      .mutation(async ({ ctx, input }) => {
        // Verify conversation belongs to user
        const conv = await db.getConversation(input.conversationId, ctx.user!.id);
        if (!conv) throw new TRPCError({ code: "NOT_FOUND" });

        try {
          // Store user message
          const userMsg = await db.createMessage({
            conversationId: input.conversationId,
            userId: ctx.user!.id,
            role: "user",
            content: input.problem,
          });

          // Solve the problem with caching and deduplication
          const cacheKey = {
            problem: input.problem,
            treeOfThoughts: input.enableTreeOfThoughts,
            selfReflection: input.enableSelfReflection,
            selfConsistency: input.enableSelfConsistency,
            webSearch: input.enableWebSearch,
          };

          const result = await llmDeduplicator.execute(cacheKey, async () => {
            const cached = llmResponseCache.get(cacheKey);
            if (cached) {
              console.log(`[Cache] LLM response cache hit for: ${input.problem.substring(0, 50)}...`);
              return cached;
            }

            const freshResult = await solveProblem(input.problem, {
              enableTreeOfThoughts: input.enableTreeOfThoughts,
              enableSelfReflection: input.enableSelfReflection,
              enableSelfConsistency: input.enableSelfConsistency,
              enableWebSearch: input.enableWebSearch,
            });

            llmResponseCache.set(cacheKey, freshResult, 3600);
            return freshResult;
          });

          // Store AI response
          const aiMsg = await db.createMessage({
            conversationId: input.conversationId,
            userId: ctx.user!.id,
            role: "assistant",
            content: result.finalAnswer,
            reasoningTrace: result.reasoningTrace,
            confidenceScore: result.confidenceScore,
            timeTaken: result.timeTaken,
            usedTreeOfThoughts: input.enableTreeOfThoughts,
            usedSelfReflection: input.enableSelfReflection,
            usedSelfConsistency: input.enableSelfConsistency,
            usedWebSearch: input.enableWebSearch,
          });

          return {
            finalAnswer: result.finalAnswer,
            reasoningTrace: result.reasoningTrace,
            confidenceScore: result.confidenceScore,
            timeTaken: result.timeTaken,
            steps: result.steps,
          };
        } catch (error) {
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: error instanceof Error ? error.message : "Failed to solve problem",
          });
        }
      }),

    generateCode: protectedProcedure
      .input(z.object({
        conversationId: z.number(),
        problem: z.string().min(1),
      }))
      .mutation(async ({ ctx, input }) => {
        // Verify conversation belongs to user
        const conv = await db.getConversation(input.conversationId, ctx.user!.id);
        if (!conv) throw new TRPCError({ code: "NOT_FOUND" });

        try {
          // Store user message
          const userMsg = await db.createMessage({
            conversationId: input.conversationId,
            userId: ctx.user!.id,
            role: "user",
            content: input.problem,
          });

          // Generate code
          const result = await generateAndExecuteCode(input.problem, { codeMode: true });

          // Store AI response
          const aiMsg = await db.createMessage({
            conversationId: input.conversationId,
            userId: ctx.user!.id,
            role: "assistant",
            content: result.finalAnswer,
            generatedCode: result.generatedCode,
            reasoningTrace: result.reasoningTrace,
            confidenceScore: result.confidenceScore,
            timeTaken: result.timeTaken,
          });

          return {
            messageId: aiMsg?.id,
            finalAnswer: result.finalAnswer,
            generatedCode: result.generatedCode,
            reasoningTrace: result.reasoningTrace,
            confidenceScore: result.confidenceScore,
            timeTaken: result.timeTaken,
          };
        } catch (error) {
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: error instanceof Error ? error.message : "Failed to generate code",
          });
        }
      }),
    }),

  // ============================================================================
  // FILE UPLOADS
  // ============================================================================
  files: fileRouter,
});
export type AppRouter = typeof appRouter;
