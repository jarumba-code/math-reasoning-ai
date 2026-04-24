import { invokeLLM } from "./_core/llm";

export interface ReasoningOptions {
  enableTreeOfThoughts?: boolean;
  enableSelfReflection?: boolean;
  enableSelfConsistency?: boolean;
  enableWebSearch?: boolean;
  codeMode?: boolean;
}

export interface ReasoningResult {
  finalAnswer: string;
  reasoningTrace: string;
  confidenceScore: number;
  generatedCode?: string;
  executionOutput?: string;
  timeTaken: number;
  steps: string[];
}

/**
 * System prompt for math and code reasoning with multi-step strategies
 */
const MATH_REASONING_SYSTEM_PROMPT = `You are an expert AI assistant specialized in mathematical reasoning and code generation. 

Your approach combines multiple reasoning strategies:

1. **ReAct Loop**: Reason about the problem → Choose appropriate actions → Observe results → Iterate
2. **Chain-of-Thought**: Break down problems into clear, sequential steps
3. **Tree-of-Thoughts**: When multiple approaches exist, explore and evaluate them
4. **Self-Reflection**: Critique your own work, identify errors, and verify correctness
5. **Self-Consistency**: Generate multiple solutions and identify the most reliable answer

When solving problems:
- Start by understanding the problem and identifying what's being asked
- Break it into manageable sub-problems
- Show your work step-by-step with clear reasoning
- Use mathematical notation and code syntax appropriately
- Verify your answer by checking it against the problem constraints
- Provide a confidence score (0-100) based on solution certainty

For code generation:
- Write clean, well-commented Python code
- Include error handling and edge cases
- Explain the algorithm and approach
- Provide example usage

Format your response as:
THINKING: [Your step-by-step reasoning]
STEPS: [Numbered list of solution steps]
ANSWER: [Final answer or generated code]
CONFIDENCE: [0-100]`;

/**
 * Solve a math or coding problem using multi-step reasoning
 */
export async function solveProblem(
  problem: string,
  options: ReasoningOptions = {}
): Promise<ReasoningResult> {
  const startTime = Date.now();
  const steps: string[] = [];

  try {
    // Build the user message with reasoning options
    let userMessage = problem;
    if (options.enableTreeOfThoughts) {
      userMessage += "\n\n[Use Tree-of-Thoughts: explore multiple solution approaches and select the best one]";
    }
    if (options.enableSelfReflection) {
      userMessage += "\n[Use Self-Reflection: critique your work and verify correctness]";
    }
    if (options.enableSelfConsistency) {
      userMessage += "\n[Use Self-Consistency: generate multiple solutions and identify the most reliable answer]";
    }

    // Call the LLM
    const response = await invokeLLM({
      messages: [
        { role: "system", content: MATH_REASONING_SYSTEM_PROMPT },
        { role: "user", content: userMessage },
      ],
    });

    // Parse the response
    let responseText = "";
    if (typeof response === "string") {
      responseText = response;
    } else if (response && typeof response === "object" && "choices" in response) {
      const choices = (response as any).choices;
      responseText = choices?.[0]?.message?.content || "";
    } else {
      responseText = String(response);
    }
    
    // Extract components from response
    const thinkingMatch = responseText.match(/THINKING:\s*([\s\S]*?)(?=STEPS:|$)/);
    const stepsMatch = responseText.match(/STEPS:\s*([\s\S]*?)(?=ANSWER:|$)/);
    const answerMatch = responseText.match(/ANSWER:\s*([\s\S]*?)(?=CONFIDENCE:|$)/);
    const confidenceMatch = responseText.match(/CONFIDENCE:\s*(\d+)/);

    const thinking = thinkingMatch?.[1]?.trim() || "";
    const stepsText = stepsMatch?.[1]?.trim() || "";
    const answer = answerMatch?.[1]?.trim() || responseText;
    const confidence = parseInt(confidenceMatch?.[1] || "75", 10);

    // Parse steps
    if (stepsText) {
      steps.push(...stepsText.split("\n").filter(s => s.trim()));
    }

    const timeTaken = Date.now() - startTime;

    return {
      finalAnswer: answer,
      reasoningTrace: thinking || responseText,
      confidenceScore: Math.min(100, Math.max(0, confidence)),
      timeTaken,
      steps,
    };
  } catch (error) {
    const timeTaken = Date.now() - startTime;
    throw new Error(`Reasoning failed: ${error instanceof Error ? error.message : String(error)}`);
  }
}

/**
 * Generate and execute code based on a problem description
 */
export async function generateAndExecuteCode(
  problem: string,
  options: ReasoningOptions = {}
): Promise<ReasoningResult> {
  const startTime = Date.now();
  const steps: string[] = [];

  try {
    const userMessage = `${problem}

Please write Python code to solve this problem. Include:
1. Clear comments explaining the approach
2. Error handling
3. Example usage
4. Output of running the code`;

    const response = await invokeLLM({
      messages: [
        { role: "system", content: MATH_REASONING_SYSTEM_PROMPT },
        { role: "user", content: userMessage },
      ],
    });

    let responseText = "";
    if (typeof response === "string") {
      responseText = response;
    } else if (response && typeof response === "object" && "choices" in response) {
      const choices = (response as any).choices;
      responseText = choices?.[0]?.message?.content || "";
    } else {
      responseText = String(response);
    }

    // Extract code blocks
    const codeMatch = responseText.match(/```python\n([\s\S]*?)\n```/);
    const generatedCode = codeMatch?.[1] || "";

    // Extract answer
    const answerMatch = responseText.match(/ANSWER:\s*([\s\S]*?)(?=CONFIDENCE:|$)/);
    const answer = answerMatch?.[1]?.trim() || responseText;

    const confidenceMatch = responseText.match(/CONFIDENCE:\s*(\d+)/);
    const confidence = parseInt(confidenceMatch?.[1] || "75", 10);

    const timeTaken = Date.now() - startTime;

    return {
      finalAnswer: answer,
      generatedCode,
      reasoningTrace: responseText,
      confidenceScore: Math.min(100, Math.max(0, confidence)),
      timeTaken,
      steps,
    };
  } catch (error) {
    const timeTaken = Date.now() - startTime;
    throw new Error(`Code generation failed: ${error instanceof Error ? error.message : String(error)}`);
  }
}

/**
 * Perform web search to gather information (placeholder for integration)
 */
export async function performWebSearch(query: string): Promise<any[]> {
  // This is a placeholder. In production, integrate with a real search API
  // For now, return empty results
  console.log(`[Web Search] Query: ${query}`);
  return [];
}

/**
 * Calculate confidence score based on reasoning quality
 */
export function calculateConfidenceScore(
  reasoning: string,
  hasMultipleSolutions: boolean = false,
  isVerified: boolean = false
): number {
  let score = 50; // Base score

  // Increase score based on reasoning quality
  if (reasoning.includes("verified") || reasoning.includes("check")) score += 15;
  if (reasoning.includes("step") || reasoning.includes("therefore")) score += 10;
  if (hasMultipleSolutions) score += 10;
  if (isVerified) score += 15;

  return Math.min(100, Math.max(0, score));
}
