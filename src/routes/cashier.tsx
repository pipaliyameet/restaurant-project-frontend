import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { motion } from "framer-motion";
import { RoleGuard } from "@/components/role-guard";
import { DashboardLayout, type NavItem } from "@/components/dashboard-layout";
import { PageHeader } from "@/components/kpi-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Receipt, CreditCard, Banknote, Smartphone, Printer, Check, ListOrdered, History } from "lucide-react";
import { billableOrders, formatINR } from "@/lib/dummy-data";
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
  { title: "Open Bills", url: "/cashier", icon: Receipt },
  { title: "Closed", url: "/cashier", icon: ListOrdered },
  { title: "History", url: "/cashier", icon: History },
];

type Method = "cash" | "card" | "upi";

function CashierDashboard() {
  const [selected, setSelected] = useState(billableOrders[0].id);
  const [method, setMethod] = useState<Method>("upi");

  const order = billableOrders.find((o) => o.id === selected)!;
  const subtotal = order.items.reduce((s, i) => s + i.price * i.qty, 0);
  const tax = Math.round(subtotal * 0.05);
  const total = subtotal + tax;

  const charge = () => {
    toast.success(`Bill #${order.id} settled via ${method.toUpperCase()} — ${formatINR(total)}`);
  };

  return (
    <DashboardLayout role="cashier" navItems={navItems} brandLabel="Billing Counter">
      <PageHeader title="Billing Counter" subtitle="Pick an order to generate the invoice." />

      <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
        {/* Open orders list */}
        <Card>
          <CardHeader><CardTitle className="font-display text-base">Ready to bill</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {billableOrders.map((o) => {
              const t = o.items.reduce((s, i) => s + i.price * i.qty, 0);
              return (
                <button
                  key={o.id}
                  onClick={() => setSelected(o.id)}
                  className={cn(
                    "w-full rounded-lg border-2 p-3 text-left transition-all",
                    selected === o.id ? "border-primary bg-accent shadow-soft" : "border-border hover:border-primary/40"
                  )}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-display font-semibold">Table {o.table}</span>
                    <Badge variant="secondary">#{o.id}</Badge>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">Server: {o.waiter} · {o.items.length} items</p>
                  <p className="mt-1 font-display text-base font-bold">{formatINR(Math.round(t * 1.05))}</p>
                </button>
              );
            })}
          </CardContent>
        </Card>

        {/* Bill view */}
        <motion.div
          key={order.id}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
        >
          <Card>
            <CardContent className="p-6">
              <div className="mb-6 flex items-center justify-between border-b pb-4">
                <div>
                  <h2 className="font-display text-xl font-bold">Invoice #{order.id}</h2>
                  <p className="text-sm text-muted-foreground">Table {order.table} · Server {order.waiter}</p>
                </div>
                <Button variant="outline" size="sm"><Printer className="mr-2 h-4 w-4" />Print</Button>
              </div>

              <div className="space-y-2">
                <div className="grid grid-cols-12 border-b pb-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  <span className="col-span-6">Item</span>
                  <span className="col-span-2 text-center">Qty</span>
                  <span className="col-span-2 text-right">Price</span>
                  <span className="col-span-2 text-right">Total</span>
                </div>
                {order.items.map((it, i) => (
                  <div key={i} className="grid grid-cols-12 border-b py-2 text-sm">
                    <span className="col-span-6 font-medium">{it.name}</span>
                    <span className="col-span-2 text-center">{it.qty}</span>
                    <span className="col-span-2 text-right">{formatINR(it.price)}</span>
                    <span className="col-span-2 text-right font-semibold">{formatINR(it.price * it.qty)}</span>
                  </div>
                ))}
              </div>

              <div className="ml-auto mt-6 max-w-xs space-y-2">
                <Row label="Subtotal" value={formatINR(subtotal)} />
                <Row label="Tax (5%)" value={formatINR(tax)} />
                <div className="flex justify-between border-t pt-2">
                  <span className="font-display text-base font-semibold">Total</span>
                  <span className="font-display text-2xl font-bold">{formatINR(total)}</span>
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
                  <Check className="mr-2 h-4 w-4" /> Charge {formatINR(total)}
                </Button>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>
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
