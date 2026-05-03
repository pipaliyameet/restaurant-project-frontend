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
import { ScrollArea } from "@/components/ui/scroll-area";
import { Minus, Plus, Send, Trash2, LayoutDashboard, Utensils, ClipboardList, History } from "lucide-react";
import { menuItems, menuCategories, tables, formatINR, kitchenOrders, orderHistory } from "@/lib/dummy-data";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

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

function getSection(search: Record<string, any>): Section {
  const value = search.section as Section | undefined;
  return value ?? "order-pad";
}

function WaiterDashboard() {
  const { search } = useRouterState({ select: (r) => r.location });
  const section = getSection(search);
  const [selectedTable, setSelectedTable] = useState<number | null>(5);
  const [category, setCategory] = useState("All");
  const [cart, setCart] = useState<CartItem[]>([
    { id: "m1", name: "Margherita Pizza", price: 380, qty: 2 },
    { id: "m9", name: "Cold Brew Coffee", price: 180, qty: 1 },
  ]);
  const [pickedUpOrders, setPickedUpOrders] = useState<Set<string>>(new Set());

  // Find existing order for occupied table
  const existingOrder = useMemo(() => {
    if (!selectedTable) return null;
    const table = tables.find(t => t.number === selectedTable);
    if (table?.status !== "occupied") return null;
    return kitchenOrders.find(order => order.table === selectedTable && order.status !== "served" && order.status !== "billed");
  }, [selectedTable]);

  // Check if selected table is occupied
  const isTableOccupied = useMemo(() => {
    if (!selectedTable) return false;
    const table = tables.find(t => t.number === selectedTable);
    return table?.status === "occupied";
  }, [selectedTable]);

  const filtered = useMemo(
    () => category === "All" ? menuItems : menuItems.filter((i) => i.category === category),
    [category]
  );

  const total = cart.reduce((s, i) => s + i.price * i.qty, 0);

  const addItem = (m: typeof menuItems[number]) => {
    setCart((c) => {
      const ex = c.find((x) => x.id === m.id);
      return ex
        ? c.map((x) => x.id === m.id ? { ...x, qty: x.qty + 1 } : x)
        : [...c, { id: m.id, name: m.name, price: m.price, qty: 1 }];
    });
  };
  const updateQty = (id: string, delta: number) => {
    setCart((c) => c
      .map((x) => x.id === id ? { ...x, qty: x.qty + delta } : x)
      .filter((x) => x.qty > 0));
  };
  const removeItem = (id: string) => setCart((c) => c.filter((x) => x.id !== id));

  const placeOrder = () => {
    if (!selectedTable) return toast.error("Select a table first");
    if (cart.length === 0) return toast.error("Add items to the order");
    toast.success(`Order placed for Table ${selectedTable}!`);
    setCart([]);
  };

  const sectionContent = {
    "order-pad": "Taking order for Table " + (selectedTable || "—"),
    "tables": "Manage and view table status",
    "my-orders": "Track your active orders",
    "history": "View past orders and history",
  };

  return (
    <DashboardLayout role="waiter" navItems={navItems} brandLabel="Service Floor">
      <PageHeader
        title={section === "order-pad" ? "Order Pad" : section === "tables" ? "Tables" : section === "my-orders" ? "My Orders" : "History"}
        subtitle={sectionContent[section]}
      />

      {section === "order-pad" && (
        <div className="grid gap-4 lg:grid-cols-[1fr_380px]">
          <div className="space-y-4">
            {/* Tables */}
            <Card>
              <CardContent className="p-4">
                <p className="mb-3 text-xs font-medium uppercase tracking-wider text-muted-foreground">Tables</p>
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
                          : "border-border bg-card hover:border-primary/40"
                      )}
                    >
                      <span className="font-display text-lg">T{t.number}</span>
                      <span className="text-[10px] font-normal opacity-80">{t.seats} seats</span>
                    </button>
                  ))}
                </div>
              </CardContent>
            </Card>

          {/* Menu section - only show for available tables */}
          {!isTableOccupied && (
            <div className="space-y-4">
              {/* Categories */}
              <Tabs value={category} onValueChange={setCategory}>
                <TabsList className="flex flex-wrap h-auto">
                  {menuCategories.map((c) => (
                    <TabsTrigger key={c} value={c}>{c}</TabsTrigger>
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
                    <Card className="cursor-pointer transition-all hover:-translate-y-0.5 hover:shadow-elevated" onClick={() => addItem(m)}>
                      <CardContent className="flex items-center gap-3 p-4">
                        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-accent text-2xl">
                          {m.image}
                        </div>
                        <div className="flex-1">
                          <p className="text-sm font-semibold">{m.name}</p>
                          <p className="text-xs text-muted-foreground">{formatINR(m.price)}</p>
                        </div>
                        <Button size="icon" variant="ghost" className="rounded-full">
                          <Plus className="h-4 w-4" />
                        </Button>
                      </CardContent>
                    </Card>
                  </motion.div>
                ))}
              </div>
            </div>
          )}

          {/* Show message for occupied tables */}
          {isTableOccupied && (
            <Card className="p-6 text-center">
              <p className="text-muted-foreground">
                This table is currently occupied. You can view the existing order in the panel on the right.
              </p>
            </Card>
          )}
          </div>

          {/* Order panel */}
          <Card className="sticky top-20 h-fit">
            <CardContent className="p-4">
              <div className="mb-3 flex items-center justify-between">
                <p className="font-display font-semibold">
                  {isTableOccupied ? "Current Table Order" : "Current Order"}
                </p>
                {selectedTable && <Badge variant="secondary">Table {selectedTable}</Badge>}
              </div>

              <ScrollArea className="h-80 pr-2">
                <AnimatePresence initial={false}>
                  {isTableOccupied ? (
                    // Show existing order for occupied table
                    existingOrder ? (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between mb-3">
                          <Badge variant="outline" className="text-xs">
                            Order #{existingOrder.id}
                          </Badge>
                          <Badge variant={existingOrder.status === "ready" ? "default" : "secondary"}>
                            {existingOrder.status}
                          </Badge>
                        </div>
                        {existingOrder.items.map((item, index) => (
                          <motion.div
                            key={index}
                            initial={{ opacity: 0, x: 20 }}
                            animate={{ opacity: 1, x: 0 }}
                            className="flex items-center gap-2 rounded-lg border p-2"
                          >
                            <div className="flex-1">
                              <p className="text-sm font-medium">{item.name}</p>
                              {item.note && <p className="text-xs text-muted-foreground">Note: {item.note}</p>}
                            </div>
                            <span className="text-sm font-semibold">×{item.qty}</span>
                          </motion.div>
                        ))}
                      </div>
                    ) : (
                      <p className="py-12 text-center text-sm text-muted-foreground">
                        No active order found for this table.
                      </p>
                    )
                  ) : (
                    // Show cart for available table
                    cart.length === 0 ? (
                      <p className="py-12 text-center text-sm text-muted-foreground">No items yet. Tap a dish to add.</p>
                    ) : (
                      cart.map((item) => (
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
                            <Button size="icon" variant="outline" className="h-7 w-7" onClick={() => updateQty(item.id, -1)}>
                              <Minus className="h-3 w-3" />
                            </Button>
                            <span className="w-6 text-center text-sm font-semibold">{item.qty}</span>
                            <Button size="icon" variant="outline" className="h-7 w-7" onClick={() => updateQty(item.id, 1)}>
                              <Plus className="h-3 w-3" />
                            </Button>
                          </div>
                          <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => removeItem(item.id)}>
                            <Trash2 className="h-3 w-3 text-destructive" />
                          </Button>
                        </motion.div>
                      ))
                    )
                  )}
                </AnimatePresence>
              </ScrollArea>

              {!isTableOccupied && (
                <div className="mt-3 space-y-2 border-t pt-3">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Subtotal</span>
                    <span className="font-medium">{formatINR(total)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Tax (5%)</span>
                    <span className="font-medium">{formatINR(Math.round(total * 0.05))}</span>
                  </div>
                  <div className="flex justify-between border-t pt-2">
                    <span className="font-display font-semibold">Total</span>
                    <span className="font-display text-lg font-bold">{formatINR(Math.round(total * 1.05))}</span>
                  </div>
                  <Button size="lg" className="mt-2 w-full" onClick={placeOrder}>
                    <Send className="mr-2 h-4 w-4" /> Place Order
                  </Button>
                </div>
              )}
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
                        : "border-border bg-card"
                    )}
                  >
                    <p className="text-xl font-semibold">T{t.number}</p>
                    <p className="text-xs text-muted-foreground">{t.seats} seats</p>
                    <Badge variant={t.status === "available" ? "default" : "secondary"} className="mt-2">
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
          <Card>
            <CardContent className="p-6">
              <div className="space-y-3">
                {kitchenOrders.filter((o) => o.status !== "served" && o.status !== "billed").map((order) => {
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
                        <p className="font-semibold">Order #{order.id}</p>
                        <p className="text-sm text-muted-foreground">Table {order.table} · {order.items.length} items · {order.placedAt}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        {isReady && !pickedUpOrders.has(order.id) && (
                          <Button
                            size="sm"
                            onClick={() => {
                              setPickedUpOrders(prev => new Set(prev).add(order.id));
                              toast.success(`✓ Food from Order #${order.id} picked up from kitchen!`);
                            }}
                          >
                            Pick Up
                          </Button>
                        )}
                        <Badge
                          variant={isReady ? "default" : order.status === "preparing" ? "secondary" : "outline"}
                          className={isReady ? "animate-pulse" : ""}
                        >
                          {isReady ? (pickedUpOrders.has(order.id) ? "Picked Up" : "🔔 Ready!") : order.status}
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
                {orderHistory.map((order) => (
                  <div key={order.id} className="flex items-center justify-between rounded-lg border p-4">
                    <div>
                      <p className="font-semibold">Order #{order.id}</p>
                      <p className="text-sm text-muted-foreground">{order.placedAt} · {order.items} items</p>
                    </div>
                    <div className="text-right">
                      <p className="font-semibold">{formatINR(order.total)}</p>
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
