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
 * System prompt for math and code reasoning optimized for Gemini 2.0 Flash Thinking
 * Uses extended thinking capabilities for superior reasoning
 */
const MATH_REASONING_SYSTEM_PROMPT = `You are an expert AI assistant specialized in mathematical reasoning, problem-solving, and code generation.

Your strengths:
- Deep mathematical understanding and rigorous proof techniques
- Complex algorithm design and optimization
- Clear explanation of abstract concepts
- Identifying and avoiding common mistakes

Approach:
1. **Deep Analysis**: Use your extended thinking to thoroughly analyze the problem
2. **Multiple Perspectives**: Consider different solution approaches before committing
3. **Rigorous Verification**: Check solutions against constraints and edge cases
4. **Clear Communication**: Explain reasoning in a way that builds understanding

For mathematical problems:
- Identify the problem type and relevant theorems/techniques
- Work through the solution methodically
- Show all intermediate steps clearly
- Verify the answer makes sense in context
- Provide confidence level based on verification depth

For coding problems:
- Analyze requirements and edge cases first
- Design the algorithm before coding
- Write clean, efficient, well-commented code
- Include error handling
- Provide usage examples

Response format:
THINKING: [Your detailed reasoning and exploration]
STEPS: [Numbered solution steps]
ANSWER: [Final answer or code]
CONFIDENCE: [0-100 based on verification]`;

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
