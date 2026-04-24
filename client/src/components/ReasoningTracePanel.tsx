import { X, ChevronDown, ChevronUp } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Streamdown } from "streamdown";

interface ReasoningTracePanelProps {
  message: any;
  onClose: () => void;
}

export default function ReasoningTracePanel({ message, onClose }: ReasoningTracePanelProps) {
  const [expandedSections, setExpandedSections] = useState({
    reasoning: true,
    steps: true,
    code: false,
  });

  const toggleSection = (section: keyof typeof expandedSections) => {
    setExpandedSections(prev => ({
      ...prev,
      [section]: !prev[section],
    }));
  };

  return (
    <div className="w-96 border-l border-border bg-card overflow-y-auto hidden lg:flex flex-col">
      {/* Header */}
      <div className="sticky top-0 bg-card border-b border-border p-4 flex items-center justify-between">
        <h3 className="font-bold text-lg">Reasoning Trace</h3>
        <Button variant="ghost" size="sm" onClick={onClose}>
          <X className="w-4 h-4" />
        </Button>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* Metadata */}
        <Card className="p-3 bg-muted">
          <div className="space-y-2 text-sm">
            {typeof message.confidenceScore === "number" && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">Confidence:</span>
                <span className="text-cyan-400 font-semibold">{message.confidenceScore}%</span>
              </div>
            )}
            {typeof message.timeTaken === "number" && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">Time:</span>
                <span className="text-purple-400 font-semibold">
                  {(message.timeTaken / 1000).toFixed(2)}s
                </span>
              </div>
            )}
          </div>
        </Card>

        {/* Reasoning Trace */}
        {message.reasoningTrace && (
          <div>
            <button
              onClick={() => toggleSection("reasoning")}
              className="w-full flex items-center justify-between p-3 bg-muted rounded-lg hover:bg-muted/80 transition-colors"
            >
              <span className="font-semibold text-sm">Reasoning Process</span>
              {expandedSections.reasoning ? (
                <ChevronUp className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
            </button>
            {expandedSections.reasoning && (
              <div className="mt-2 p-3 bg-background rounded-lg border border-border text-sm max-h-64 overflow-y-auto">
                <Streamdown>{message.reasoningTrace}</Streamdown>
              </div>
            )}
          </div>
        )}

        {/* Steps */}
        {message.steps && message.steps.length > 0 && (
          <div>
            <button
              onClick={() => toggleSection("steps")}
              className="w-full flex items-center justify-between p-3 bg-muted rounded-lg hover:bg-muted/80 transition-colors"
            >
              <span className="font-semibold text-sm">Solution Steps</span>
              {expandedSections.steps ? (
                <ChevronUp className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
            </button>
            {expandedSections.steps && (
              <div className="mt-2 p-3 bg-background rounded-lg border border-border text-sm space-y-2 max-h-64 overflow-y-auto">
                {message.steps.map((step: string, idx: number) => (
                  <div key={idx} className="flex gap-2">
                    <span className="text-cyan-400 font-semibold flex-shrink-0">
                      {idx + 1}.
                    </span>
                    <span>{step}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Generated Code */}
        {message.generatedCode && (
          <div>
            <button
              onClick={() => toggleSection("code")}
              className="w-full flex items-center justify-between p-3 bg-muted rounded-lg hover:bg-muted/80 transition-colors"
            >
              <span className="font-semibold text-sm">Generated Code</span>
              {expandedSections.code ? (
                <ChevronUp className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
            </button>
            {expandedSections.code && (
              <div className="mt-2 p-3 bg-background rounded-lg border border-border text-xs font-mono max-h-64 overflow-y-auto">
                <pre className="whitespace-pre-wrap break-words">
                  {message.generatedCode}
                </pre>
              </div>
            )}
          </div>
        )}

        {/* Execution Output */}
        {message.executionOutput && (
          <div className="p-3 bg-background rounded-lg border border-border text-xs font-mono max-h-32 overflow-y-auto">
            <div className="text-muted-foreground mb-2">Output:</div>
            <pre className="whitespace-pre-wrap break-words text-green-400">
              {message.executionOutput}
            </pre>
          </div>
        )}
      </div>
    </div>
  );
}
