import { createFileRoute, useRouterState } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { RoleGuard } from "@/components/role-guard";
import { DashboardLayout, type NavItem } from "@/components/dashboard-layout";
import { PageHeader } from "@/components/kpi-card";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Clock, ChefHat, Check, Flame, ListOrdered, History } from "lucide-react";
import { kitchenOrders as initial, type OrderStatus, orderHistory } from "@/lib/dummy-data";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

export const Route = createFileRoute("/chef")({
  head: () => ({ meta: [{ title: "Chef — Servia" }] }),
  component: () => (
    <RoleGuard allow="chef">
      <ChefDashboard />
    </RoleGuard>
  ),
});

const navItems: NavItem[] = [
  { title: "Live Tickets", url: "/chef?section=live-tickets", icon: Flame },
  { title: "Queue", url: "/chef?section=queue", icon: ListOrdered },
  { title: "History", url: "/chef?section=history", icon: History },
];

type Section = "live-tickets" | "queue" | "history";

function getSection(search: Record<string, any>): Section {
  const value = search.section as Section | undefined;
  return value ?? "live-tickets";
}

const statusMeta: Record<OrderStatus, { label: string; classes: string; next?: OrderStatus }> = {
  pending:   { label: "Pending",   classes: "border-warning/50 bg-warning/10",  next: "preparing" },
  preparing: { label: "Preparing", classes: "border-info/50 bg-info/10",        next: "ready" },
  ready:     { label: "Ready",     classes: "border-success/50 bg-success/10",  next: "served" },
  served:    { label: "Served",    classes: "border-border bg-card" },
  billed:    { label: "Billed",    classes: "border-border bg-card" },
};

