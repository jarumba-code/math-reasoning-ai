import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

interface ReasoningTogglePanelProps {
  options: {
    enableTreeOfThoughts: boolean;
    enableSelfReflection: boolean;
    enableSelfConsistency: boolean;
    enableWebSearch: boolean;
  };
  onChange: (options: any) => void;
}

export default function ReasoningTogglePanel({
  options,
  onChange,
}: ReasoningTogglePanelProps) {
  const handleToggle = (key: keyof typeof options) => {
    onChange({
      ...options,
      [key]: !options[key],
    });
  };

  return (
    <Card className="p-3 bg-muted">
      <div className="space-y-3">
        <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
          Reasoning Modes
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label htmlFor="tot" className="text-sm cursor-pointer">
              Tree-of-Thoughts
            </Label>
            <Switch
              id="tot"
              checked={options.enableTreeOfThoughts}
              onCheckedChange={() => handleToggle("enableTreeOfThoughts")}
            />
          </div>

          <div className="flex items-center justify-between">
            <Label htmlFor="reflect" className="text-sm cursor-pointer">
              Self-Reflection
            </Label>
            <Switch
              id="reflect"
              checked={options.enableSelfReflection}
              onCheckedChange={() => handleToggle("enableSelfReflection")}
            />
          </div>

          <div className="flex items-center justify-between">
            <Label htmlFor="consistency" className="text-sm cursor-pointer">
              Self-Consistency
            </Label>
            <Switch
              id="consistency"
              checked={options.enableSelfConsistency}
              onCheckedChange={() => handleToggle("enableSelfConsistency")}
            />
          </div>

          <div className="flex items-center justify-between">
            <Label htmlFor="search" className="text-sm cursor-pointer">
              Web Search
            </Label>
            <Switch
              id="search"
              checked={options.enableWebSearch}
              onCheckedChange={() => handleToggle("enableWebSearch")}
            />
          </div>
        </div>
      </div>
    </Card>
  );
}
