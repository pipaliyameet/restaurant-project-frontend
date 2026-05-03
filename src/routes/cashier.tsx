import { createFileRoute, useRouterState } from "@tanstack/react-router";
import { useState, useMemo } from "react";
import { motion } from "framer-motion";
import { RoleGuard } from "@/components/role-guard";
import { DashboardLayout, type NavItem } from "@/components/dashboard-layout";
import { PageHeader } from "@/components/kpi-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Receipt, CreditCard, Banknote, Smartphone, Printer, Check, ListOrdered, History } from "lucide-react";
import { billableOrders, formatINR, orderHistory } from "@/lib/dummy-data";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

export const Route = createFileRoute("/cashier")({
  head: () => ({ meta: [{ title: "Cashier — Servia" }] }),
  component: () => (
    <RoleGuard allow="cashier">
      <CashierDashboard />
    </RoleGuard>
  ),
});

const navItems: NavItem[] = [
  { title: "Open Bills", url: "/cashier?section=open", icon: Receipt },
  { title: "Closed", url: "/cashier?section=closed", icon: ListOrdered },
  { title: "History", url: "/cashier?section=history", icon: History },
];

type Method = "cash" | "card" | "upi";
type Section = "open" | "closed" | "history";

function getSection(search: Record<string, any>): Section {
  const value = search.section as Section | undefined;
  return value ?? "open";
}

