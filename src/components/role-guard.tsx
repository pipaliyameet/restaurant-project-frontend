import { useEffect, type ReactNode } from "react";
import { useNavigate } from "@tanstack/react-router";
import { isAppRole, useAuth, ROLE_HOMES, type AppRole } from "@/lib/auth-context";
import { Loader2 } from "lucide-react";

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
    if (validRole !== allow) {
      navigate({ to: ROLE_HOMES[validRole] });
    }
  }, [user, validRole, loading, allow, navigate]);

  if (loading || !user || !validRole || validRole !== allow) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }
  return <>{children}</>;
}
