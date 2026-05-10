import { createFileRoute, useRouterState } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { RoleGuard } from "@/components/role-guard";
import { DashboardLayout, type NavItem } from "@/components/dashboard-layout";
import { PageHeader } from "@/components/kpi-card";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Clock, ChefHat, Check, Flame, ListOrdered, History, Loader2 } from "lucide-react";
import { getOrders, updateOrderStatus } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { shortId, cn } from "@/lib/utils";
import { toast } from "sonner";

export type OrderStatus = "pending" | "preparing" | "ready" | "served" | "completed";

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
type ActiveKitchenStatus = Extract<OrderStatus, "pending" | "preparing" | "ready">;
type TicketFilter = "all" | ActiveKitchenStatus;
type RestaurantRef = string | { id?: string; _id?: string };
type BackendOrderItem = {
  id?: string;
  _id?: string;
  name?: string;
  menuItemId?: string | { name?: string };
  quantity?: number;
  qty?: number;
  specialInstructions?: string;
  note?: string;
  price?: number;
  status?: string;
  kitchenBatch?: string;
  createdAt?: string;
  fulfillmentOwner?: "KITCHEN" | "WAITER";
};
type BackendOrder = {
  _id?: string;
  id?: string;
  tableNumber?: number;
  table?: number;
  status?: string;
  createdAt?: string;
  items?: BackendOrderItem[];
};
type ChefOrderItem = {
  id: string;
  name: string;
  qty: number;
  note: string;
  price: number;
};
type ChefOrder = {
  id: string;
  orderId: string;
  kitchenBatch: string;
  table: number;
  status: OrderStatus;
  placedAt: string;
  items: ChefOrderItem[];
};
type StatusMeta = { label: string; classes: string; next?: OrderStatus };
const activeKitchenStatuses: ActiveKitchenStatus[] = ["pending", "preparing", "ready"];
const chefVisibleStatuses: OrderStatus[] = [...activeKitchenStatuses, "served", "completed"];

function getSection(search: Record<string, string>): Section {
  const value = search.section as Section | undefined;
  return value ?? "live-tickets";
}

const fallbackStatusMeta: StatusMeta = { label: "Unknown", classes: "border-border bg-card" };

const statusMeta: Record<OrderStatus, StatusMeta> = {
  pending: { label: "Pending", classes: "border-warning/50 bg-warning/10", next: "preparing" },
  preparing: { label: "Preparing", classes: "border-info/50 bg-info/10", next: "ready" },
  ready: { label: "Ready", classes: "border-success/50 bg-success/10" },
  served: { label: "Served", classes: "border-border bg-card" },
  completed: { label: "Completed", classes: "border-border bg-card" },
};
const ticketFilters: Array<{ value: TicketFilter; label: string }> = [
  { value: "all", label: "All" },
  ...activeKitchenStatuses.map((status) => ({ value: status, label: statusMeta[status].label })),
];
const statusSortOrder: Record<OrderStatus, number> = {
  pending: 0,
  preparing: 1,
  ready: 2,
  served: 3,
  completed: 4,
};

function normalizeOrderStatus(value: unknown): OrderStatus {
  const status = typeof value === "string" ? value.toLowerCase() : "";
  return status in statusMeta ? (status as OrderStatus) : "pending";
}

function getStatusMeta(status: unknown) {
  return typeof status === "string" && status in statusMeta
    ? statusMeta[status as OrderStatus]
    : fallbackStatusMeta;
}

function getRestaurantId(restaurantId: RestaurantRef | undefined) {
  if (typeof restaurantId === "string") return restaurantId;
  return restaurantId?.id || restaurantId?._id || "";
}

function getMenuItemName(item: BackendOrderItem) {
  if (item.name) return item.name;
  if (typeof item.menuItemId === "object" && item.menuItemId?.name) return item.menuItemId.name;
  return "";
}

function normalizeItemStatus(item: BackendOrderItem, orderStatus: unknown): OrderStatus {
  const status = typeof item.status === "string" ? item.status.toLowerCase() : "";

  if (status === "delivered") return "served";
  if (status in statusMeta) return status as OrderStatus;

  return normalizeOrderStatus(orderStatus);
}

function buildChefTickets(orders: BackendOrder[] | undefined) {
  return ((orders || []) as BackendOrder[]).flatMap((o) => {
    const orderId = String(o._id || o.id || "unknown");

    return (o.items || [])
      .filter((item) => item.fulfillmentOwner !== "WAITER")
      .flatMap((item) => {
        const itemId = String(item._id || item.id || "");
        const name = getMenuItemName(item);

        if (!itemId || !name) return [];

        const status = normalizeItemStatus(item, o.status);
        if (!chefVisibleStatuses.includes(status)) return [];

        const kitchenBatch = String(item.kitchenBatch || itemId);

        return [
          {
            id: `${orderId}:${itemId}`,
            orderId,
            kitchenBatch,
            table: o.tableNumber || o.table || 0,
            status,
            placedAt: item.createdAt
              ? new Date(item.createdAt).toLocaleTimeString()
              : o.createdAt
                ? new Date(o.createdAt).toLocaleTimeString()
                : "unknown",
            items: [
              {
                id: itemId,
                name,
                qty: item.quantity || item.qty || 1,
                note: item.specialInstructions || item.note || "",
                price: item.price || 0,
              },
            ],
          },
        ];
      });
  });
}

