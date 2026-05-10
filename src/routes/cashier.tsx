import { createFileRoute, useRouterState } from "@tanstack/react-router";
import { useState, useMemo, useEffect } from "react";
import { motion } from "framer-motion";
import { RoleGuard } from "@/components/role-guard";
import { DashboardLayout, type NavItem } from "@/components/dashboard-layout";
import { PageHeader } from "@/components/kpi-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Loader2 } from "lucide-react";
import {
  Receipt,
  CreditCard,
  Banknote,
  Smartphone,
  Printer,
  Check,
  ListOrdered,
  History,
  Utensils,
} from "lucide-react";
import { formatINR, shortId } from "@/lib/utils";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { getOrders, createPayment, getRestaurantById } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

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
  { title: "Tables", url: "/cashier?section=tables", icon: Utensils },
  { title: "Closed", url: "/cashier?section=closed", icon: ListOrdered },
  { title: "History", url: "/cashier?section=history", icon: History },
];

type Method = "cash" | "card" | "upi";
type Section = "open" | "tables" | "closed" | "history";
type CashierOrder = {
  id: string;
  table: number;
  waiter: string;
  status: string;
  placedAt: string;
  items: Array<{ name: string; qty: number; price: number }>;
};
type BackendOrder = {
  _id?: string;
  id?: string;
  tableNumber?: number;
  createdBy?: string | { name?: string };
  status?: string;
  createdAt?: string;
  items?: BackendOrderItem[];
};
type BackendOrderItem = {
  name?: string;
  menuItemId?: string | { name?: string };
  quantity?: number;
  qty?: number;
  price?: number;
};
type CombinedBillItem = { name: string; price: number; qty: number; orders: string[] };
type RestaurantInfo = {
  name: string;
  location?: string;
  phone?: string;
  gstNumber?: string;
  gstPercentage?: number;
  maxTables?: number;
};
const billableStatuses = ["SERVED"];
const buildTables = (count: number) =>
  Array.from({ length: Math.max(1, count) }, (_, i) => ({
    id: `t${i + 1}`,
    number: i + 1,
    seats: [2, 4, 4, 6][i % 4],
  }));

function getSection(search: Record<string, string>): Section {
  const value = search.section as Section | undefined;
  return value ?? "open";
}

function isOpenOrder(status: unknown) {
  const normalized = typeof status === "string" ? status.toLowerCase() : "";
  return normalized !== "completed" && normalized !== "billed" && normalized !== "cancelled";
}

function getOrderItemName(item: BackendOrderItem) {
  if (item.name) return item.name;
  if (typeof item.menuItemId === "object" && item.menuItemId?.name) return item.menuItemId.name;
  return "";
}

function getTaxedAmount(amount: number, gstPercentage = 5) {
  return Math.round(amount * (1 + gstPercentage / 100));
}

