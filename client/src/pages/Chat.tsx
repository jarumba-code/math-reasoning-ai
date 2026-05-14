import { useState, useRef, useEffect } from "react";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Loader2, Send, Menu, X, Settings, Paperclip } from "lucide-react";
import { useLocation } from "wouter";
import { Streamdown } from "streamdown";
import ReasoningTracePanel from "@/components/ReasoningTracePanel";
import ConversationHistory from "@/components/ConversationHistory";
import ReasoningTogglePanel from "@/components/ReasoningTogglePanel";

export default function Chat() {
  const { user } = useAuth();
  const [, navigate] = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [currentConversationId, setCurrentConversationId] = useState<number | null>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [selectedMessage, setSelectedMessage] = useState<any>(null);
  const [reasoningOptions, setReasoningOptions] = useState({
    enableTreeOfThoughts: true,
    enableSelfReflection: true,
    enableSelfConsistency: true,
    enableWebSearch: false,
  });
  const [uploadedFiles, setUploadedFiles] = useState<File[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const fileLimitsQuery = trpc.files.getLimits.useQuery();

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const conversationListQuery = trpc.conversation.list.useQuery();
  const createConversationMutation = trpc.conversation.create.useMutation();
  const getMessagesQuery = trpc.conversation.messages.useQuery(
    currentConversationId ? { conversationId: currentConversationId, limit: 100 } : ({ conversationId: 0, limit: 100 } as any),
    { enabled: !!currentConversationId }
  );
  const solveMutation = trpc.reasoning.solve.useMutation();

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    const maxSize = fileLimitsQuery.data?.maxFileSize || 10 * 1024 * 1024;
    const maxFiles = fileLimitsQuery.data?.maxFilesPerMessage || 5;

    const validFiles = files.filter(file => {
      if (file.size > maxSize) {
        alert(`File ${file.name} exceeds maximum size of ${maxSize / 1024 / 1024}MB`);
        return false;
      }
      return true;
    });

    if (uploadedFiles.length + validFiles.length > maxFiles) {
      alert(`Maximum ${maxFiles} files per message`);
      return;
    }

    setUploadedFiles(prev => [...prev, ...validFiles]);
  };

  const handleRemoveFile = (index: number) => {
    setUploadedFiles(prev => prev.filter((_, i) => i !== index));
  };

  const handleAttachClick = () => {
    fileInputRef.current?.click();
  };

  // Scroll to bottom when messages change
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sidebarOpen]);

  // Load messages when conversation changes
  useEffect(() => {
    if (getMessagesQuery.data) {
      setMessages(getMessagesQuery.data as any);
    }
  }, [getMessagesQuery.data]);

  // Initialize with first conversation or create new one
  useEffect(() => {
    if (!currentConversationId && conversationListQuery.data) {
      if (conversationListQuery.data.length === 0) {
        handleNewConversation();
      } else if (conversationListQuery.data.length > 0) {
        setCurrentConversationId(conversationListQuery.data[0].id);
      }
    }
  }, [conversationListQuery.data, currentConversationId]);

  const handleNewConversation = async () => {
    const newConv = await createConversationMutation.mutateAsync({});
    if (newConv) {
      setCurrentConversationId(newConv.id);
      setMessages([]);
    }
  };

  const handleSend = async () => {
    if (!input.trim() || !currentConversationId || isLoading) return;

    const userMessage = input;
    setInput("");
    setIsLoading(true);

    try {
      // Add user message to UI immediately
      const newUserMessage = {
        role: "user" as const,
        content: userMessage,
        createdAt: new Date(),
      };
      setMessages(prev => [...prev, newUserMessage]);

      // Call the solve mutation
      const result = await solveMutation.mutateAsync({
        conversationId: currentConversationId,
        problem: userMessage,
        ...reasoningOptions,
      });

      // Add AI response to UI
      const newAiMessage: any = {
        id: Date.now(),
        role: "assistant",
        content: result.finalAnswer,
        reasoningTrace: result.reasoningTrace,
        confidenceScore: result.confidenceScore,
        timeTaken: result.timeTaken,
        steps: result.steps,
        createdAt: new Date(),
      };
      setMessages(prev => [...prev, newAiMessage]);
      setSelectedMessage(newAiMessage);

      // Refresh conversation list
      conversationListQuery.refetch();
    } catch (error) {
      console.error("Error solving problem:", error);
      setMessages(prev => [...prev, {
        role: "assistant" as const,
        content: "Error: Failed to process your request. Please try again.",
        createdAt: new Date(),
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSelectConversation = (conversationId: number) => {
    setCurrentConversationId(conversationId);
    setSelectedMessage(null);
  };

  return (
    <div className="flex h-screen bg-background text-foreground">
      {/* Sidebar */}
      <div
        className={`${
          sidebarOpen ? "w-64" : "w-0"
        } transition-all duration-300 border-r border-border bg-card overflow-hidden flex flex-col`}
      >
        <div className="p-4 border-b border-border">
          <Button
            onClick={handleNewConversation}
            className="w-full"
            variant="default"
          >
            New Chat
          </Button>
        </div>

        <div className="flex-1 overflow-y-auto">
          {conversationListQuery.data && (
            <ConversationHistory
              conversations={conversationListQuery.data as any}
              currentId={currentConversationId}
              onSelect={handleSelectConversation}
            />
          )}
        </div>

        <div className="p-4 border-t border-border">
          <Button
            onClick={() => navigate("/settings")}
            variant="outline"
            className="w-full justify-start"
          >
            <Settings className="w-4 h-4 mr-2" />
            Settings
          </Button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col">
        {/* Header */}
        <div className="border-b border-border bg-card p-4 flex items-center justify-between">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="md:hidden"
          >
            {sidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </Button>
          <h1 className="text-xl font-bold bg-gradient-to-r from-cyan-400 to-purple-500 bg-clip-text text-transparent">
            Math Reasoning Agent
          </h1>
          <div className="w-8" />
        </div>

        {/* Messages Area */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {messages.length === 0 ? (
            <div className="flex items-center justify-center h-full">
              <div className="text-center">
                <h2 className="text-2xl font-bold mb-2">Welcome to Math Reasoning Agent</h2>
                <p className="text-muted-foreground mb-4">
                  Ask me anything about math, coding, or complex problem-solving.
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {messages.map((msg: any, idx: number) => (
                <div
                  key={idx}
                  className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
                >
                  <Card
                    className={`max-w-2xl p-4 cursor-pointer hover:shadow-lg transition-shadow ${
                      msg.role === "user"
                        ? "bg-primary text-primary-foreground"
                        : "bg-muted"
                    }`}
                    onClick={() => msg.role === "assistant" && setSelectedMessage(msg)}
                  >
                    <Streamdown>{String(msg.content)}</Streamdown>
                    {msg.role === "assistant" && typeof msg.confidenceScore === "number" && (
                      <div className="mt-3 pt-3 border-t border-border/50 text-xs flex gap-4">
                        <span className="text-cyan-400">
                          Confidence: {msg.confidenceScore}%
                        </span>
                        {typeof msg.timeTaken === "number" && (
                          <span className="text-purple-400">
                            Time: {(msg.timeTaken / 1000).toFixed(2)}s
                          </span>
                        )}
                      </div>
                    )}
                  </Card>
                </div>
              ))}
              <div ref={messagesEndRef} />
            </div>
          )}
        </div>

        {/* Input Area */}
        <div className="border-t border-border bg-card p-4 space-y-4">
          <ReasoningTogglePanel
            options={reasoningOptions}
            onChange={setReasoningOptions}
          />

          {uploadedFiles.length > 0 && (
            <div className="mb-3 flex flex-wrap gap-2">
              {uploadedFiles.map((file, idx) => (
                <div key={idx} className="flex items-center gap-2 bg-slate-700 px-3 py-1 rounded-full text-sm">
                  <span className="truncate max-w-[150px]">{file.name}</span>
                  <button
                    onClick={() => handleRemoveFile(idx)}
                    className="hover:text-red-400"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="flex gap-2">
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyPress={(e) => e.key === "Enter" && handleSend()}
              placeholder="Enter a math problem or coding task..."
              disabled={isLoading}
              className="flex-1"
            />
            <Button
              onClick={handleAttachClick}
              variant="outline"
              size="icon"
              title="Attach files (images, videos, documents up to 10MB)"
            >
              <Paperclip className="w-4 h-4" />
            </Button>
            <Button
              onClick={handleSend}
              disabled={isLoading || !input.trim()}
              className="px-6"
            >
              {isLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
            </Button>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/*,video/*,.pdf,.doc,.docx,.txt"
            onChange={handleFileSelect}
            className="hidden"
          />
        </div>
      </div>

      {/* Reasoning Trace Panel */}
      {selectedMessage && selectedMessage.role === "assistant" && (
        <ReasoningTracePanel
          message={selectedMessage}
          onClose={() => setSelectedMessage(null)}
        />
      )}


    </div>
  );
}
