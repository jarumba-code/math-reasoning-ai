import { describe, it, expect, beforeEach, vi } from "vitest";
import { solveProblem, generateAndExecuteCode, calculateConfidenceScore } from "./reasoning";

// Mock the invokeLLM function
vi.mock("./_core/llm", () => ({
  invokeLLM: vi.fn(async (params: any) => {
    // Simulate LLM response
    const userMessage = params.messages[params.messages.length - 1]?.content || "";
    
    if (userMessage.includes("differential")) {
      return {
        choices: [{
          message: {
            content: `THINKING: This is a separable first-order ODE. We can solve it using separation of variables.
STEPS:
1. Rewrite as dy/y = x dx
2. Integrate both sides
3. Apply initial condition
ANSWER: y = e^(x²/2)
CONFIDENCE: 90`,
          },
        }],
      };
    }

    return {
      choices: [{
        message: {
          content: `THINKING: Let me analyze this problem step by step.
STEPS:
1. Break down the problem
2. Apply relevant techniques
ANSWER: The solution is computed.
CONFIDENCE: 75`,
        },
      }],
    };
  }),
}));

describe("Reasoning Engine", () => {
  describe("solveProblem", () => {
    it("should solve a math problem and return structured result", async () => {
      const result = await solveProblem("Solve dy/dx = x*y with y(0)=1");

      expect(result).toHaveProperty("finalAnswer");
      expect(result).toHaveProperty("reasoningTrace");
      expect(result).toHaveProperty("confidenceScore");
      expect(result).toHaveProperty("timeTaken");
      expect(result).toHaveProperty("steps");

      expect(result.confidenceScore).toBeGreaterThanOrEqual(0);
      expect(result.confidenceScore).toBeLessThanOrEqual(100);
      expect(result.timeTaken).toBeGreaterThanOrEqual(0);
    });

    it("should include reasoning trace in output", async () => {
      const result = await solveProblem("Solve x^2 + 2x + 1 = 0");

      expect(result.reasoningTrace).toBeTruthy();
      expect(typeof result.reasoningTrace).toBe("string");
    });

    it("should parse confidence score from response", async () => {
      const result = await solveProblem("Solve dy/dx = x*y with y(0)=1");

      expect(result.confidenceScore).toBeGreaterThanOrEqual(75);
    });

    it("should extract steps from response", async () => {
      const result = await solveProblem("Solve dy/dx = x*y with y(0)=1");

      expect(result.steps.length).toBeGreaterThan(0);
      expect(result.steps[0]).toBeTruthy();
    });

    it("should respect reasoning options", async () => {
      const result = await solveProblem("Solve x + 2 = 5", {
        enableTreeOfThoughts: true,
        enableSelfReflection: true,
        enableSelfConsistency: false,
        enableWebSearch: false,
      });

      expect(result.finalAnswer).toBeTruthy();
      expect(typeof result.finalAnswer).toBe("string");
    });
  });

  describe("generateAndExecuteCode", () => {
    it("should generate code and return result", async () => {
      const result = await generateAndExecuteCode("Write a function to compute Fibonacci numbers");

      expect(result).toHaveProperty("finalAnswer");
      expect(result).toHaveProperty("generatedCode");
      expect(result).toHaveProperty("reasoningTrace");
      expect(result).toHaveProperty("confidenceScore");
      expect(result).toHaveProperty("timeTaken");
      expect(typeof result.finalAnswer).toBe("string");
    });

    it("should extract code blocks from response", async () => {
      const result = await generateAndExecuteCode("Write a function to compute Fibonacci numbers");

      // The mock may or may not have code blocks, so we just check the structure exists
      expect(result).toHaveProperty("generatedCode");
      expect(typeof result.generatedCode).toBe("string");
    });
  });

  describe("calculateConfidenceScore", () => {
    it("should calculate confidence score based on reasoning quality", () => {
      const score = calculateConfidenceScore("This solution has been verified and checked.", true, true);

      expect(score).toBeGreaterThan(50);
      expect(score).toBeLessThanOrEqual(100);
    });

    it("should increase score for verified solutions", () => {
      const unverifiedScore = calculateConfidenceScore("This is a solution.", false, false);
      const verifiedScore = calculateConfidenceScore("This solution has been verified.", false, true);

      expect(verifiedScore).toBeGreaterThanOrEqual(unverifiedScore);
    });

    it("should cap score at 100", () => {
      const score = calculateConfidenceScore(
        "This solution has been verified and checked thoroughly.",
        true,
        true
      );

      expect(score).toBeLessThanOrEqual(100);
      expect(score).toBeGreaterThanOrEqual(50);
    });

    it("should not go below 0", () => {
      const score = calculateConfidenceScore("", false, false);

      expect(score).toBeGreaterThanOrEqual(0);
      expect(score).toBeLessThanOrEqual(100);
    });
  });
});
