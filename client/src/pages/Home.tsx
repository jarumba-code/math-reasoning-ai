import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { useLocation } from "wouter";
import { getLoginUrl } from "@/const";
import { useEffect } from "react";

export default function Home() {
  const { user, isAuthenticated, loading } = useAuth();
  const [, navigate] = useLocation();

  // Redirect to chat if already authenticated
  useEffect(() => {
    if (isAuthenticated && !loading) {
      navigate("/chat");
    }
  }, [isAuthenticated, loading, navigate]);

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-cyan-400 border-t-purple-500 rounded-full animate-spin mx-auto mb-4" />
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 text-white overflow-hidden">
      {/* Animated background elements */}
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-purple-500/10 rounded-full blur-3xl" />
        <div className="absolute bottom-0 left-0 w-96 h-96 bg-cyan-500/10 rounded-full blur-3xl" />
      </div>

      {/* Content */}
      <div className="relative z-10">
        {/* Header */}
        <header className="border-b border-white/10 backdrop-blur-sm">
          <div className="max-w-6xl mx-auto px-4 py-6 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-gradient-to-br from-cyan-400 to-purple-500 rounded-lg flex items-center justify-center">
                <span className="text-lg font-bold">🧠</span>
              </div>
              <h1 className="text-2xl font-bold bg-gradient-to-r from-cyan-400 to-purple-500 bg-clip-text text-transparent">
                Math Reasoning Agent
              </h1>
            </div>
          </div>
        </header>

        {/* Hero Section */}
        <main className="max-w-6xl mx-auto px-4 py-20">
          <div className="grid md:grid-cols-2 gap-12 items-center">
            {/* Left side - Content */}
            <div className="space-y-8">
              <div>
                <h2 className="text-5xl font-bold mb-6 leading-tight">
                  Solve Complex Problems with{" "}
                  <span className="bg-gradient-to-r from-cyan-400 to-purple-500 bg-clip-text text-transparent">
                    AI-Powered Reasoning
                  </span>
                </h2>
                <p className="text-xl text-gray-300 leading-relaxed">
                  Get step-by-step solutions to math problems and coding challenges using advanced reasoning strategies including Tree-of-Thoughts, Self-Reflection, and Self-Consistency.
                </p>
              </div>

              <div className="space-y-4">
                <h3 className="text-lg font-semibold text-cyan-400">Features:</h3>
                <ul className="space-y-3 text-gray-300">
                  <li className="flex items-start gap-3">
                    <span className="text-purple-400 mt-1">✓</span>
                    <span>Multi-step reasoning with detailed explanations</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="text-purple-400 mt-1">✓</span>
                    <span>Code generation and execution</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="text-purple-400 mt-1">✓</span>
                    <span>Confidence scores and reasoning traces</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="text-purple-400 mt-1">✓</span>
                    <span>Conversation history and memory management</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="text-purple-400 mt-1">✓</span>
                    <span>Responsive design for mobile and desktop</span>
                  </li>
                </ul>
              </div>

              <div className="flex gap-4 pt-4">
                <Button
                  size="lg"
                  className="bg-gradient-to-r from-cyan-400 to-purple-500 hover:from-cyan-500 hover:to-purple-600 text-black font-semibold px-8"
                  onClick={() => window.location.href = getLoginUrl()}
                >
                  Get Started
                </Button>
                <Button
                  size="lg"
                  variant="outline"
                  className="border-cyan-400 text-cyan-400 hover:bg-cyan-400/10"
                >
                  Learn More
                </Button>
              </div>
            </div>

            {/* Right side - Visual */}
            <div className="relative">
              <div className="bg-gradient-to-br from-cyan-500/20 to-purple-500/20 rounded-2xl p-8 border border-white/10 backdrop-blur-sm">
                <div className="space-y-4">
                  {/* Message 1 */}
                  <div className="bg-white/5 rounded-lg p-4 border border-white/10">
                    <p className="text-sm text-gray-300">
                      Solve the differential equation dy/dx = x*y with y(0)=1
                    </p>
                  </div>

                  {/* Message 2 */}
                  <div className="bg-gradient-to-r from-cyan-500/10 to-purple-500/10 rounded-lg p-4 border border-cyan-400/30 ml-8">
                    <p className="text-sm text-gray-200 font-mono">
                      <span className="text-cyan-400">Reasoning:</span> This is a separable ODE...
                    </p>
                    <div className="mt-3 pt-3 border-t border-white/10 text-xs text-gray-400">
                      <span className="text-cyan-400">Confidence: 95%</span>
                      <span className="ml-4 text-purple-400">Time: 2.34s</span>
                    </div>
                  </div>

                  {/* Message 3 */}
                  <div className="bg-white/5 rounded-lg p-4 border border-white/10">
                    <p className="text-sm text-gray-300">
                      Generate Python code to compute Fibonacci numbers
                    </p>
                  </div>

                  {/* Message 4 */}
                  <div className="bg-gradient-to-r from-cyan-500/10 to-purple-500/10 rounded-lg p-4 border border-cyan-400/30 ml-8">
                    <p className="text-xs text-gray-200 font-mono">
                      <span className="text-green-400">def fibonacci(n):</span>
                      <br />
                      <span className="text-gray-400">    # Implementation...</span>
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Stats Section */}
          <div className="grid md:grid-cols-3 gap-8 mt-20 pt-20 border-t border-white/10">
            <div className="text-center">
              <div className="text-4xl font-bold bg-gradient-to-r from-cyan-400 to-purple-500 bg-clip-text text-transparent mb-2">
                100+
              </div>
              <p className="text-gray-400">Concurrent Users</p>
            </div>
            <div className="text-center">
              <div className="text-4xl font-bold bg-gradient-to-r from-cyan-400 to-purple-500 bg-clip-text text-transparent mb-2">
                Sub-second
              </div>
              <p className="text-gray-400">Response Time</p>
            </div>
            <div className="text-center">
              <div className="text-4xl font-bold bg-gradient-to-r from-cyan-400 to-purple-500 bg-clip-text text-transparent mb-2">
                99.9%
              </div>
              <p className="text-gray-400">Uptime</p>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
