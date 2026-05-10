import { createFileRoute, useRouterState } from "@tanstack/react-router";
import { useMemo, useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { RoleGuard } from "@/components/role-guard";
import { DashboardLayout, type NavItem } from "@/components/dashboard-layout";
import { PageHeader } from "@/components/kpi-card";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Minus,
  Plus,
  Send,
  Trash2,
  LayoutDashboard,
  Utensils,
  ClipboardList,
  History,
  Loader2,
} from "lucide-react";
import { toast } from "sonner";
import { formatINR, shortId } from "@/lib/utils";
import { cn } from "@/lib/utils";
import {
  getMenuItems,
  getOrders,
  createOrder,
  addItemToOrder,
  updateOrderStatus,
  getRestaurantById,
} from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

export const Route = createFileRoute("/waiter")({
  head: () => ({ meta: [{ title: "Waiter — Servia" }] }),
  component: () => (
    <RoleGuard allow="waiter">
      <WaiterDashboard />
    </RoleGuard>
  ),
});

const navItems: NavItem[] = [
  { title: "Order Pad", url: "/waiter?section=order-pad", icon: LayoutDashboard },
  { title: "Tables", url: "/waiter?section=tables", icon: Utensils },
  { title: "My Orders", url: "/waiter?section=my-orders", icon: ClipboardList },
  { title: "History", url: "/waiter?section=history", icon: History },
];

type CartItem = { id: string; name: string; price: number; qty: number };
type Section = "order-pad" | "tables" | "my-orders" | "history";
type WaiterOrderItem = {
  id?: string;
  name: string;
  qty: number;
  note?: string;
  price: number;
  status?: string;
  kitchenBatch?: string;
  fulfillmentOwner?: "KITCHEN" | "WAITER";
};
type BackendWaiterOrderItem = Partial<WaiterOrderItem> & {
  _id?: string;
  menuItemId?: string | { name?: string };
  quantity?: number;
  specialInstructions?: string;
};
type BackendWaiterOrder = {
  _id?: string;
  id?: string;
  tableNumber?: number;
  table?: number;
  status?: string;
  paymentStatus?: string;
  createdAt?: string;
  items?: BackendWaiterOrderItem[];
};
type WaiterOrder = {
  id: string;
  table: number;
  status: string;
  rawStatus: string;
  paymentStatus: string;
  placedAt: string;
  items: WaiterOrderItem[];
};
type BackendMenuItem = {
  _id?: string;
  id?: string;
  name: string;
  price: number;
  image?: string;
  isAvailable?: boolean;
  category?: string;
  fulfillmentOwner?: "KITCHEN" | "WAITER";
};
type WaiterMenuItem = BackendMenuItem & {
  id: string;
  image: string;
  available: boolean;
  fulfillmentOwner: "KITCHEN" | "WAITER";
};
type ReadyKitchenTicket = {
  id: string;
  orderId: string;
  kitchenBatch: string;
  table: number;
  placedAt: string;
  items: WaiterOrderItem[];
};

const menuCategories = [
  { label: "All", value: "All" },
  { label: "Dosas", value: "MAIN_COURSE" },
  { label: "Idli & Vada", value: "APPETIZER" },
  { label: "Chutney & Sides", value: "SIDES" },
  { label: "Sweets", value: "DESSERT" },
  { label: "Beverages", value: "BEVERAGE" },
];
const buildTables = (count: number) =>
  Array.from({ length: Math.max(1, count) }, (_, i) => ({
    id: `t${i + 1}`,
    number: i + 1,
    seats: [2, 4, 4, 6][i % 4],
  }));

function getSection(search: Record<string, string>): Section {
  const value = search.section as Section | undefined;
  return value ?? "order-pad";
}

function normalizeStatus(status: unknown) {
  return typeof status === "string" ? status.toLowerCase() : "";
}

function isClosedStatus(status: unknown) {
  return ["completed", "billed", "cancelled"].includes(normalizeStatus(status));
}

function isPaidOrder(paymentStatus: unknown) {
  return normalizeStatus(paymentStatus) === "completed";
}