function ChefDashboard() {
  const { search } = useRouterState({ select: (r) => r.location });
  const { user } = useAuth();
  const section = getSection(search);
  const [orders, setOrders] = useState<ChefOrder[]>([]);
  const [ticketFilter, setTicketFilter] = useState<TicketFilter>("all");
  const [updatingTicketId, setUpdatingTicketId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // Load orders from backend
  useEffect(() => {
    let isMounted = true;

    const loadOrders = async (showLoader = false) => {
      if (!user?.restaurantId) {
        setLoading(false);
        return;
      }

      const restaurantId = getRestaurantId(user.restaurantId as RestaurantRef | undefined);

      if (!restaurantId) {
        setLoading(false);
        return;
      }

      if (showLoader) {
        setLoading(true);
      }

      try {
        const res = await getOrders(restaurantId, 1, 100);
        if (!isMounted) return;

        setOrders(buildChefTickets(res.data as BackendOrder[] | undefined));
      } catch (error) {
        console.error("Failed to load orders:", error);
        if (showLoader) {
          toast.error("Failed to load orders");
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    loadOrders(true);
    const intervalId = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        loadOrders(false);
      }
    }, 5000);

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        loadOrders(false);
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      isMounted = false;
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [user?.restaurantId]);

  const reloadOrders = async () => {
    const restaurantId = getRestaurantId(user?.restaurantId as RestaurantRef | undefined);
    if (!restaurantId) return;

    const res = await getOrders(restaurantId, 1, 100);
    setOrders(buildChefTickets(res.data as BackendOrder[] | undefined));
  };

  const advance = async (id: string) => {
    const ticket = orders.find((o) => o.id === id);
    if (!ticket || updatingTicketId) return;

    const nextStatus: Record<OrderStatus, OrderStatus | null> = {
      pending: "preparing",
      preparing: "ready",
      ready: null,
      served: null,
      completed: null,
    };

    const next = nextStatus[ticket.status];
    if (!next) return;

    try {
      setUpdatingTicketId(id);
      await updateOrderStatus(
        ticket.orderId,
        next.toUpperCase(),
        ticket.kitchenBatch,
        ticket.items.map((item) => item.id),
      );
      await reloadOrders();
      toast.success(`#${shortId(ticket.orderId)} → ${statusMeta[next].label}`);
    } catch (error) {
      await reloadOrders();
      toast.error(error instanceof Error ? error.message : "Failed to update order status");
    } finally {
      setUpdatingTicketId(null);
    }
  };

  const counts = {
    pending: orders.filter((o) => o.status === "pending").length,
    preparing: orders.filter((o) => o.status === "preparing").length,
    ready: orders.filter((o) => o.status === "ready").length,
  };
  const activeTickets = useMemo(
    () =>
      orders.filter((order) => activeKitchenStatuses.includes(order.status as ActiveKitchenStatus)),
    [orders],
  );
  const visibleTickets = useMemo(() => {
    const filtered =
      ticketFilter === "all"
        ? activeTickets
        : activeTickets.filter((order) => order.status === ticketFilter);

    return [...filtered].sort((a, b) => {
      const statusDelta = statusSortOrder[a.status] - statusSortOrder[b.status];
      if (statusDelta !== 0) return statusDelta;

      return a.table - b.table || a.orderId.localeCompare(b.orderId);
    });
  }, [activeTickets, ticketFilter]);
  const sectionTitles = {
    "live-tickets": "Live Kitchen Tickets",
    queue: "Order Queue",
    history: "Order History",
  };

  const sectionSubtitles = {
    "live-tickets": "Move items from pending to preparing to ready.",
    queue: "Manage and prioritize orders in the queue.",
    history: "View completed orders and kitchen history.",
  };

  if (loading) {
    return (
      <DashboardLayout role="chef" navItems={navItems} brandLabel="Kitchen Pass">
        <div className="flex min-h-[50vh] items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout role="chef" navItems={navItems} brandLabel="Kitchen Pass">
      <PageHeader title={sectionTitles[section]} subtitle={sectionSubtitles[section]} />

      {section === "live-tickets" && (
        <>
          <div className="mb-4 grid gap-3 sm:grid-cols-3">
            <StatPill label="Pending" value={counts.pending} tone="warning" />
            <StatPill label="Preparing" value={counts.preparing} tone="info" />
            <StatPill label="Ready" value={counts.ready} tone="success" />
          </div>

          <div className="mb-5 inline-flex rounded-lg bg-muted p-1">
            {ticketFilters.map((filter) => (
              <Button
                key={filter.value}
                type="button"
                size="sm"
                variant={ticketFilter === filter.value ? "outline" : "ghost"}
                className={cn(
                  "h-8 rounded-md px-4 shadow-none",
                  ticketFilter === filter.value && "bg-background",
                )}
                onClick={() => setTicketFilter(filter.value)}
              >
                {filter.label}
              </Button>
            ))}
          </div>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {visibleTickets.length === 0 && (
              <p className="rounded-lg border border-dashed bg-muted/40 p-6 text-center text-sm text-muted-foreground sm:col-span-2 xl:col-span-3 2xl:col-span-4">
                No kitchen tickets for this status.
              </p>
            )}

            {visibleTickets.map((order) => (
              <KitchenTicketCard
                key={order.id}
                order={order}
                updating={updatingTicketId === order.id}
                onAdvance={advance}
              />
            ))}
          </div>
        </>
      )}

      {section === "queue" && (
        <div className="space-y-4">
          <Card>
            <CardContent className="p-6">
              <div className="space-y-3">
                {orders
                  .filter((o) => o.status !== "served" && o.status !== "completed")
                  .map((order) => {
                    const meta = getStatusMeta(order.status);
                    return (
                      <div
                        key={order.id}
                        className={cn(
                          "flex items-center justify-between rounded-lg border-2 p-4",
                          meta.classes,
                        )}
                      >
                        <div>
                          <p className="font-semibold">Order #{shortId(order.orderId)}</p>
                          <p className="text-sm text-muted-foreground">
                            Table {order.table} · {order.items.length} items · {order.placedAt}
                          </p>
                        </div>
                        {order.status === "ready" ? (
                          <Badge variant="outline" className="border-success/40 bg-success/10">
                            Ready for waiter
                          </Badge>
                        ) : (
                          <Button
                            size="sm"
                            onClick={() => advance(order.id)}
                            disabled={updatingTicketId === order.id}
                          >
                            {updatingTicketId === order.id && (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            )}
                            {order.status === "pending" && "Start"}
                            {order.status === "preparing" && "Mark ready"}
                          </Button>
                        )}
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
                {orders
                  .filter((o) => o.status === "served" || o.status === "completed")
                  .map((order) => (
                    <div
                      key={order.id}
                      className="flex items-center justify-between rounded-lg border p-4"
                    >
                      <div>
                        <p className="font-semibold">Order #{shortId(order.orderId)}</p>
                        <p className="text-sm text-muted-foreground">
                          Table {order.table} · {order.items.length} items
                        </p>
                      </div>
                      <Badge variant="secondary">{getStatusMeta(order.status).label}</Badge>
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

function KitchenTicketCard({
  order,
  updating,
  onAdvance,
}: {
  order: ChefOrder;
  updating: boolean;
  onAdvance: (id: string) => void;
}) {
  const meta = getStatusMeta(order.status);

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.12 }}
    >
      <Card className={cn("border-2", meta.classes)}>
        <CardContent className="p-4">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-muted font-display text-sm font-bold">
                T{order.table}
              </div>
              <div>
                <p className="text-xs font-mono text-muted-foreground">#{shortId(order.orderId)}</p>
                <p className="flex items-center gap-1 text-[11px] text-muted-foreground">
                  <Clock className="h-3 w-3" /> {order.placedAt}
                </p>
              </div>
            </div>
            <Badge variant="outline">{meta.label}</Badge>
          </div>

          <ul className="mb-4 space-y-1.5">
            {order.items.map((item) => (
              <li key={item.id} className="flex items-start justify-between gap-3 text-sm">
                <div className="min-w-0">
                  <p className="font-medium leading-tight">{item.name}</p>
                  {item.note && (
                    <p className="mt-1 text-xs text-muted-foreground">Note: {item.note}</p>
                  )}
                </div>
                <span className="shrink-0 rounded-md bg-muted px-2 py-0.5 text-xs font-bold">
                  x{item.qty}
                </span>
              </li>
            ))}
          </ul>

          {order.status === "pending" && (
            <Button
              className="w-full"
              size="sm"
              onClick={() => onAdvance(order.id)}
              disabled={updating}
            >
              {updating ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <ChefHat className="mr-2 h-4 w-4" />
              )}
              {updating ? "Starting..." : "Start preparing"}
            </Button>
          )}
          {order.status === "preparing" && (
            <Button
              className="w-full"
              size="sm"
              onClick={() => onAdvance(order.id)}
              disabled={updating}
            >
              {updating ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Check className="mr-2 h-4 w-4" />
              )}
              {updating ? "Marking..." : "Mark ready"}
            </Button>
          )}
          {order.status === "ready" && (
            <div className="rounded-md border border-success/40 bg-success/10 px-3 py-2 text-center text-sm font-medium">
              Ready for waiter
            </div>
          )}
        </CardContent>
      </Card>
    </motion.div>
  );
}

function StatPill({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone: "warning" | "info" | "success";
}) {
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