function CashierDashboard() {
  const { search } = useRouterState({ select: (r) => r.location });
  const section = getSection(search);
  const [selectedOrders, setSelectedOrders] = useState<string[]>([billableOrders[0].id]);
  const [method, setMethod] = useState<Method>("upi");
  const [billShown, setBillShown] = useState(false);

  // Calculate combined order details
  const combinedOrder = useMemo(() => {
    const selectedOrderData = billableOrders.filter(o => selectedOrders.includes(o.id));
    const allItems = selectedOrderData.flatMap(o => o.items.map(item => ({ ...item, orderId: o.id, table: o.table, waiter: o.waiter })));
    
    // Group items by name and combine quantities
    const itemMap = new Map<string, { name: string; price: number; qty: number; orders: string[] }>();
    allItems.forEach(item => {
      const key = item.name;
      if (itemMap.has(key)) {
        const existing = itemMap.get(key)!;
        existing.qty += item.qty;
        existing.orders.push(item.orderId);
      } else {
        itemMap.set(key, { name: item.name, price: item.price, qty: item.qty, orders: [item.orderId] });
      }
    });
    
    const combinedItems = Array.from(itemMap.values());
    const subtotal = combinedItems.reduce((s, i) => s + i.price * i.qty, 0);
    const tax = Math.round(subtotal * 0.05);
    const total = subtotal + tax;
    
    return {
      ids: selectedOrders,
      items: combinedItems,
      subtotal,
      tax,
      total,
      tables: [...new Set(selectedOrderData.map(o => o.table))],
      waiters: [...new Set(selectedOrderData.map(o => o.waiter))]
    };
  }, [selectedOrders]);

  const charge = () => {
    const orderIds = selectedOrders.join(", ");
    toast.success(`Bills #${orderIds} settled via ${method.toUpperCase()} — ${formatINR(combinedOrder.total)}`);
    setBillShown(false);
  };

  const generatePDF = () => {
    const orderIds = selectedOrders.join(", ");
    const now = new Date();
    const dateTime = now.toLocaleString('en-IN', { 
      day: '2-digit', 
      month: '2-digit', 
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });

    const content = `
╔══════════════════════════════════════════════════════════════╗
║                       SERVIA RESTAURANT                     ║
║                      Fine Dining Experience                 ║
╠══════════════════════════════════════════════════════════════╣
║ ${selectedOrders.length === 1 ? 'INVOICE' : 'COMBINED INVOICE'} #${orderIds.padEnd(30)} ║
║ Date: ${dateTime.padEnd(52)} ║
║ Tables: ${combinedOrder.tables.join(", ").padEnd(51)} ║
║ Servers: ${combinedOrder.waiters.join(", ").padEnd(50)} ║
╠══════════════════════════════════════════════════════════════╣
║ Item${' '.repeat(30)}Qty${' '.repeat(3)}Price${' '.repeat(3)}Total${' '.repeat(3)} ║
╠══════════════════════════════════════════════════════════════╣
${combinedOrder.items.map((it: any) => 
  `║ ${it.name.padEnd(30)} ${it.qty.toString().padStart(3)} ${formatINR(it.price).padStart(7)} ${formatINR(it.price * it.qty).padStart(7)} ║`
).join('\n')}
╠══════════════════════════════════════════════════════════════╣
║ ${'Subtotal:'.padEnd(55)} ${formatINR(combinedOrder.subtotal).padStart(7)} ║
║ ${'Tax (5%):'.padEnd(55)} ${formatINR(combinedOrder.tax).padStart(7)} ║
╠══════════════════════════════════════════════════════════════╣
║ ${'TOTAL AMOUNT:'.padEnd(55)} ${formatINR(combinedOrder.total).padStart(7)} ║
╠══════════════════════════════════════════════════════════════╣
║ Payment Method: ${method.toUpperCase().padEnd(42)} ║
╠══════════════════════════════════════════════════════════════╣
║                    Thank you for dining with us!             ║
║                   We hope to see you again soon!             ║
╚══════════════════════════════════════════════════════════════╝
    `.trim();

    const element = document.createElement("a");
    element.setAttribute("href", "data:text/plain;charset=utf-8," + encodeURIComponent(content));
    element.setAttribute("download", `${selectedOrders.length === 1 ? 'Invoice' : 'Combined_Invoice'}_${orderIds.replace(/,/g, "_")}.txt`);
    element.style.display = "none";
    document.body.appendChild(element);
    element.click();
    document.body.removeChild(element);
    toast.success(`${selectedOrders.length === 1 ? 'Bill' : 'Combined bill'} for orders #${orderIds} printed successfully!`);
  };

  const sectionTitles = {
    open: "Open Bills",
    closed: "Closed Bills",
    history: "Payment History",
  };

  const sectionSubtitles = {
    open: "Pick an order to generate the invoice.",
    closed: "Review closed and settled bills.",
    history: "View all payment transactions.",
  };

  return (
    <DashboardLayout role="cashier" navItems={navItems} brandLabel="Billing Counter">
      <PageHeader title={sectionTitles[section]} subtitle={sectionSubtitles[section]} />

      {section === "open" && (
        <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
          {/* Open orders list */}
          <Card>
            <CardHeader>
              <CardTitle className="font-display text-base flex items-center justify-between">
                Ready to bill
                {selectedOrders.length > 1 && (
                  <Badge variant="secondary">{selectedOrders.length} selected</Badge>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {billableOrders.map((o) => {
                const t = o.items.reduce((s, i) => s + i.price * i.qty, 0);
                const isSelected = selectedOrders.includes(o.id);
                return (
                  <button
                    key={o.id}
                    onClick={() => {
                      setSelectedOrders(prev => 
                        isSelected 
                          ? prev.filter(id => id !== o.id)
                          : [...prev, o.id]
                      );
                      setBillShown(true);
                    }}
                    className={cn(
                      "w-full rounded-lg border-2 p-3 text-left transition-all",
                      isSelected ? "border-primary bg-accent shadow-soft" : "border-border hover:border-primary/40"
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-display font-semibold">Table {o.table}</span>
                      <div className="flex items-center gap-2">
                        <Badge variant="secondary">#{o.id}</Badge>
                        {isSelected && <Check className="h-4 w-4 text-primary" />}
                      </div>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">Server: {o.waiter} · {o.items.length} items</p>
                    <p className="mt-1 font-display text-base font-bold">{formatINR(Math.round(t * 1.05))}</p>
                  </button>
                );
              })}
            </CardContent>
          </Card>

          {/* Bill view */}
          {billShown && selectedOrders.length > 0 && (
            <motion.div
              key={selectedOrders.join("-")}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25 }}
            >
              <Card>
                <CardContent className="p-6">
                  <div className="mb-6 flex items-center justify-between border-b pb-4">
                    <div>
                      <h2 className="font-display text-xl font-bold">
                        {selectedOrders.length === 1 ? `Invoice #${selectedOrders[0]}` : `Combined Invoice`}
                      </h2>
                      <p className="text-sm text-muted-foreground">
                        {selectedOrders.length === 1 
                          ? `Table ${combinedOrder.tables[0]} · Server ${combinedOrder.waiters[0]}`
                          : `Tables ${combinedOrder.tables.join(", ")} · Servers ${combinedOrder.waiters.join(", ")}`
                        }
                      </p>
                      {selectedOrders.length > 1 && (
                        <p className="text-xs text-muted-foreground mt-1">
                          Orders: {selectedOrders.join(", ")}
                        </p>
                      )}
                    </div>
                    <Button variant="outline" size="sm" onClick={generatePDF}><Printer className="mr-2 h-4 w-4" />Print</Button>
                  </div>

                  <div className="space-y-2">
                    <div className="grid grid-cols-12 border-b pb-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                      <span className="col-span-6">Item</span>
                      <span className="col-span-2 text-center">Qty</span>
                      <span className="col-span-2 text-right">Price</span>
                      <span className="col-span-2 text-right">Total</span>
                    </div>
                    {combinedOrder.items.map((it: any, i: number) => (
                      <div key={i} className="grid grid-cols-12 border-b py-2 text-sm">
                        <span className="col-span-6 font-medium">{it.name}</span>
                        <span className="col-span-2 text-center">{it.qty}</span>
                        <span className="col-span-2 text-right">{formatINR(it.price)}</span>
                        <span className="col-span-2 text-right font-semibold">{formatINR(it.price * it.qty)}</span>
                      </div>
                    ))}
                  </div>

                  <div className="ml-auto mt-6 max-w-xs space-y-2">
                    <Row label="Subtotal" value={formatINR(combinedOrder.subtotal)} />
                    <Row label="Tax (5%)" value={formatINR(combinedOrder.tax)} />
                    <div className="flex justify-between border-t pt-2">
                      <span className="font-display text-base font-semibold">Total</span>
                      <span className="font-display text-2xl font-bold">{formatINR(combinedOrder.total)}</span>
                    </div>
                  </div>

                  <div className="mt-8 border-t pt-6">
                    <p className="mb-3 text-xs font-medium uppercase tracking-wider text-muted-foreground">Payment method</p>
                    <div className="grid gap-2 sm:grid-cols-3">
                      <PayBtn icon={Banknote} label="Cash" active={method === "cash"} onClick={() => setMethod("cash")} />
                      <PayBtn icon={Smartphone} label="UPI" active={method === "upi"} onClick={() => setMethod("upi")} />
                      <PayBtn icon={CreditCard} label="Card" active={method === "card"} onClick={() => setMethod("card")} />
                    </div>
                    <Button size="lg" className="mt-4 w-full" onClick={charge}>
                      <Check className="mr-2 h-4 w-4" /> Charge {formatINR(combinedOrder.total)}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          )}
        </div>
      )}

      {section === "closed" && (
        <div className="space-y-4">
          <Card>
            <CardContent className="p-6">
              <div className="space-y-3">
                {billableOrders.map((order) => {
                  const t = order.items.reduce((s, i) => s + i.price * i.qty, 0);
                  return (
                    <div key={order.id} className="flex items-center justify-between rounded-lg border p-4">
                      <div>
                        <p className="font-semibold">Invoice #{order.id}</p>
                        <p className="text-sm text-muted-foreground">Table {order.table} · Server {order.waiter}</p>
                      </div>
                      <div className="text-right">
                        <p className="font-semibold">{formatINR(Math.round(t * 1.05))}</p>
                        <Badge variant="default">Settled</Badge>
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
                      <p className="font-semibold">Transaction #{order.id}</p>
                      <p className="text-sm text-muted-foreground">{order.placedAt}</p>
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

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium">{value}</span>
    </div>
  );
}

function PayBtn({ icon: Icon, label, active, onClick }:
  { icon: React.ComponentType<{ className?: string }>; label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "flex flex-col items-center gap-2 rounded-xl border-2 p-4 transition-all hover:scale-[1.02]",
        active ? "border-primary bg-accent shadow-soft" : "border-border hover:border-primary/40"
      )}
    >
      <Icon className={cn("h-6 w-6", active ? "text-primary" : "text-muted-foreground")} />
      <span className={cn("text-sm font-medium", active && "text-primary")}>{label}</span>
    </button>
  );
}
