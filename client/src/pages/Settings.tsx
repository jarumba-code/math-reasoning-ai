import { useState } from "react";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import { ArrowLeft, Loader2 } from "lucide-react";
import { useLocation } from "wouter";

export default function Settings() {
  const { user, logout } = useAuth();
  const [, navigate] = useLocation();
  const [isEditing, setIsEditing] = useState(false);

  // Queries and mutations
  const profileQuery = trpc.user.profile.useQuery();
  const preferencesQuery = trpc.user.preferences.useQuery();
  const updateProfileMutation = trpc.user.updateProfile.useMutation();
  const updatePreferencesMutation = trpc.user.updatePreferences.useMutation();

  // Form state
  const [formData, setFormData] = useState({
    name: user?.name || "",
    phone: user?.phone || "",
    age: user?.age ? String(user.age) : "",
  });

  const [preferences, setPreferences] = useState({
    enableTreeOfThoughts: true,
    enableSelfReflection: true,
    enableSelfConsistency: true,
    enableWebSearch: false,
    theme: "dark" as "dark" | "light",
  });

  // Update preferences from query
  if (preferencesQuery.data && !preferences.enableTreeOfThoughts) {
    setPreferences({
      enableTreeOfThoughts: preferencesQuery.data.enableTreeOfThoughts,
      enableSelfReflection: preferencesQuery.data.enableSelfReflection,
      enableSelfConsistency: preferencesQuery.data.enableSelfConsistency,
      enableWebSearch: preferencesQuery.data.enableWebSearch,
      theme: (preferencesQuery.data.theme as "dark" | "light") || "dark",
    });
  }

  const handleProfileChange = (field: string, value: string | number) => {
    setFormData(prev => ({
      ...prev,
      [field]: String(value),
    }));
  };

  const handleSaveProfile = async () => {
    try {
      await updateProfileMutation.mutateAsync({
        name: formData.name || undefined,
        phone: formData.phone || undefined,
        age: formData.age ? parseInt(formData.age) : undefined,
      });
      toast.success("Profile updated successfully");
      setIsEditing(false);
    } catch (error) {
      toast.error("Failed to update profile");
    }
  };

  const handleSavePreferences = async () => {
    try {
      await updatePreferencesMutation.mutateAsync(preferences);
      toast.success("Preferences updated successfully");
    } catch (error) {
      toast.error("Failed to update preferences");
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate("/");
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="border-b border-border bg-card sticky top-0 z-10">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center gap-4">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate("/chat")}
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Chat
          </Button>
          <h1 className="text-2xl font-bold">Settings</h1>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-4xl mx-auto px-4 py-8 space-y-8">
        {/* Profile Section */}
        <Card className="p-6">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xl font-bold">Profile Information</h2>
            <Button
              variant={isEditing ? "default" : "outline"}
              onClick={() => setIsEditing(!isEditing)}
            >
              {isEditing ? "Cancel" : "Edit"}
            </Button>
          </div>

          <div className="space-y-4">
            <div>
              <Label htmlFor="name">Full Name</Label>
              <Input
                id="name"
                value={formData.name}
                onChange={(e) => handleProfileChange("name", e.target.value)}
                disabled={!isEditing}
                className="mt-2"
              />
            </div>

            <div>
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                value={user?.email || ""}
                disabled
                className="mt-2"
              />
            </div>

            <div>
              <Label htmlFor="phone">Phone Number</Label>
              <Input
                id="phone"
                type="tel"
                value={formData.phone}
                onChange={(e) => handleProfileChange("phone", e.target.value)}
                disabled={!isEditing}
                className="mt-2"
              />
            </div>

            <div>
              <Label htmlFor="age">Age</Label>
              <Input
                id="age"
                type="number"
                min="1"
                max="150"
                value={formData.age}
                onChange={(e) => handleProfileChange("age", e.target.value)}
                disabled={!isEditing}
                className="mt-2"
              />
            </div>

            {isEditing && (
              <Button
                onClick={handleSaveProfile}
                disabled={updateProfileMutation.isPending}
                className="w-full"
              >
                {updateProfileMutation.isPending ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Saving...
                  </>
                ) : (
                  "Save Changes"
                )}
              </Button>
            )}
          </div>
        </Card>

        {/* Preferences Section */}
        <Card className="p-6">
          <h2 className="text-xl font-bold mb-6">Reasoning Preferences</h2>

          <div className="space-y-4">
            <div className="flex items-center justify-between p-3 bg-muted rounded-lg">
              <div>
                <Label className="text-base font-medium">Tree-of-Thoughts</Label>
                <p className="text-sm text-muted-foreground mt-1">
                  Explore multiple solution approaches
                </p>
              </div>
              <Switch
                checked={preferences.enableTreeOfThoughts}
                onCheckedChange={(checked) =>
                  setPreferences(prev => ({
                    ...prev,
                    enableTreeOfThoughts: checked,
                  }))
                }
              />
            </div>

            <div className="flex items-center justify-between p-3 bg-muted rounded-lg">
              <div>
                <Label className="text-base font-medium">Self-Reflection</Label>
                <p className="text-sm text-muted-foreground mt-1">
                  Critique and verify solutions
                </p>
              </div>
              <Switch
                checked={preferences.enableSelfReflection}
                onCheckedChange={(checked) =>
                  setPreferences(prev => ({
                    ...prev,
                    enableSelfReflection: checked,
                  }))
                }
              />
            </div>

            <div className="flex items-center justify-between p-3 bg-muted rounded-lg">
              <div>
                <Label className="text-base font-medium">Self-Consistency</Label>
                <p className="text-sm text-muted-foreground mt-1">
                  Generate multiple solutions for verification
                </p>
              </div>
              <Switch
                checked={preferences.enableSelfConsistency}
                onCheckedChange={(checked) =>
                  setPreferences(prev => ({
                    ...prev,
                    enableSelfConsistency: checked,
                  }))
                }
              />
            </div>

            <div className="flex items-center justify-between p-3 bg-muted rounded-lg">
              <div>
                <Label className="text-base font-medium">Web Search</Label>
                <p className="text-sm text-muted-foreground mt-1">
                  Allow searching for real-time information
                </p>
              </div>
              <Switch
                checked={preferences.enableWebSearch}
                onCheckedChange={(checked) =>
                  setPreferences(prev => ({
                    ...prev,
                    enableWebSearch: checked,
                  }))
                }
              />
            </div>

            <Button
              onClick={handleSavePreferences}
              disabled={updatePreferencesMutation.isPending}
              className="w-full mt-4"
            >
              {updatePreferencesMutation.isPending ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Saving...
                </>
              ) : (
                "Save Preferences"
              )}
            </Button>
          </div>
        </Card>

        {/* Account Section */}
        <Card className="p-6 border-red-500/20">
          <h2 className="text-xl font-bold mb-6 text-red-500">Account</h2>

          <div className="space-y-4">
            <Button
              variant="destructive"
              onClick={handleLogout}
              className="w-full"
            >
              Logout
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
}