function CashierDashboard() {
  const { search } = useRouterState({ select: (r) => r.location });
  const { user } = useAuth();
  const section = getSection(search);
  const [selectedOrders, setSelectedOrders] = useState<string[]>([]);
  const [method, setMethod] = useState<Method>("upi");
  const [ordersData, setOrdersData] = useState<CashierOrder[]>([]);
  const [restaurantInfo, setRestaurantInfo] = useState<RestaurantInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [discount, setDiscount] = useState(0);

  // Load orders from backend
  useEffect(() => {
    const loadOrders = async () => {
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

      setLoading(true);
      try {
        const [ordersRes, restaurantRes] = await Promise.all([
          getOrders(restaurantId),
          getRestaurantById(restaurantId),
        ]);
        const restaurant = restaurantRes.data as Partial<RestaurantInfo> | undefined;
        setRestaurantInfo({
          name: restaurant?.name || "Restaurant",
          location: restaurant?.location || "",
          phone: restaurant?.phone || "",
          gstNumber: restaurant?.gstNumber || "",
          gstPercentage: Number(restaurant?.gstPercentage ?? 5),
          maxTables: restaurant?.maxTables || 20,
        });
        // Keep every order locally for closed/history, but only served orders can stay selected.
        const formattedOrders = ((ordersRes.data || []) as BackendOrder[])
          .map((o) => ({
            id: String(o._id || o.id || ""),
            table: o.tableNumber || 0,
            waiter:
              typeof o.createdBy === "object" && o.createdBy
                ? o.createdBy.name
                : typeof o.createdBy === "string"
                  ? o.createdBy
                  : "Unknown",
            status: o.status || "PENDING",
            placedAt: o.createdAt ? new Date(o.createdAt).toLocaleString() : "Unknown",
            items: (o.items || [])
              .map((item) => ({
                name: getOrderItemName(item),
                qty: item.quantity || item.qty || 1,
                price: item.price || 0,
              }))
              .filter((item) => item.name),
          }))
          .filter((o: CashierOrder) => o.id);
        setOrdersData(formattedOrders);
        const openOrderIds = new Set(
          formattedOrders
            .filter((o: CashierOrder) => billableStatuses.includes((o.status || "").toUpperCase()))
            .map((o: CashierOrder) => o.id),
        );
        setSelectedOrders((current) => current.filter((id) => openOrderIds.has(id)));
      } catch (error) {
        console.error("Failed to load orders:", error);
        toast.error("Failed to load orders");
      } finally {
        setLoading(false);
      }
    };

    loadOrders();
  }, [user?.restaurantId]);

  // Calculate combined order details
  const combinedOrder = useMemo(() => {
    const selectedOrderData = ordersData.filter((o) => selectedOrders.includes(o.id));
    const allItems = selectedOrderData.flatMap((o) =>
      o.items.map((item) => ({ ...item, orderId: o.id, table: o.table, waiter: o.waiter })),
    );

    // Group items by name and combine quantities
    const itemMap = new Map<string, CombinedBillItem>();
    allItems.forEach((item) => {
      const key = item.name;
      if (itemMap.has(key)) {
        const existing = itemMap.get(key)!;
        existing.qty += item.qty;
        existing.orders.push(item.orderId);
      } else {
        itemMap.set(key, {
          name: item.name,
          price: item.price,
          qty: item.qty,
          orders: [item.orderId],
        });
      }
    });

    const combinedItems = Array.from(itemMap.values());
    const subtotal = combinedItems.reduce((s, i) => s + i.price * i.qty, 0);
    const safeDiscount = Math.min(Math.max(discount || 0, 0), subtotal);
    const gstPercentage = restaurantInfo?.gstPercentage ?? 5;
    const tax = Math.round((subtotal * gstPercentage) / 100);
    const total = subtotal + tax - safeDiscount;

    return {
      ids: selectedOrders,
      items: combinedItems,
      subtotal,
      tax,
      gstPercentage,
      discount: safeDiscount,
      total,
      tables: [...new Set(selectedOrderData.map((o) => o.table))],
      waiters: [...new Set(selectedOrderData.map((o) => o.waiter))],
    };
  }, [selectedOrders, ordersData, discount, restaurantInfo?.gstPercentage]);
  const tables = useMemo(
    () =>
      buildTables(restaurantInfo?.maxTables || 20).map((table) => {
        const openOrders = ordersData.filter(
          (order) => Number(order.table) === table.number && isOpenOrder(order.status),
        );
        const total = openOrders.reduce(
          (sum, order) =>
            sum + order.items.reduce((orderSum, item) => orderSum + item.price * item.qty, 0),
          0,
        );

        return {
          ...table,
          status: openOrders.length > 0 ? "occupied" : "available",
          openBills: openOrders.length,
          billTotal: Math.round(total * 1.05),
        };
      }),
    [ordersData, restaurantInfo?.maxTables],
  );
  const tableCounts = useMemo(
    () => ({
      occupied: tables.filter((table) => table.status === "occupied").length,
      available: tables.filter((table) => table.status === "available").length,
    }),
    [tables],
  );

  const charge = async () => {
    const selectedOrderId = selectedOrders[0];
    if (!selectedOrderId) return;

    const selectedOrder = ordersData.find((o) => o.id === selectedOrderId);
    if (!selectedOrder || !billableStatuses.includes((selectedOrder.status || "").toUpperCase())) {
      toast.error("This bill can be cleared only after the waiter serves the ready items");
      return;
    }

    try {
      const paymentMethod =
        method === "cash" ? "CASH" : method === "card" ? "CARD" : "DIGITAL_WALLET";
      const response = await createPayment({
        orderId: selectedOrderId,
        subtotal: combinedOrder.subtotal,
        discount: combinedOrder.discount,
        paymentMethod,
      });
      const payment = response.data as { receiptNumber?: string; totalAmount?: number };

      toast.success(
        `${payment.receiptNumber || `Bill #${shortId(selectedOrderId)}`} settled via ${method.toUpperCase()} — ${formatINR(payment.totalAmount || combinedOrder.total)}`,
      );

      setOrdersData((current) =>
        current.map((o) => (o.id === selectedOrderId ? { ...o, status: "COMPLETED" } : o)),
      );

      setSelectedOrders([]);
      setDiscount(0);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to settle bill");
    }
  };

  const selectOrder = (orderId: string) => {
    setSelectedOrders([orderId]);
  };

  const generatePDF = () => {
    const orderIds = selectedOrders.map(shortId).join(", ");
    const now = new Date();
    const dateStr = now.toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
    const timeStr = now.toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });

    const halfGstPercentage = combinedOrder.gstPercentage / 2;
    const cgst = (combinedOrder.subtotal * halfGstPercentage) / 100;
    const sgst = (combinedOrder.subtotal * halfGstPercentage) / 100;
    const exactTotal = combinedOrder.subtotal + cgst + sgst - combinedOrder.discount;
    const roundedTotal = Math.round(exactTotal);
    const restaurantName = restaurantInfo?.name || "Restaurant";
    const restaurantLocation = restaurantInfo?.location || "";
    const restaurantPhone = restaurantInfo?.phone || "";
    const restaurantGst = restaurantInfo?.gstNumber || "";

    const printContent = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>Bill #${orderIds}</title>
          <style>
            @page { margin: 0; size: 80mm auto; }
            body { 
              font-family: 'Courier New', Courier, monospace; 
              font-size: 13px; 
              margin: 0; 
              padding: 15px; 
              width: 80mm; 
              color: black;
              background: white;
            }
            .center { text-align: center; }
            .bold { font-weight: bold; }
            .header-text { font-size: 18px; margin: 0; font-weight: bold; }
            .sub-text { font-size: 12px; margin: 3px 0; }
            .title { font-size: 14px; font-weight: bold; margin: 15px 0 10px 0; }
            .divider { border-bottom: 1px dashed black; margin: 8px 0; }
            .grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 4px; font-size: 12px; margin-bottom: 8px; }
            table { width: 100%; border-collapse: collapse; font-size: 12px; margin-bottom: 8px; }
            th { text-align: left; padding-bottom: 4px; font-weight: normal; }
            th.right, td.right { text-align: right; }
            th.center, td.center { text-align: center; }
            td { padding: 4px 0; vertical-align: top; }
            .totals-grid { display: grid; grid-template-columns: 1fr 80px; gap: 4px 10px; padding-left: 30%; font-size: 12px;}
            .grand-total { font-weight: bold; font-size: 13px; }
          </style>
        </head>
        <body>
          <div class="center">
            <h2 class="header-text">${restaurantName}</h2>
            ${restaurantLocation ? `<p class="sub-text">${restaurantLocation}</p>` : ""}
            ${restaurantPhone ? `<p class="sub-text">Phone : ${restaurantPhone}</p>` : ""}
            ${restaurantGst ? `<p class="sub-text">GSTIN : ${restaurantGst}</p>` : ""}
            <p class="title">RESTAURANT BILL</p>
          </div>
          
          <div class="grid-2">
            <div>Bill No. : ${orderIds}</div>
            <div>Date : ${dateStr}</div>
            <div>Table No. : ${combinedOrder.tables.join(", ")}</div>
            <div>Time : ${timeStr}</div>
            <div>Cashier : ${user?.name || "Cashier"}</div>
            <div>Guests : -</div>
          </div>
          
          <div class="divider"></div>
          
          <table>
            <thead>
              <tr>
                <th style="width:12%">S.No.</th>
                <th style="width:40%">Item Name</th>
                <th class="center" style="width:12%">Qty.</th>
                <th class="right" style="width:18%">Rate</th>
                <th class="right" style="width:18%">Amount</th>
              </tr>
            </thead>
            <tbody>
              <tr><td colspan="5"><div class="divider" style="margin:2px 0;"></div></td></tr>
              ${combinedOrder.items
                .map(
                  (it: CombinedBillItem, index: number) => `
                <tr>
                  <td>${index + 1}</td>
                  <td>${it.name}</td>
                  <td class="center">${it.qty}</td>
                  <td class="right">${it.price.toFixed(2)}</td>
                  <td class="right">${(it.price * it.qty).toFixed(2)}</td>
                </tr>
              `,
                )
                .join("")}
              <tr><td colspan="5"><div class="divider" style="margin:2px 0;"></div></td></tr>
            </tbody>
          </table>
          
          <div class="totals-grid">
            <div style="text-align:right">Sub Total :</div>
            <div style="text-align:right">${combinedOrder.subtotal.toFixed(2)}</div>
            
            <div style="text-align:right">CGST (${halfGstPercentage.toFixed(2)}%) :</div>
            <div style="text-align:right">${cgst.toFixed(2)}</div>
            
            <div style="text-align:right">SGST (${halfGstPercentage.toFixed(2)}%) :</div>
            <div style="text-align:right">${sgst.toFixed(2)}</div>

            <div style="text-align:right">Discount :</div>
            <div style="text-align:right">-${combinedOrder.discount.toFixed(2)}</div>
          </div>
          
          <div class="divider"></div>
          
          <div class="totals-grid grand-total">
            <div style="text-align:right">Grand Total :</div>
            <div style="text-align:right">${exactTotal.toFixed(2)}</div>
            
            <div style="text-align:right; font-weight:normal">(Rounded Off)</div>
            <div style="text-align:right; font-weight:normal">${roundedTotal.toFixed(2)}</div>
          </div>
          
          <div class="divider"></div>
          
          <div class="center" style="margin-top: 15px;">
            <p class="sub-text">Thank You, Visit Again!</p>
            <p class="sub-text">We Value Your Feedback</p>
            <p style="font-size: 16px; margin-top: 8px;">★ ★ ★ ★ ★</p>
          </div>
        </body>
      </html>
    `;

    const printWindow = window.open("", "_blank", "width=400,height=600");
    if (printWindow) {
      printWindow.document.open();
      printWindow.document.write(printContent);
      printWindow.document.close();
      printWindow.focus();
      setTimeout(() => {
        printWindow.print();
        printWindow.close();
      }, 250);
      toast.success("Bill printed successfully!");
    } else {
      toast.error("Please allow popups to print bills");
    }
  };

  const sectionTitles = {
    open: "Open Bills",
    tables: "Tables",
    closed: "Closed Bills",
    history: "Payment History",
  };

  const sectionSubtitles = {
    open: "Pick an order to generate the invoice.",
    tables: "See which tables are occupied or available.",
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
                Served bills
                {selectedOrders.length > 0 && <Badge variant="secondary">1 selected</Badge>}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {ordersData.filter((o) => billableStatuses.includes((o.status || "").toUpperCase()))
                .length === 0 ? (
                <p className="text-sm text-muted-foreground">No served orders ready for billing</p>
              ) : (
                ordersData
                  .filter((o) => billableStatuses.includes((o.status || "").toUpperCase()))
                  .map((o) => {
                    const t = o.items.reduce((s, i) => s + i.price * i.qty, 0);
                    const isSelected = selectedOrders.includes(o.id);
                    return (
                      <button
                        key={o.id}
                        type="button"
                        onClick={() => selectOrder(o.id)}
                        className={cn(
                          "w-full rounded-lg border-2 p-3 text-left transition-all",
                          isSelected
                            ? "border-primary bg-accent shadow-soft"
                            : "border-border hover:border-primary/40",
                        )}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-display font-semibold">Table {o.table}</span>
                          <div className="flex items-center gap-2">
                            <Badge variant="secondary">#{shortId(o.id)}</Badge>
                            {isSelected && <Check className="h-4 w-4 text-primary" />}
                          </div>
                        </div>
                        <p className="mt-1 text-xs text-muted-foreground">
                          Server: {o.waiter} · {o.items.length} items
                        </p>
                        <p className="mt-1 font-display text-base font-bold">
                          {formatINR(getTaxedAmount(t, restaurantInfo?.gstPercentage))}
                        </p>
                      </button>
                    );
                  })
              )}
            </CardContent>
          </Card>

          {/* Bill view */}
          {selectedOrders.length > 0 && (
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
                        Invoice #{shortId(selectedOrders[0])}
                      </h2>
                      <p className="text-sm text-muted-foreground">
                        Table {combinedOrder.tables[0]} · Server {combinedOrder.waiters[0]}
                      </p>
                      {restaurantInfo?.gstNumber && (
                        <p className="mt-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                          GSTIN: {restaurantInfo.gstNumber}
                        </p>
                      )}
                    </div>
                    <Button variant="outline" size="sm" onClick={generatePDF}>
                      <Printer className="mr-2 h-4 w-4" />
                      Print
                    </Button>
                  </div>

                  <div className="space-y-2">
                    <div className="grid grid-cols-12 border-b pb-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                      <span className="col-span-6">Item</span>
                      <span className="col-span-2 text-center">Qty</span>
                      <span className="col-span-2 text-right">Price</span>
                      <span className="col-span-2 text-right">Total</span>
                    </div>
                    {combinedOrder.items.map(
                      (it: { name: string; qty: number; price: number }, i: number) => (
                        <div key={i} className="grid grid-cols-12 border-b py-2 text-sm">
                          <span className="col-span-6 font-medium">{it.name}</span>
                          <span className="col-span-2 text-center">{it.qty}</span>
                          <span className="col-span-2 text-right">{formatINR(it.price)}</span>
                          <span className="col-span-2 text-right font-semibold">
                            {formatINR(it.price * it.qty)}
                          </span>
                        </div>
                      ),
                    )}
                  </div>

                  <div className="ml-auto mt-6 max-w-xs space-y-2">
                    <Row label="Subtotal" value={formatINR(combinedOrder.subtotal)} />
                    <Row
                      label={`Tax (${combinedOrder.gstPercentage}%)`}
                      value={formatINR(combinedOrder.tax)}
                    />
                    <div className="space-y-1">
                      <label className="text-sm text-muted-foreground" htmlFor="discount">
                        Discount
                      </label>
                      <Input
                        id="discount"
                        type="number"
                        min={0}
                        max={combinedOrder.subtotal}
                        value={discount}
                        onChange={(event) => setDiscount(Number(event.target.value) || 0)}
                      />
                    </div>
                    {combinedOrder.discount > 0 && (
                      <Row label="Discount" value={`-${formatINR(combinedOrder.discount)}`} />
                    )}
                    <div className="flex justify-between border-t pt-2">
                      <span className="font-display text-base font-semibold">Total</span>
                      <span className="font-display text-2xl font-bold">
                        {formatINR(combinedOrder.total)}
                      </span>
                    </div>
                  </div>

                  <div className="mt-8 border-t pt-6">
                    <p className="mb-3 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                      Payment method
                    </p>
                    <div className="grid gap-2 sm:grid-cols-3">
                      <PayBtn
                        icon={Banknote}
                        label="Cash"
                        active={method === "cash"}
                        onClick={() => setMethod("cash")}
                      />
                      <PayBtn
                        icon={Smartphone}
                        label="UPI"
                        active={method === "upi"}
                        onClick={() => setMethod("upi")}
                      />
                      <PayBtn
                        icon={CreditCard}
                        label="Card"
                        active={method === "card"}
                        onClick={() => setMethod("card")}
                      />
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

      {section === "tables" && (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Card className="border-warning/40 bg-warning/10">
              <CardContent className="flex items-center justify-between p-4">
                <span className="text-sm font-medium">Occupied Tables</span>
                <span className="font-display text-2xl font-bold">{tableCounts.occupied}</span>
              </CardContent>
            </Card>
            <Card className="border-success/40 bg-success/10">
              <CardContent className="flex items-center justify-between p-4">
                <span className="text-sm font-medium">Available Tables</span>
                <span className="font-display text-2xl font-bold">{tableCounts.available}</span>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardContent className="p-6">
              <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-5 xl:grid-cols-8">
                {tables.map((table) => (
                  <div
                    key={table.id}
                    className={cn(
                      "flex min-h-28 flex-col items-center justify-center rounded-lg border-2 p-4 text-center transition-all",
                      table.status === "occupied"
                        ? "border-warning/40 bg-warning/10"
                        : "border-success/40 bg-success/10",
                    )}
                  >
                    <p className="font-display text-xl font-semibold">T{table.number}</p>
                    <p className="text-xs text-muted-foreground">{table.seats} seats</p>
                    <Badge
                      variant={table.status === "available" ? "default" : "secondary"}
                      className="mt-2 capitalize"
                    >
                      {table.status}
                    </Badge>
                    {table.openBills > 0 && (
                      <p className="mt-2 text-xs text-muted-foreground">
                        {table.openBills} open · {formatINR(table.billTotal)}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {section === "closed" && (
        <div className="space-y-4">
          <Card>
            <CardContent className="p-6">
              <div className="space-y-3">
                {ordersData
                  .filter((o) => ["COMPLETED", "BILLED"].includes((o.status || "").toUpperCase()))
                  .map((order) => {
                    const t = order.items.reduce((s, i) => s + i.price * i.qty, 0);
                    return (
                      <div
                        key={order.id}
                        className="flex items-center justify-between rounded-lg border p-4"
                      >
                        <div>
                          <p className="font-semibold">Invoice #{shortId(order.id)}</p>
                          <p className="text-sm text-muted-foreground">
                            Table {order.table} · Server {order.waiter}
                          </p>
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
                {ordersData
                  .filter((o) => ["COMPLETED", "BILLED"].includes((o.status || "").toUpperCase()))
                  .map((order) => {
                    const t = order.items.reduce((s, i) => s + i.price * i.qty, 0);
                    return (
                      <div
                        key={order.id}
                        className="flex items-center justify-between rounded-lg border p-4"
                      >
                        <div>
                          <p className="font-semibold">Order #{shortId(order.id)}</p>
                          <p className="text-sm text-muted-foreground">
                            {order.placedAt} · {order.items.length} items
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="font-semibold">{formatINR(Math.round(t * 1.05))}</p>
                          <Badge variant="secondary">Paid</Badge>
                        </div>
                      </div>
                    );
                  })}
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

function PayBtn({
  icon: Icon,
  label,
  active,
  onClick,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "flex flex-col items-center gap-2 rounded-xl border-2 p-4 transition-all hover:scale-[1.02]",
        active ? "border-primary bg-accent shadow-soft" : "border-border hover:border-primary/40",
      )}
    >
      <Icon className={cn("h-6 w-6", active ? "text-primary" : "text-muted-foreground")} />
      <span className={cn("text-sm font-medium", active && "text-primary")}>{label}</span>
    </button>
  );
}
