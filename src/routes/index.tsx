import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { ChefHat, Utensils, Users, Wallet, ArrowRight, ShieldCheck } from "lucide-react";
import { isAppRole, useAuth, ROLE_HOMES } from "@/lib/auth-context";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Servia — Restaurant Management System" },
      {
        name: "description",
        content:
          "Run your restaurant end-to-end: orders, kitchen, billing, staff, and multi-restaurant control — in one beautiful workspace.",
      },
    ],
  }),
  component: Landing,
});

function Landing() {
  const { user, role, loading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading && user && isAppRole(role)) {
      navigate({ to: ROLE_HOMES[role] });
    }
  }, [user, role, loading, navigate]);

  const features = [
    {
      icon: Utensils,
      title: "Lightning order taking",
      text: "Touch-friendly waiter UI optimized for live service.",
    },
    {
      icon: ChefHat,
      title: "Kitchen workflow",
      text: "Color-coded tickets that keep the line moving.",
    },
    {
      icon: Wallet,
      title: "Accurate billing",
      text: "Tax, splits, and printable invoices in two clicks.",
    },
    {
      icon: Users,
      title: "Staff & multi-restaurant",
      text: "Manage roles, restaurants, and analytics centrally.",
    },
  ];

  return (
    <div className="min-h-screen bg-background">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <div className="flex items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-brand text-primary-foreground shadow-glow">
            <ChefHat className="h-5 w-5" />
          </div>
          <span className="font-display text-xl font-bold">Servia</span>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="ghost" asChild>
            <Link to="/login">Sign in</Link>
          </Button>
          <Button asChild>
            <Link to="/signup">Get started</Link>
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 pb-24 pt-12 md:pt-20">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="text-center"
        >
          <span className="inline-flex items-center gap-2 rounded-full border bg-card px-3 py-1 text-xs font-medium text-muted-foreground shadow-soft">
            <ShieldCheck className="h-3 w-3 text-success" /> Role-based · 5 dedicated workspaces
          </span>
          <h1 className="mt-6 font-display text-4xl font-bold tracking-tight md:text-6xl">
            Run your restaurant
            <br />
            <span className="bg-gradient-brand bg-clip-text text-transparent">
              like a pro line cook
            </span>
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-base text-muted-foreground md:text-lg">
            One platform. Five purpose-built dashboards. From the kitchen pass to the cashier
            counter — Servia keeps every role in flow.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Button size="lg" asChild>
              <Link to="/signup">
                Start free <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
            <Button size="lg" variant="outline" asChild>
              <Link to="/login">Sign in</Link>
            </Button>
          </div>
        </motion.div>

        <div className="mt-20 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {features.map((f, i) => (
            <motion.div
              key={f.title}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: 0.1 + i * 0.05 }}
              className="rounded-2xl border bg-card p-5 shadow-soft transition hover:shadow-elevated"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent text-accent-foreground">
                <f.icon className="h-5 w-5" />
              </div>
              <h3 className="mt-4 font-display text-base font-semibold">{f.title}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{f.text}</p>
            </motion.div>
          ))}
        </div>
      </main>
    </div>
  );
}