function isOpenOrder(status: unknown, paymentStatus?: unknown) {
  if (isPaidOrder(paymentStatus)) return false;
  const normalized = typeof status === "string" ? status.toLowerCase() : "";
  return !isClosedStatus(normalized);
}

function canEditOrder(status: unknown, paymentStatus?: unknown) {
  if (!isOpenOrder(status, paymentStatus)) return false;
  const normalized = normalizeStatus(status);
  return normalized === "pending";
}

function canAddCustomerRequest(status: unknown, paymentStatus?: unknown) {
  return isOpenOrder(status, paymentStatus);
}

function getOrderItemName(item: BackendWaiterOrderItem | WaiterOrderItem) {
  if (item.name) return item.name;
  if (typeof item.menuItemId === "object" && item.menuItemId?.name) return item.menuItemId.name;
  return "";
}

function getKitchenItemStatus(item: { status?: string }, orderStatus: unknown) {
  const itemStatus = typeof item.status === "string" ? item.status.toLowerCase() : "";
  if (itemStatus === "delivered") return "served";
  if (itemStatus) return itemStatus;
  return typeof orderStatus === "string" ? orderStatus.toLowerCase() : "";
}

function getDisplayOrderStatus(order: { status?: string; items?: WaiterOrderItem[] }) {
  const orderStatus = normalizeStatus(order.status);
  if (isClosedStatus(orderStatus)) {
    return orderStatus;
  }

  const kitchenStatuses = (order.items || [])
    .filter((item: WaiterOrderItem) => item.fulfillmentOwner !== "WAITER")
    .map((item: WaiterOrderItem) => getKitchenItemStatus(item, order.status));

  if (kitchenStatuses.length === 0) return order.status;
  if (kitchenStatuses.every((status: string) => status === "served")) return "served";
  if (kitchenStatuses.some((status: string) => status === "ready")) return "ready";
  if (kitchenStatuses.some((status: string) => status === "preparing")) return "preparing";
  if (kitchenStatuses.some((status: string) => status === "pending")) return "pending";
  return order.status;
}

function getKitchenStatusMeta(status: unknown) {
  const normalized = typeof status === "string" ? status.toLowerCase() : "";
  const meta = {
    pending: { label: "Pending", className: "border-warning/40 bg-warning/10 text-foreground" },
    preparing: { label: "Preparing", className: "border-info/40 bg-info/10 text-foreground" },
    ready: { label: "Ready", className: "border-success/50 bg-success/10 text-foreground" },
    served: { label: "Served", className: "border-border bg-muted/50 text-muted-foreground" },
  }[normalized];

  return (
    meta || {
      label: normalized || "Unknown",
      className: "border-border bg-muted/50 text-muted-foreground",
    }
  );
}

function normalizeWaiterOrder(o: BackendWaiterOrder): WaiterOrder {
  const items = (o.items || [])
    .map((item: BackendWaiterOrderItem) => ({
      ...item,
      id: item.id || item._id,
      name: getOrderItemName(item),
      qty: item.quantity || item.qty || 1,
      note: item.specialInstructions || item.note || "",
      price: item.price || 0,
      status: getKitchenItemStatus(item, o.status),
      kitchenBatch: item.kitchenBatch || item._id || item.id,
      fulfillmentOwner: item.fulfillmentOwner || "KITCHEN",
    }))
    .filter((item): item is WaiterOrderItem => Boolean(item.name));

  const normalizedOrder = {
    id: o._id || o.id || "",
    table: o.tableNumber || o.table || 0,
    rawStatus: normalizeStatus(o.status || "pending"),
    paymentStatus: normalizeStatus(o.paymentStatus || "pending"),
    placedAt: o.createdAt ? new Date(o.createdAt).toLocaleTimeString() : "unknown",
    items,
  };

  return {
    ...normalizedOrder,
    status: isPaidOrder(normalizedOrder.paymentStatus)
      ? "completed"
      : getDisplayOrderStatus({ status: normalizedOrder.rawStatus, items }),
  };
}

