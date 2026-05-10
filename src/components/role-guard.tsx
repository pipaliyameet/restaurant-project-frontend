import { useEffect, type ReactNode } from "react";
import { useNavigate } from "@tanstack/react-router";
import { isAppRole, useAuth, ROLE_HOMES, type AppRole } from "@/lib/auth-context";
import { AlertTriangle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

export function RoleGuard({ allow, children }: { allow: AppRole; children: ReactNode }) {
  const { user, role, loading } = useAuth();
  const navigate = useNavigate();
  const validRole = isAppRole(role) ? role : null;

  useEffect(() => {
    if (loading) return;
    if (!user) {
      navigate({ to: "/login" });
      return;
    }
    if (!validRole) {
      navigate({ to: "/login" });
      return;
    }
    if (validRole !== allow) return;
  }, [user, validRole, loading, allow, navigate]);

  if (loading || !user || !validRole) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  if (validRole !== allow) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-6">
        <div className="max-w-md rounded-lg border bg-card p-6 text-center shadow-elevated">
          <AlertTriangle className="mx-auto mb-3 h-8 w-8 text-warning" />
          <h1 className="font-display text-xl font-semibold">Access denied</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Your account does not have permission to open this dashboard.
          </p>
          <Button className="mt-5" onClick={() => navigate({ to: ROLE_HOMES[validRole] })}>
            Go to my dashboard
          </Button>
        </div>
      </div>
    );
  }
  return <>{children}</>;
}