function ChefDashboard() {
  const { search } = useRouterState({ select: (r) => r.location });
  const section = getSection(search);
  const [orders, setOrders] = useState(initial);
  const [filter, setFilter] = useState<"all" | OrderStatus>("all");

  const visible = useMemo(
    () => filter === "all" ? orders : orders.filter((o) => o.status === filter),
    [orders, filter]
  );

  const advance = (id: string) => {
    setOrders((os) => os.map((o) => {
      if (o.id !== id) return o;
      const next = statusMeta[o.status].next;
      if (!next) return o;
      toast.success(`#${o.id} → ${statusMeta[next].label}`);
      return { ...o, status: next };
    }));
  };

  const counts = {
    pending: orders.filter((o) => o.status === "pending").length,
    preparing: orders.filter((o) => o.status === "preparing").length,
    ready: orders.filter((o) => o.status === "ready").length,
  };

  const sectionTitles = {
    "live-tickets": "Live Kitchen Tickets",
    "queue": "Order Queue",
    "history": "Order History",
  };

  const sectionSubtitles = {
    "live-tickets": "Tap a ticket to advance it to the next stage.",
    "queue": "Manage and prioritize orders in the queue.",
    "history": "View completed orders and kitchen history.",
  };

  return (
    <DashboardLayout role="chef" navItems={navItems} brandLabel="Kitchen Pass">
      <PageHeader
        title={sectionTitles[section]}
        subtitle={sectionSubtitles[section]}
      />

      {section === "live-tickets" && (
        <>
          <div className="mb-4 grid gap-3 sm:grid-cols-3">
            <StatPill label="Pending" value={counts.pending} tone="warning" />
            <StatPill label="Preparing" value={counts.preparing} tone="info" />
            <StatPill label="Ready" value={counts.ready} tone="success" />
          </div>

          <Tabs value={filter} onValueChange={(v) => setFilter(v as typeof filter)} className="mb-4">
            <TabsList>
              <TabsTrigger value="all">All</TabsTrigger>
              <TabsTrigger value="pending">Pending</TabsTrigger>
              <TabsTrigger value="preparing">Preparing</TabsTrigger>
              <TabsTrigger value="ready">Ready</TabsTrigger>
            </TabsList>
          </Tabs>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            <AnimatePresence>
              {visible.map((o) => {
                const meta = statusMeta[o.status];
                return (
                  <motion.div
                    key={o.id}
                    layout
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    transition={{ duration: 0.2 }}
                  >
                    <Card className={cn("border-2 transition-all", meta.classes)}>
                      <CardContent className="p-4">
                        <div className="mb-3 flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-background font-display text-sm font-bold">
                              T{o.table}
                            </div>
                            <div>
                              <p className="text-xs font-mono text-muted-foreground">#{o.id}</p>
                              <p className="flex items-center gap-1 text-[11px] text-muted-foreground">
                                <Clock className="h-3 w-3" /> {o.placedAt}
                              </p>
                            </div>
                          </div>
                          <Badge variant="outline" className="bg-background">{meta.label}</Badge>
                        </div>

                        <ul className="mb-4 space-y-1.5">
                          {o.items.map((it, idx) => (
                            <li key={idx} className="flex items-start justify-between text-sm">
                              <span className="font-medium">{it.name}</span>
                              <span className="ml-2 shrink-0 rounded-md bg-background px-2 py-0.5 text-xs font-bold">×{it.qty}</span>
                            </li>
                          ))}
                          {o.items.some((i) => i.note) && (
                            <li className="mt-2 rounded-md bg-background/60 p-2 text-xs italic text-muted-foreground">
                              {o.items.filter((i) => i.note).map((i) => `• ${i.name}: ${i.note}`).join(" ")}
                            </li>
                          )}
                        </ul>

                        {meta.next && (
                          <Button className="w-full" size="sm" onClick={() => advance(o.id)}>
                            {o.status === "pending" && <><ChefHat className="mr-2 h-4 w-4" />Start preparing</>}
                            {o.status === "preparing" && <><Check className="mr-2 h-4 w-4" />Mark ready</>}
                            {o.status === "ready" && <><Check className="mr-2 h-4 w-4" />Mark served</>}
                          </Button>
                        )}
                      </CardContent>
                    </Card>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        </>
      )}

      {section === "queue" && (
        <div className="space-y-4">
          <Card>
            <CardContent className="p-6">
              <div className="space-y-3">
                {orders.filter((o) => o.status !== "served" && o.status !== "billed").map((order) => {
                  const meta = statusMeta[order.status];
                  return (
                    <div key={order.id} className={cn("flex items-center justify-between rounded-lg border-2 p-4", meta.classes)}>
                      <div>
                        <p className="font-semibold">Order #{order.id}</p>
                        <p className="text-sm text-muted-foreground">Table {order.table} · {order.items.length} items · {order.placedAt}</p>
                      </div>
                      <Button size="sm" onClick={() => advance(order.id)}>
                        {order.status === "pending" && "Start"}
                        {order.status === "preparing" && "Ready"}
                        {order.status === "ready" && "Served"}
                      </Button>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {section === "history" && (
        <div className="space-y-4">
          <Card>
            <CardContent className="p-6">
              <div className="space-y-3">
                {orders.filter((o) => o.status === "served" || o.status === "billed").map((order) => (
                  <div key={order.id} className="flex items-center justify-between rounded-lg border p-4">
                    <div>
                      <p className="font-semibold">Order #{order.id}</p>
                      <p className="text-sm text-muted-foreground">Table {order.table} · {order.items.length} items</p>
                    </div>
                    <Badge variant="secondary">{statusMeta[order.status].label}</Badge>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </DashboardLayout>
  );
}

function StatPill({ label, value, tone }: { label: string; value: number; tone: "warning" | "info" | "success" }) {
  const toneCls = {
    warning: "bg-warning/10 text-foreground border-warning/30",
    info: "bg-info/10 text-foreground border-info/30",
    success: "bg-success/10 text-foreground border-success/30",
  }[tone];
  return (
    <div className={cn("flex items-center justify-between rounded-xl border-2 p-4", toneCls)}>
      <span className="text-sm font-medium">{label}</span>
      <span className="font-display text-2xl font-bold">{value}</span>
    </div>
  );
}
