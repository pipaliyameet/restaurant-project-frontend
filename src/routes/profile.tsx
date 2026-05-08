import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { isAppRole, useAuth, ROLE_LABELS } from "@/lib/auth-context";
import { Mail, Phone, MapPin, Edit2, Save, X, Loader2, LogOut } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/profile")({
  head: () => ({ meta: [{ title: "My Profile — Servia" }] }),
  component: () => <ProfilePage />,
});

function ProfilePage() {
  const { user, role, loading, updateProfile, signOut } = useAuth();
  const navigate = useNavigate();
  const [isEditing, setIsEditing] = useState(false);
  const [fullName, setFullName] = useState(user?.name || "");
  const [phone, setPhone] = useState(user?.phone || "");
  const [location, setLocation] = useState(user?.location || "");

  const initials = (fullName || user?.email || "U")
    .split(" ")
    .map((s: string) => s[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const handleSave = async () => {
    if (!user) return;
    try {
      await updateProfile({ name: fullName, phone, location });
      toast.success("Profile updated successfully");
      setIsEditing(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to update profile");
    }
  };

  const handleLogout = async () => {
    await signOut();
    toast.success("Logged out successfully");
    navigate({ to: "/login" });
  };

  // Check if user is authenticated
  useEffect(() => {
    if (!loading && !user) {
      navigate({ to: "/login" });
    }
  }, [user, loading, navigate]);

  useEffect(() => {
    setFullName(user?.name || "");
    setPhone(user?.phone || "");
    setLocation(user?.location || "");
  }, [user]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  if (!user) {
    return null;
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6 py-4">
      {/* Header Card */}
      <Card>
        <CardHeader className="flex flex-row items-start justify-between space-y-0">
          <div className="space-y-1">
            <CardTitle className="text-2xl font-display">My Profile</CardTitle>
            <p className="text-sm text-muted-foreground">
              Manage your account information and preferences
            </p>
          </div>
          <Button
            variant={isEditing ? "outline" : "default"}
            size="sm"
            onClick={() => {
              if (isEditing) {
                handleSave();
              } else {
                setIsEditing(true);
              }
            }}
          >
            {isEditing ? (
              <>
                <Save className="mr-2 h-4 w-4" /> Save
              </>
            ) : (
              <>
                <Edit2 className="mr-2 h-4 w-4" /> Edit Profile
              </>
            )}
          </Button>
        </CardHeader>
      </Card>

      {/* Profile Info Card */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base font-display">Personal Information</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Avatar and Basic Info */}
          <div className="flex flex-col gap-6 md:flex-row md:items-start md:gap-8">
            <div className="flex flex-col items-center gap-4">
              <Avatar className="h-24 w-24">
                <AvatarFallback className="bg-gradient-brand text-primary-foreground text-lg font-semibold">
                  {initials}
                </AvatarFallback>
              </Avatar>
              {!isEditing && (
                <Button variant="outline" size="sm">
                  Change Photo
                </Button>
              )}
            </div>

            {/* Form Fields */}
            <div className="flex-1 space-y-4">
              {/* Full Name */}
              <div className="space-y-2">
                <label className="text-sm font-medium text-foreground">Full Name</label>
                <input
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  disabled={!isEditing}
                  className="w-full rounded-md border px-3 py-2 text-sm outline-none transition disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground focus:ring-2 focus:ring-primary"
                  placeholder="Enter your full name"
                />
              </div>

              {/* Email (Read-only) */}
              <div className="space-y-2">
                <label className="text-sm font-medium text-foreground">Email</label>
                <input
                  value={user?.email || ""}
                  disabled
                  className="w-full rounded-md border bg-muted px-3 py-2 text-sm text-muted-foreground cursor-not-allowed outline-none"
                />
                <p className="text-xs text-muted-foreground">Email cannot be changed</p>
              </div>

              {/* Phone */}
              <div className="space-y-2">
                <label className="text-sm font-medium text-foreground">Phone</label>
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  disabled={!isEditing}
                  className="w-full rounded-md border px-3 py-2 text-sm outline-none transition disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground focus:ring-2 focus:ring-primary"
                  placeholder="+91 98XXXXXXXX"
                />
              </div>

              {/* Location */}
              <div className="space-y-2">
                <label className="text-sm font-medium text-foreground">Location</label>
                <input
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  disabled={!isEditing}
                  className="w-full rounded-md border px-3 py-2 text-sm outline-none transition disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground focus:ring-2 focus:ring-primary"
                  placeholder="City, State"
                />
              </div>
            </div>
          </div>

          {/* Cancel Button (visible while editing) */}
          {isEditing && (
            <div className="flex gap-2 pt-4 border-t">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setFullName(user?.name || "");
                  setPhone(user?.phone || "");
                  setLocation(user?.location || "");
                  setIsEditing(false);
                }}
              >
                <X className="mr-2 h-4 w-4" /> Cancel
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Role & Account Card */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base font-display">Account & Role</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <p className="text-sm font-medium text-muted-foreground">Current Role</p>
              <Badge variant="default" className="inline-block">
                {isAppRole(role) ? ROLE_LABELS[role] : "Loading..."}
              </Badge>
            </div>
            <div className="space-y-2">
              <p className="text-sm font-medium text-muted-foreground">Account Status</p>
              <Badge variant="outline">Active</Badge>
            </div>
          </div>

          <div className="space-y-2 border-t pt-4">
            <p className="text-sm font-medium text-muted-foreground">Account ID</p>
            <p className="font-mono text-xs text-muted-foreground break-all">{user?.id || "—"}</p>
          </div>

          <div className="space-y-2 border-t pt-4">
            <p className="text-sm font-medium text-muted-foreground">Member Since</p>
            <p className="text-sm">
              {user?.createdAt
                ? new Date(user.createdAt).toLocaleDateString("en-IN", {
                    year: "numeric",
                    month: "long",
                    day: "numeric",
                  })
                : "—"}
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Contact Methods Card */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base font-display">Contact Methods</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {user?.email && (
            <div className="flex items-center gap-3 rounded-lg border p-3">
              <Mail className="h-4 w-4 text-muted-foreground" />
              <div className="flex-1">
                <p className="text-xs font-medium text-muted-foreground">Email</p>
                <p className="text-sm">{user.email}</p>
              </div>
              <Badge variant="secondary">Primary</Badge>
            </div>
          )}

          {phone && (
            <div className="flex items-center gap-3 rounded-lg border p-3">
              <Phone className="h-4 w-4 text-muted-foreground" />
              <div className="flex-1">
                <p className="text-xs font-medium text-muted-foreground">Phone</p>
                <p className="text-sm">{phone}</p>
              </div>
            </div>
          )}

          {location && (
            <div className="flex items-center gap-3 rounded-lg border p-3">
              <MapPin className="h-4 w-4 text-muted-foreground" />
              <div className="flex-1">
                <p className="text-xs font-medium text-muted-foreground">Location</p>
                <p className="text-sm">{location}</p>
              </div>
            </div>
          )}

          {!phone && !location && (
            <p className="text-sm text-muted-foreground italic">
              Add phone and location details above to display contact methods
            </p>
          )}
        </CardContent>
      </Card>

      {/* Security Card */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base font-display">Security</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <Button variant="outline" className="w-full justify-start">
            Change Password
          </Button>
          <Button variant="outline" className="w-full justify-start">
            Two-Factor Authentication
          </Button>
          <Button variant="outline" className="w-full justify-start">
            Active Sessions
          </Button>
        </CardContent>
      </Card>

      <footer className="border-t pt-4">
        <Button variant="destructive" className="w-full justify-center" onClick={handleLogout}>
          <LogOut className="mr-2 h-4 w-4" />
          Logout
        </Button>
      </footer>
    </div>
  );
}
