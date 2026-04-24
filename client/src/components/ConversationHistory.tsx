import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import { formatDistanceToNow } from "date-fns";

interface ConversationHistoryProps {
  conversations: any[];
  currentId: number | null;
  onSelect: (id: number) => void;
}

export default function ConversationHistory({
  conversations,
  currentId,
  onSelect,
}: ConversationHistoryProps) {
  const deleteConvMutation = trpc.conversation.delete.useMutation();

  const handleDelete = async (e: React.MouseEvent, conversationId: number) => {
    e.stopPropagation();
    if (confirm("Delete this conversation?")) {
      await deleteConvMutation.mutateAsync({ conversationId });
    }
  };

  if (conversations.length === 0) {
    return (
      <div className="p-4 text-center text-muted-foreground text-sm">
        No conversations yet. Create one to get started!
      </div>
    );
  }

  return (
    <div className="space-y-1 p-2">
      {conversations.map((conv) => (
        <div
          key={conv.id}
          onClick={() => onSelect(conv.id)}
          className={`group p-3 rounded-lg cursor-pointer transition-colors flex items-center justify-between gap-2 ${
            currentId === conv.id
              ? "bg-primary text-primary-foreground"
              : "hover:bg-muted text-foreground"
          }`}
        >
          <div className="flex-1 min-w-0">
            <div className="font-medium truncate text-sm">
              {conv.title || "Untitled"}
            </div>
            <div className="text-xs opacity-70">
              {formatDistanceToNow(new Date(conv.updatedAt), { addSuffix: true })}
            </div>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={(e) => handleDelete(e, conv.id)}
            className="opacity-0 group-hover:opacity-100 transition-opacity"
          >
            <Trash2 className="w-3 h-3" />
          </Button>
        </div>
      ))}
    </div>
  );
}