function mergeBillItems(items: WaiterOrderItem[], addedItems: CartItem[], mergeExisting = true) {
  return addedItems.reduce<WaiterOrderItem[]>((current, addedItem) => {
    const existingIndex = current.findIndex(
      (item) => item.id === addedItem.id || item.name === addedItem.name,
    );

    if (!mergeExisting || existingIndex === -1) {
      return [...current, { ...addedItem, note: "", fulfillmentOwner: "KITCHEN" }];
    }

    return current.map((item, index) =>
      index === existingIndex ? { ...item, qty: (item.qty || 1) + addedItem.qty } : item,
    );
  }, items);
}

function WaiterDashboard() {
  const { search } = useRouterState({ select: (r) => r.location });
  const { user } = useAuth();
  const section = getSection(search);
  const [selectedTable, setSelectedTable] = useState<number | null>(5);
  const [category, setCategory] = useState("All");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [pickedUpOrders, setPickedUpOrders] = useState<Set<string>>(new Set());
  const [menuData, setMenuData] = useState<WaiterMenuItem[]>([]);
  const [ordersData, setOrdersData] = useState<WaiterOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [maxTables, setMaxTables] = useState(20);
  const [gstPercentage, setGstPercentage] = useState(5);

  // Load menu and orders from backend
  useEffect(() => {
    let isMounted = true;

    const loadData = async (showLoader = false) => {
      if (!user?.restaurantId) {
        setLoading(false);
        return;
      }

      const restaurantId =
        typeof user.restaurantId === "string"
          ? user.restaurantId
          : (user.restaurantId as { id?: string; _id?: string }).id ||
            (user.restaurantId as { id?: string; _id?: string })._id;

      if (!restaurantId) {
        setLoading(false);
        return;
      }

      if (showLoader) {
        setLoading(true);
      }

      try {
        const [menuRes, ordersRes, restaurantRes] = await Promise.all([
          getMenuItems(restaurantId),
          getOrders(restaurantId, 1, 100),
          getRestaurantById(restaurantId),
        ]);

        if (!isMounted) return;

        setMenuData(
          ((menuRes.data || []) as BackendMenuItem[]).map((item) => ({
            ...item,
            id: item._id || item.id || "",
            image: item.image || "🍴",
            available: item.isAvailable ?? true,
            fulfillmentOwner: item.fulfillmentOwner || "KITCHEN",
          })),
        );

        setOrdersData(((ordersRes.data || []) as BackendWaiterOrder[]).map(normalizeWaiterOrder));
        const restaurant = restaurantRes.data as { maxTables?: number; gstPercentage?: number };
        setMaxTables(restaurant?.maxTables || 20);
        setGstPercentage(Number(restaurant?.gstPercentage ?? 5));
      } catch (error) {
        console.error("Failed to load waiter data:", error);
        if (showLoader) {
          toast.error("Failed to load menu and orders");
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    loadData(true);
    const intervalId = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        loadData(false);
      }
    }, 5000);

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        loadData(false);
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      isMounted = false;
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [user?.restaurantId]);

  // Find existing order for occupied table
  const existingOrder = useMemo(() => {
    if (!selectedTable) return null;
    return ordersData.find(
      (order) =>
        Number(order.table) === selectedTable && isOpenOrder(order.rawStatus, order.paymentStatus),
    );
  }, [selectedTable, ordersData]);

  const tables = useMemo(
    () =>
      buildTables(maxTables).map((table) => ({
        ...table,
        status: ordersData.some(
          (order) =>
            Number(order.table) === table.number && isOpenOrder(order.rawStatus, order.paymentStatus),
        )
          ? "occupied"
          : "available",
      })),
    [ordersData, maxTables],
  );

  // Check if selected table is occupied
  const isTableOccupied = useMemo(() => {
    if (!selectedTable) return false;
    const table = tables.find((t) => t.number === selectedTable);
    return table?.status === "occupied";
  }, [selectedTable, tables]);

  const filtered = useMemo(
    () =>
      menuData.filter(
        (item) => item.available && (category === "All" || item.category === category),
      ),
    [category, menuData],
  );

  const total = cart.reduce((s, i) => s + i.price * i.qty, 0);
  const currentBillSubtotal = useMemo(
    () =>
      existingOrder
        ? existingOrder.items.reduce(
            (sum: number, item: WaiterOrderItem) => sum + (item.price || 0) * (item.qty || 1),
            0,
          )
        : 0,
    [existingOrder],
  );
  const currentBillTax = Math.round((currentBillSubtotal * gstPercentage) / 100);
  const currentBillTotal = currentBillSubtotal + currentBillTax;
  const newItemsTax = Math.round((total * gstPercentage) / 100);
  const newItemsTotal = Math.round(total * (1 + gstPercentage / 100));
  const updatedBillTotal = currentBillTotal + newItemsTotal;
  const canEditExistingItems =
    !existingOrder || canEditOrder(existingOrder.rawStatus, existingOrder.paymentStatus);
  const canAddToSelectedBill =
    !existingOrder || canAddCustomerRequest(existingOrder.rawStatus, existingOrder.paymentStatus);
  const readyKitchenTickets = useMemo<ReadyKitchenTicket[]>(() => {
    return ordersData.flatMap((order) => {
      const grouped = new Map<string, WaiterOrderItem[]>();

      (order.items || [])
        .filter((item: WaiterOrderItem) => item.fulfillmentOwner !== "WAITER")
        .filter((item: WaiterOrderItem) => getKitchenItemStatus(item, order.status) === "ready")
        .forEach((item: WaiterOrderItem) => {
          const kitchenBatch = item.kitchenBatch || item.id || `${order.id}-${item.name}`;
          grouped.set(kitchenBatch, [...(grouped.get(kitchenBatch) || []), item]);
        });

      return Array.from(grouped.entries()).map(([kitchenBatch, items]) => ({
        id: `${order.id}:${kitchenBatch}`,
        orderId: order.id,
        kitchenBatch,
        table: order.table,
        placedAt: order.placedAt,
        items,
      }));
    });
  }, [ordersData]);

  const addItem = (m: WaiterMenuItem) => {
    if (!canAddToSelectedBill) {
      toast.error("This bill is closed, so new items cannot be added");
      return;
    }

    if (!m.available) {
      toast.error("This item is currently hidden by the restaurant admin");
      return;
    }

    setCart((c) => {
      const ex = c.find((x) => x.id === m.id);
      return ex
        ? c.map((x) => (x.id === m.id ? { ...x, qty: x.qty + 1 } : x))
        : [...c, { id: m.id, name: m.name, price: m.price, qty: 1 }];
    });
  };
  const updateQty = (id: string, delta: number) => {
    if (!canAddToSelectedBill) {
      toast.error("This bill is closed, so new items cannot be changed");
      return;
    }

    setCart((c) =>
      c.map((x) => (x.id === id ? { ...x, qty: x.qty + delta } : x)).filter((x) => x.qty > 0),
    );
  };
  const removeItem = (id: string) => {
    if (!canAddToSelectedBill) {
      toast.error("This bill is closed, so new items cannot be removed");
      return;
    }

    setCart((c) => c.filter((x) => x.id !== id));
  };

  const serveReadyTicket = async (ticket: ReadyKitchenTicket) => {
    try {
      const response = await updateOrderStatus(
        ticket.orderId,
        "SERVED",
        ticket.kitchenBatch,
        ticket.items.map((item) => item.id || "").filter(Boolean),
      );

      setOrdersData((current) =>
        current.map((order) =>
          order.id === ticket.orderId && response.data
            ? normalizeWaiterOrder(response.data)
            : order,
        ),
      );
      toast.success(`Ready items for Table ${ticket.table} served`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to serve ready items");
    }
  };

  const placeOrder = async () => {
    if (!selectedTable) return toast.error("Select a table first");
    if (cart.length === 0) return toast.error("Add items to the order");
    const hiddenItem = cart.find((item) => {
      const menuItem = menuData.find((m) => m.id === item.id);
      return !menuItem?.available;
    });

    if (hiddenItem) {
      toast.error(`${hiddenItem.name} is no longer available`);
      setCart((current) =>
        current.filter((item) => menuData.find((m) => m.id === item.id)?.available),
      );
      return;
    }

    if (!user?.restaurantId) {
      toast.error("No restaurant assigned");
      return;
    }

    const restaurantId =
      typeof user.restaurantId === "string"
        ? user.restaurantId
        : (user.restaurantId as { id?: string; _id?: string }).id ||
          (user.restaurantId as { id?: string; _id?: string })._id ||
          "";

    if (!restaurantId) {
      toast.error("No restaurant assigned");
      return;
    }

    try {
      if (existingOrder) {
        if (!canAddCustomerRequest(existingOrder.rawStatus, existingOrder.paymentStatus)) {
          toast.error("This bill is closed, so new items cannot be added");
          return;
        }

        await Promise.all(cart.map((item) => addItemToOrder(existingOrder.id, item.id, item.qty)));
        const ordersRes = await getOrders(restaurantId, 1, 100);
        setOrdersData(((ordersRes.data || []) as BackendWaiterOrder[]).map(normalizeWaiterOrder));
        toast.success(`Extra items added to Table ${selectedTable}'s bill`);
      } else {
        await createOrder({
          restaurantId,
          tableNumber: String(selectedTable || ""),
          items: cart.map((item) => ({
            menuItemId: item.id,
            quantity: item.qty,
          })),
        });
        const ordersRes = await getOrders(restaurantId, 1, 100);
        setOrdersData(((ordersRes.data || []) as BackendWaiterOrder[]).map(normalizeWaiterOrder));
        toast.success(`Order placed for Table ${selectedTable}!`);
        toast.info("You can add more customer requests until chef starts preparing.");
      }
      setCart([]);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to place order");
    }
  };

  const sectionContent = {
    "order-pad": "Taking order for Table " + (selectedTable || "—"),
    tables: "Manage and view table status",
    "my-orders": "Track your active orders",
    history: "View past orders and history",
  };

  return (
    <DashboardLayout role="waiter" navItems={navItems} brandLabel="Dosa Service">
      <PageHeader
        title={
          section === "order-pad"
            ? "Order Pad"
            : section === "tables"
              ? "Tables"
              : section === "my-orders"
                ? "My Orders"
                : "History"
        }
        subtitle={sectionContent[section]}
      />

      {section === "order-pad" && (
        <div className="grid gap-4 lg:grid-cols-[1fr_380px]">
          <div className="space-y-4">
            {/* Tables */}
            <Card>
              <CardContent className="p-4">
                <p className="mb-3 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  Tables
                </p>
                <div className="grid grid-cols-4 gap-2 sm:grid-cols-6 lg:grid-cols-8">
                  {tables.map((t) => (
                    <button
                      key={t.id}
                      onClick={() => setSelectedTable(t.number)}
                      className={cn(
                        "group relative flex aspect-square flex-col items-center justify-center rounded-xl border-2 text-sm font-semibold transition-all hover:scale-[1.03]",
                        selectedTable === t.number
                          ? "border-primary bg-primary text-primary-foreground shadow-glow"
                          : t.status === "occupied"
                            ? "border-warning/40 bg-warning/10 text-foreground"
                            : t.status === "reserved"
                              ? "border-info/40 bg-info/10 text-foreground"
                              : "border-border bg-card hover:border-primary/40",
                      )}
                    >
                      <span className="font-display text-lg">T{t.number}</span>
                      <span className="text-[10px] font-normal opacity-80">{t.seats} seats</span>
                    </button>
                  ))}
                </div>
              </CardContent>
            </Card>

            <div className="space-y-4">
              {isTableOccupied && (
                <Card>
                  <CardContent className="p-4">
                    <p className="text-sm text-muted-foreground">
                      {canEditExistingItems
                        ? `Table ${selectedTable} has an open bill. You can adjust it until the chef starts preparing.`
                        : `Table ${selectedTable}'s existing kitchen items are locked, but you can add customer-requested extras.`}
                    </p>
                  </CardContent>
                </Card>
              )}

              {/* Categories */}
              <Tabs value={category} onValueChange={setCategory}>
                <TabsList className="flex flex-wrap h-auto">
                  {menuCategories.map((c) => (
                    <TabsTrigger key={c.value} value={c.value}>
                      {c.label}
                    </TabsTrigger>
                  ))}
                </TabsList>
              </Tabs>

              {/* Menu grid */}
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {filtered.map((m, i) => (
                  <motion.div
                    key={m.id}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.2, delay: i * 0.02 }}
                  >
                    <Card
                      className={cn(
                        "transition-all",
                        canAddToSelectedBill
                          ? "cursor-pointer hover:-translate-y-0.5 hover:shadow-elevated"
                          : "cursor-not-allowed opacity-60",
                      )}
                      onClick={() => addItem(m)}
                    >
                      <CardContent className="flex items-center gap-3 p-4">
                        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-accent text-2xl">
                          {m.image}
                        </div>
                        <div className="flex-1">
                          <p className="text-sm font-semibold">{m.name}</p>
                          <p className="text-xs text-muted-foreground">{formatINR(m.price)}</p>
                        </div>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="rounded-full"
                          disabled={!canAddToSelectedBill}
                        >
                          <Plus className="h-4 w-4" />
                        </Button>
                      </CardContent>
                    </Card>
                  </motion.div>
                ))}
              </div>
            </div>
          </div>

          {/* Order panel */}
          <Card className="sticky top-20 h-fit">
            <CardContent className="p-4">
              <div className="mb-3 flex items-center justify-between">
                <p className="font-display font-semibold">
                  {existingOrder ? "Current Bill" : "Current Order"}
                </p>
                {selectedTable && <Badge variant="secondary">Table {selectedTable}</Badge>}
              </div>

              <ScrollArea className="h-80 pr-2">
                <AnimatePresence initial={false}>
                  {existingOrder && (
                    <div className="mb-4 space-y-2 border-b pb-4">
                      <div className="flex items-center justify-between mb-3">
                        <Badge variant="outline" className="text-xs">
                          Order #{shortId(existingOrder.id)}
                        </Badge>
                        <div className="flex items-center gap-2">
                          <Badge
                            variant={existingOrder.status === "ready" ? "default" : "secondary"}
                          >
                            {existingOrder.status}
                          </Badge>
                        </div>
                      </div>
                      {!canEditExistingItems && (
                        <div className="rounded-lg border border-warning/40 bg-warning/10 p-3 text-sm text-muted-foreground">
                          Chef has started preparing these items. Existing items cannot be deleted
                          or changed.
                        </div>
                      )}
                      {existingOrder.items.map((item: WaiterOrderItem, index: number) => {
                        const itemStatus = getKitchenItemStatus(item, existingOrder.status);
                        const itemStatusMeta = getKitchenStatusMeta(itemStatus);

                        return (
                          <motion.div
                            key={item.id || item.kitchenBatch || `${item.name}-${index}`}
                            initial={{ opacity: 0, x: 20 }}
                            animate={{ opacity: 1, x: 0 }}
                            className="flex items-center gap-2 rounded-lg border p-2"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <p className="text-sm font-medium">{item.name}</p>
                                {item.fulfillmentOwner !== "WAITER" && (
                                  <Badge
                                    variant="outline"
                                    className={cn("text-[11px]", itemStatusMeta.className)}
                                  >
                                    {itemStatusMeta.label}
                                  </Badge>
                                )}
                              </div>
                              {item.note && (
                                <p className="text-xs text-muted-foreground">Note: {item.note}</p>
                              )}
                              <p className="text-xs text-muted-foreground">
                                {formatINR(item.price || 0)} each
                              </p>
                            </div>
                            <div className="shrink-0 text-right">
                              <span className="text-sm font-semibold">×{item.qty}</span>
                              <p className="text-xs text-muted-foreground">
                                {formatINR((item.price || 0) * (item.qty || 1))}
                              </p>
                            </div>
                          </motion.div>
                        );
                      })}
                      <div className="space-y-1 rounded-lg bg-muted/50 p-3">
                        <div className="flex justify-between text-sm">
                          <span className="text-muted-foreground">Current subtotal</span>
                          <span className="font-medium">{formatINR(currentBillSubtotal)}</span>
                        </div>
                        <div className="flex justify-between text-sm">
                          <span className="text-muted-foreground">Tax ({gstPercentage}%)</span>
                          <span className="font-medium">{formatINR(currentBillTax)}</span>
                        </div>
                        <div className="flex justify-between border-t pt-1">
                          <span className="font-display font-semibold">Current bill total</span>
                          <span className="font-display font-bold">
                            {formatINR(currentBillTotal)}
                          </span>
                        </div>
                      </div>
                    </div>
                  )}

                  {cart.length === 0 ? (
                    <p className="py-8 text-center text-sm text-muted-foreground">
                      {existingOrder
                        ? canAddToSelectedBill
                          ? "Tap a dish to add more items to this bill."
                          : "This bill is closed."
                        : "No items yet. Tap a dish to add."}
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {existingOrder && (
                        <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                          New items
                        </p>
                      )}
                      {cart.map((item) => (
                        <motion.div
                          key={item.id}
                          layout
                          initial={{ opacity: 0, x: 20 }}
                          animate={{ opacity: 1, x: 0 }}
                          exit={{ opacity: 0, x: -20 }}
                          className="mb-2 flex items-center gap-2 rounded-lg border p-2"
                        >
                          <div className="flex-1">
                            <p className="text-sm font-medium">{item.name}</p>
                            <p className="text-xs text-muted-foreground">{formatINR(item.price)}</p>
                          </div>
                          <div className="flex items-center gap-1">
                            <Button
                              size="icon"
                              variant="outline"
                              className="h-7 w-7"
                              onClick={() => updateQty(item.id, -1)}
                              disabled={!canAddToSelectedBill}
                            >
                              <Minus className="h-3 w-3" />
                            </Button>
                            <span className="w-6 text-center text-sm font-semibold">
                              {item.qty}
                            </span>
                            <Button
                              size="icon"
                              variant="outline"
                              className="h-7 w-7"
                              onClick={() => updateQty(item.id, 1)}
                              disabled={!canAddToSelectedBill}
                            >
                              <Plus className="h-3 w-3" />
                            </Button>
                          </div>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7"
                            onClick={() => removeItem(item.id)}
                            disabled={!canAddToSelectedBill}
                          >
                            <Trash2 className="h-3 w-3 text-destructive" />
                          </Button>
                        </motion.div>
                      ))}
                    </div>
                  )}
                </AnimatePresence>
              </ScrollArea>

              <div className="mt-3 space-y-2 border-t pt-3">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">New items subtotal</span>
                  <span className="font-medium">{formatINR(total)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Tax ({gstPercentage}%)</span>
                  <span className="font-medium">{formatINR(newItemsTax)}</span>
                </div>
                <div className="flex justify-between border-t pt-2">
                  <span className="font-display font-semibold">New items total</span>
                  <span className="font-display text-lg font-bold">{formatINR(newItemsTotal)}</span>
                </div>
                {existingOrder && (
                  <div className="flex justify-between rounded-md bg-accent px-3 py-2">
                    <span className="font-display font-semibold">Bill after adding</span>
                    <span className="font-display text-lg font-bold">
                      {formatINR(updatedBillTotal)}
                    </span>
                  </div>
                )}
                <Button
                  size="lg"
                  className="mt-2 w-full"
                  onClick={placeOrder}
                  disabled={!canAddToSelectedBill}
                >
                  <Send className="mr-2 h-4 w-4" />
                  {existingOrder ? "Add Customer Request" : "Place Order"}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {section === "tables" && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardContent className="p-6">
              <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-5">
                {tables.map((t) => (
                  <div
                    key={t.id}
                    className={cn(
                      "flex flex-col items-center justify-center rounded-lg border-2 p-4 transition-all",
                      t.status === "occupied"
                        ? "border-warning/40 bg-warning/10"
                        : t.status === "reserved"
                          ? "border-info/40 bg-info/10"
                          : "border-border bg-card",
                    )}
                  >
                    <p className="text-xl font-semibold">T{t.number}</p>
                    <p className="text-xs text-muted-foreground">{t.seats} seats</p>
                    <Badge
                      variant={t.status === "available" ? "default" : "secondary"}
                      className="mt-2"
                    >
                      {t.status}
                    </Badge>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {section === "my-orders" && (
        <div className="space-y-4">
          {readyKitchenTickets.length > 0 && (
            <Card>
              <CardContent className="p-6">
                <div className="mb-3 flex items-center justify-between">
                  <p className="font-display font-semibold">Ready to Serve</p>
                  <Badge variant="default">{readyKitchenTickets.length}</Badge>
                </div>
                <div className="space-y-3">
                  {readyKitchenTickets.map((ticket) => (
                    <div
                      key={ticket.id}
                      className="flex items-center justify-between rounded-lg border-2 border-success/50 bg-success/10 p-4"
                    >
                      <div>
                        <p className="font-semibold">Table {ticket.table}</p>
                        <p className="text-sm text-muted-foreground">
                          Order #{shortId(ticket.orderId)} · {ticket.items.length} ready items
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {ticket.items.map((item) => `${item.name} ×${item.qty}`).join(", ")}
                        </p>
                      </div>
                      <Button size="sm" onClick={() => serveReadyTicket(ticket)}>
                        Serve
                      </Button>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardContent className="p-6">
              <div className="space-y-3">
                {ordersData
                  .filter((o) => isOpenOrder(o.rawStatus, o.paymentStatus))
                  .map((order) => {
                    const isReady = order.status === "ready";
                    return (
                      <div
                        key={order.id}
                        className={`flex items-center justify-between rounded-lg border-2 p-4 ${
                          isReady
                            ? "border-success/50 bg-success/10"
                            : order.status === "preparing"
                              ? "border-info/50 bg-info/10"
                              : "border-warning/50 bg-warning/10"
                        }`}
                      >
                        <div>
                          <p className="font-semibold">Order #{shortId(order.id)}</p>
                          <p className="text-sm text-muted-foreground">
                            Table {order.table} · {order.items.length} items · {order.placedAt}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          {isReady && !pickedUpOrders.has(order.id) && (
                            <Button
                              size="sm"
                              onClick={() => {
                                setPickedUpOrders((prev) => new Set(prev).add(order.id));
                                toast.success(
                                  `✓ Food from Order #${shortId(order.id)} picked up from kitchen!`,
                                );
                              }}
                            >
                              Pick Up
                            </Button>
                          )}
                          <Badge
                            variant={
                              isReady
                                ? "default"
                                : order.status === "preparing"
                                  ? "secondary"
                                  : "outline"
                            }
                            className={isReady ? "animate-pulse" : ""}
                          >
                            {isReady
                              ? pickedUpOrders.has(order.id)
                                ? "Picked Up"
                                : "🔔 Ready!"
                              : order.status}
                          </Badge>
                        </div>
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
                {ordersData
                  .filter((o) => !isOpenOrder(o.rawStatus, o.paymentStatus))
                  .map((order) => (
                    <div
                      key={order.id}
                      className="flex items-center justify-between rounded-lg border p-4"
                    >
                      <div>
                        <p className="font-semibold">Order #{shortId(order.id)}</p>
                        <p className="text-sm text-muted-foreground">
                          {order.placedAt || "Past"} · {order.items.length} items
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-semibold">
                          {formatINR(
                            order.items.reduce(
                              (s: number, i: WaiterOrderItem) => s + (i.price || 0) * (i.qty || 1),
                              0,
                            ),
                          )}
                        </p>
                        <Badge variant="secondary">{order.status}</Badge>
                      </div>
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
