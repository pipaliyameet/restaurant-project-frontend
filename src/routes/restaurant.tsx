import { createFileRoute, useRouterState } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { RoleGuard } from "@/components/role-guard";
import { DashboardLayout, type NavItem } from "@/components/dashboard-layout";
import { KpiCard, PageHeader } from "@/components/kpi-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from "recharts";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  LayoutDashboard,
  UtensilsCrossed,
  ListOrdered,
  ReceiptText,
  Users,
  FileBarChart,
  ShoppingBag,
  DollarSign,
  Star,
  Plus,
  Edit,
  Trash2,
  Eye,
  EyeOff,
  Settings,
} from "lucide-react";
import {
  authFetch,
  getMenuItems,
  getOrders,
  getRestaurantById,
  updateRestaurant,
  getUsersByRestaurant,
  createMenuItem,
  updateMenuItem,
  deleteMenuItem,
  adminCreateUser,
  deleteUser,
  updateUser,
  getPayments,
  refundPayment,
} from "@/lib/api";
import { useAuth, type AppRole } from "@/lib/auth-context";
import { formatINR } from "@/lib/utils";

export const Route = createFileRoute("/restaurant")({
  head: () => ({ meta: [{ title: "Restaurant Admin — Servia" }] }),
  component: () => (
    <RoleGuard allow="restaurant_admin">
      <RestaurantDashboard />
    </RoleGuard>
  ),
});

const navItems: NavItem[] = [
  { title: "Dashboard", url: "/restaurant?section=dashboard", icon: LayoutDashboard },
  { title: "Menu", url: "/restaurant?section=menu", icon: UtensilsCrossed },
  { title: "Orders", url: "/restaurant?section=orders", icon: ListOrdered },
  { title: "Bills", url: "/restaurant?section=bills", icon: ReceiptText },
  { title: "Staff", url: "/restaurant?section=staff", icon: Users },
  { title: "Reports", url: "/restaurant?section=reports", icon: FileBarChart },
  { title: "Settings", url: "/restaurant?section=settings", icon: Settings },
];

type Section = "dashboard" | "menu" | "orders" | "bills" | "staff" | "reports" | "settings";
type RestaurantOrderItem = {
  name: string;
  qty: number;
  price?: number;
};
type RestaurantOrder = {
  id: string;
  table: number;
  status: string;
  paymentStatus?: string;
  placedAt: string;
  createdAt?: string;
  completedAt?: string;
  totalAmount?: number;
  server?: string;
  items: RestaurantOrderItem[];
};
type RestaurantPayment = {
  id: string;
  receiptNumber?: string;
  orderId: string;
  table: number;
  server: string;
  paymentMethod: string;
  paidAt?: string;
  subtotal: number;
  gstAmount: number;
  discount: number;
  totalAmount: number;
  status: string;
};
type MenuListItem = {
  id: string;
  _id?: string;
  name: string;
  price: number;
  category: string;
  image?: string;
  description?: string;
  isAvailable?: boolean;
  available: boolean;
};
type StaffMember = {
  id: string;
  _id?: string;
  name: string;
  email: string;
  role: string;
  phone?: string;
  shift?: string;
};
type BackendMenuListItem = Omit<MenuListItem, "id" | "available"> & {
  id?: string;
  _id?: string;
};
type BackendRestaurantOrder = Omit<RestaurantOrder, "id" | "table" | "placedAt" | "items"> & {
  id?: string;
  _id?: string;
  tableNumber?: number;
  table?: number;
  createdBy?: string | { name?: string };
  items?: Array<RestaurantOrderItem & BackendOrderItemLike & { quantity?: number }>;
  placedAt?: string;
};
type BackendStaffMember = Omit<StaffMember, "id"> & { id?: string; _id?: string };
type BackendPayment = Omit<RestaurantPayment, "id" | "orderId" | "table" | "server"> & {
  id?: string;
  _id?: string;
  orderId?:
    | string
    | {
        id?: string;
        _id?: string;
        tableNumber?: number;
        createdBy?: { name?: string } | string;
      };
  createdAt?: string;
};
type RestaurantInfo = {
  id: string;
  name: string;
  gstPercentage: number;
  gstNumber: string;
};

type BackendOrderItemLike = {
  name?: string;
  menuItemId?: string | { name?: string };
};

function getOrderItemName(item: BackendOrderItemLike) {
  if (item.name) return item.name;
  if (typeof item.menuItemId === "object" && item.menuItemId?.name) return item.menuItemId.name;
  return "";
}

function getSection(search: Record<string, string>): Section {
  const value = search.section as Section | undefined;
  return value ?? "dashboard";
}

const isCompletedOrder = (order: RestaurantOrder) =>
  ["completed", "billed"].includes((order.status || "").toLowerCase());

const getOrderSubtotal = (order: RestaurantOrder) =>
  order.items.reduce((sum, item) => sum + (item.price || 0) * (item.qty || 1), 0);

const getOrderTotal = (order: RestaurantOrder, gstPercentage = 5) =>
  order.totalAmount && order.totalAmount > 0
    ? order.totalAmount
    : Math.round(getOrderSubtotal(order) * (1 + gstPercentage / 100));

const isToday = (dateValue?: string) => {
  if (!dateValue) return false;
  const date = new Date(dateValue);
  const today = new Date();
  return (
    date.getFullYear() === today.getFullYear() &&
    date.getMonth() === today.getMonth() &&
    date.getDate() === today.getDate()
  );
};

function RestaurantDashboard() {
  const { search } = useRouterState({ select: (r) => r.location });
  const { user } = useAuth();
  const section = useMemo(() => getSection(search), [search]);
  const [menuList, setMenuList] = useState<MenuListItem[]>([]);
  const [team, setTeam] = useState<StaffMember[]>([]);
  const [orders, setOrders] = useState<RestaurantOrder[]>([]);
  const [payments, setPayments] = useState<RestaurantPayment[]>([]);
  const [restaurantInfo, setRestaurantInfo] = useState<RestaurantInfo | null>(null);
  const [taxForm, setTaxForm] = useState({ gstPercentage: "5", gstNumber: "" });
  const [savingTax, setSavingTax] = useState(false);
  const [menuSearch, setMenuSearch] = useState("");
  const [orderFilter, setOrderFilter] = useState<"All" | "pending" | "preparing" | "ready">("All");
  const [loading, setLoading] = useState(true);
  const [isMenuDialogOpen, setIsMenuDialogOpen] = useState(false);
  const [menuForm, setMenuForm] = useState({
    name: "",
    price: "",
    category: "MAIN_COURSE",
    image: "",
    description: "",
  });
  const [isStaffDialogOpen, setIsStaffDialogOpen] = useState(false);
  const [staffForm, setStaffForm] = useState({
    name: "",
    email: "",
    password: "",
    role: "waiter",
    phone: "",
    shift: "Morning",
  });
  const [showStaffPassword, setShowStaffPassword] = useState(false);
  const [staffToDelete, setStaffToDelete] = useState<string | null>(null);
  const [editingMenuId, setEditingMenuId] = useState<string | null>(null);
  const [editingStaffId, setEditingStaffId] = useState<string | null>(null);
  const [refundTarget, setRefundTarget] = useState<string | null>(null);
  const [refundReason, setRefundReason] = useState("");

  useEffect(() => {
    const restaurantId =
      user?.restaurantId && typeof user.restaurantId === "string"
        ? user.restaurantId
        : typeof user?.restaurantId === "object" && user?.restaurantId !== null
          ? (user.restaurantId as { id?: string; _id?: string }).id ||
            (user.restaurantId as { id?: string; _id?: string })._id
          : null;

    if (!restaurantId) {
      setLoading(false);
      return;
    }

    const loadRestaurantData = async () => {
      setLoading(true);
      try {
        const [menuResponse, ordersResponse, staffResponse, paymentsResponse, restaurantResponse] =
          await Promise.all([
            getMenuItems(restaurantId, 1, 1000),
            getOrders(restaurantId, 1, 1000),
            getUsersByRestaurant(restaurantId),
            getPayments(restaurantId, 1, 1000),
            getRestaurantById(restaurantId),
          ]);
        const restaurant = restaurantResponse.data as Partial<RestaurantInfo> | undefined;
        const gstPercentage = Number(restaurant?.gstPercentage ?? 5);
        const gstNumber = restaurant?.gstNumber || "";

        setRestaurantInfo({
          id: restaurantId,
          name: restaurant?.name || "Restaurant",
          gstPercentage,
          gstNumber,
        });
        setTaxForm({
          gstPercentage: String(gstPercentage),
          gstNumber,
        });

        setMenuList(
          ((menuResponse.data ?? []) as BackendMenuListItem[]).map((item) => ({
            ...item,
            id: item._id || item.id,
            available: item.isAvailable ?? true,
          })),
        );
        setOrders(
          ((ordersResponse.data ?? []) as BackendRestaurantOrder[]).map((o) => ({
            ...o,
            id: o._id || o.id,
            table: o.tableNumber || o.table || 0,
            status: (o.status || "pending").toLowerCase(),
            paymentStatus: o.paymentStatus || "PENDING",
            placedAt: o.createdAt
              ? new Date(o.createdAt).toLocaleString()
              : o.placedAt || "Unknown",
            createdAt: o.createdAt,
            completedAt: o.completedAt,
            totalAmount: o.totalAmount || 0,
            server:
              typeof o.createdBy === "object" && o.createdBy
                ? o.createdBy.name
                : typeof o.createdBy === "string"
                  ? o.createdBy
                  : "Unknown",
            items: (o.items || [])
              .map((item) => ({
                ...item,
                name: getOrderItemName(item),
                qty: item.quantity || item.qty || 1,
                price: item.price || 0,
              }))
              .filter((item) => item.name),
          })),
        );
        setTeam(
          ((staffResponse.data ?? []) as BackendStaffMember[]).map((member) => ({
            ...member,
            id: member._id || member.id,
          })),
        );
        setPayments(
          ((paymentsResponse.data ?? []) as BackendPayment[]).map((payment) => {
            const order =
              payment.orderId && typeof payment.orderId === "object" ? payment.orderId : undefined;
            const server =
              typeof order?.createdBy === "object" && order.createdBy
                ? order.createdBy.name
                : "Unknown";

            return {
              id: payment._id || payment.id,
              receiptNumber: payment.receiptNumber,
              orderId:
                typeof payment.orderId === "string"
                  ? payment.orderId
                  : order?._id || order?.id || "",
              table: order?.tableNumber || 0,
              server,
              paymentMethod: payment.paymentMethod || "UNKNOWN",
              paidAt: payment.paidAt || payment.createdAt,
              subtotal: payment.subtotal || 0,
              gstAmount: payment.gstAmount || 0,
              discount: payment.discount || 0,
              totalAmount: payment.totalAmount || 0,
              status: payment.status || "COMPLETED",
            };
          }),
        );
      } catch (error) {
        console.error("Failed to load restaurant data:", error);
        toast.error("Failed to load restaurant data");
      } finally {
        setLoading(false);
      }
    };

    loadRestaurantData();
  }, [user?.restaurantId]);

  const sectionMeta: Record<Section, { title: string; subtitle: string; actionLabel?: string }> = {
    dashboard: {
      title: "Restaurant Dashboard",
      subtitle: "Today's performance, menu and team at a glance.",
    },
    menu: {
      title: "Menu Management",
      subtitle: "Update item availability, pricing and category organization.",
    },
    orders: {
      title: "Kitchen Orders",
      subtitle: "Track active orders, status updates and delivery timing.",
    },
    bills: {
      title: "Past Bills",
      subtitle: "Review paid bills completed by the cashier.",
    },
    staff: {
      title: "Staff Management",
      subtitle: "Manage your front of house and kitchen team in one place.",
    },
    reports: {
      title: "Performance Reports",
      subtitle: "Review revenue and item popularity for better planning.",
    },
    settings: {
      title: "Restaurant Settings",
      subtitle: "Manage billing tax details used by waiter, cashier and bill receipts.",
    },
  };

  const sectionInfo = sectionMeta[section];

  const filteredMenu = useMemo(
    () =>
      menuList.filter(
        (item) =>
          item.name.toLowerCase().includes(menuSearch.toLowerCase()) ||
          item.category.toLowerCase().includes(menuSearch.toLowerCase()),
      ),
    [menuList, menuSearch],
  );

  const filteredOrders = useMemo(
    () =>
      orderFilter === "All"
        ? orders
        : orders.filter((order) => order.status?.toLowerCase() === orderFilter),
    [orderFilter, orders],
  );
  const todaysOrders = useMemo(() => orders.filter((order) => isToday(order.createdAt)), [orders]);
  const completedOrders = useMemo(() => orders.filter(isCompletedOrder), [orders]);
  const paidBills = useMemo(
    () =>
      payments
        .filter((payment) => payment.status.toLowerCase() === "completed")
        .sort((a, b) => new Date(b.paidAt || 0).getTime() - new Date(a.paidAt || 0).getTime()),
    [payments],
  );
  const revenueToday = useMemo(
    () =>
      paidBills
        .filter((payment) => isToday(payment.paidAt))
        .reduce((sum, p) => sum + p.totalAmount, 0),
    [paidBills],
  );
  const totalRevenue = useMemo(
    () => paidBills.reduce((sum, payment) => sum + payment.totalAmount, 0),
    [paidBills],
  );
  const paidBillsTotal = useMemo(
    () => paidBills.reduce((sum, payment) => sum + payment.totalAmount, 0),
    [paidBills],
  );
  const topSellingItems = useMemo(() => {
    const itemMap = new Map<string, number>();
    completedOrders.forEach((order) => {
      order.items.forEach((item) => {
        itemMap.set(item.name, (itemMap.get(item.name) || 0) + (item.qty || 1));
      });
    });

    return Array.from(itemMap.entries())
      .map(([name, sold]) => ({ name, sold }))
      .sort((a, b) => b.sold - a.sold)
      .slice(0, 5);
  }, [completedOrders]);

  const addMenuItem = () => {
    setEditingMenuId(null);
    setMenuForm({ name: "", price: "", category: "MAIN_COURSE", image: "", description: "" });
    setIsMenuDialogOpen(true);
  };

  const toggleMenuAvailability = async (id: string) => {
    try {
      const item = menuList.find((m) => m.id === id);
      if (!item) return;
      await updateMenuItem(id, { isAvailable: !item.available });
      setMenuList((current) =>
        current.map((item) => (item.id === id ? { ...item, available: !item.available } : item)),
      );
      toast.success("Menu item updated");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to update menu item");
    }
  };

  const editMenuItem = (item: MenuListItem) => {
    setEditingMenuId(item.id);
    setMenuForm({
      name: item.name || "",
      price: item.price ? String(item.price) : "",
      category: item.category || "MAIN_COURSE",
      image: item.image || "",
      description: item.description || "",
    });
    setIsMenuDialogOpen(true);
  };

  const removeMenuItem = async (id: string) => {
    try {
      await deleteMenuItem(id);
      setMenuList((current) => current.filter((item) => item.id !== id));
      toast.success("Menu item deleted");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to delete menu item");
    }
  };

  const addStaffMember = () => {
    setEditingStaffId(null);
    setStaffForm({
      name: "",
      email: "",
      password: "",
      role: "waiter",
      phone: "",
      shift: "Morning",
    });
    setIsStaffDialogOpen(true);
  };

  const editStaffMember = (member: StaffMember) => {
    setEditingStaffId(member.id);
    setStaffForm({
      name: member.name || "",
      email: member.email || "",
      password: "", // Leave empty for edit unless they want to change it
      role: member.role ? member.role.toLowerCase() : "waiter",
      phone: member.phone || "",
      shift: member.shift || "Morning",
    });
    setIsStaffDialogOpen(true);
  };

  const removeStaffMember = (id: string) => {
    setStaffToDelete(id);
  };

  const confirmRemoveStaff = async () => {
    if (!staffToDelete) return;
    try {
      await deleteUser(staffToDelete);
      setTeam((current) => current.filter((member) => member.id !== staffToDelete));
      toast.success("Staff member removed successfully");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to remove staff member");
    } finally {
      setStaffToDelete(null);
    }
  };

  const confirmRefund = async () => {
    if (!refundTarget) return;
    if (!refundReason.trim()) {
      toast.error("Refund reason is required");
      return;
    }

    try {
      await refundPayment(refundTarget, refundReason.trim());
      setPayments((current) =>
        current.map((payment) =>
          payment.id === refundTarget ? { ...payment, status: "REFUNDED" } : payment,
        ),
      );
      toast.success("Payment refunded");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to refund payment");
    } finally {
      setRefundTarget(null);
      setRefundReason("");
    }
  };

  const saveTaxSettings = async () => {
    if (!restaurantInfo?.id) {
      toast.error("Restaurant details are still loading");
      return;
    }

    const gstPercentage = Number(taxForm.gstPercentage);
    if (!Number.isFinite(gstPercentage) || gstPercentage < 0 || gstPercentage > 100) {
      toast.error("GST percentage must be between 0 and 100");
      return;
    }

    setSavingTax(true);
    try {
      const response = await updateRestaurant(restaurantInfo.id, {
        gstPercentage,
        gstNumber: taxForm.gstNumber.trim().toUpperCase(),
      });
      const updated = response.data as Partial<RestaurantInfo> | undefined;
      const nextGstPercentage = Number(updated?.gstPercentage ?? gstPercentage);
      const nextGstNumber = updated?.gstNumber || taxForm.gstNumber.trim().toUpperCase();

      setRestaurantInfo((current) =>
        current
          ? {
              ...current,
              gstPercentage: nextGstPercentage,
              gstNumber: nextGstNumber,
            }
          : current,
      );
      setTaxForm({
        gstPercentage: String(nextGstPercentage),
        gstNumber: nextGstNumber,
      });
      toast.success("Tax settings updated");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to update tax settings");
    } finally {
      setSavingTax(false);
    }
  };

  return (
    <DashboardLayout role="restaurant_admin" navItems={navItems} brandLabel="Dosa House">
      <PageHeader title={sectionInfo.title} subtitle={sectionInfo.subtitle} />

      {/* Menu item dialog */}
      <Dialog open={isMenuDialogOpen} onOpenChange={setIsMenuDialogOpen}>
        <DialogContent className="max-w-2xl w-full">
          <DialogHeader>
            <DialogTitle>Add menu item</DialogTitle>
            <DialogDescription>Provide details for the new menu item.</DialogDescription>
          </DialogHeader>

          <div className="grid gap-3 mt-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-sm font-medium">Item name</label>
                <input
                  value={menuForm.name}
                  onChange={(e) => setMenuForm({ ...menuForm, name: e.target.value })}
                  className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                  placeholder="Masala Dosa"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium">Price (₹)</label>
                <input
                  value={menuForm.price}
                  onChange={(e) => setMenuForm({ ...menuForm, price: e.target.value })}
                  type="number"
                  className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                  placeholder="380"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-sm font-medium">Category</label>
                <select
                  value={menuForm.category}
                  onChange={(e) => setMenuForm({ ...menuForm, category: e.target.value })}
                  className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                >
                  <option value="APPETIZER">Appetizer</option>
                  <option value="MAIN_COURSE">Main course</option>
                  <option value="DESSERT">Dessert</option>
                  <option value="BEVERAGE">Beverage</option>
                  <option value="SIDES">Sides</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-medium">Image emoji</label>
                <input
                  value={menuForm.image}
                  onChange={(e) => setMenuForm({ ...menuForm, image: e.target.value })}
                  className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                  placeholder="🍕"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-medium">Description</label>
              <input
                value={menuForm.description}
                onChange={(e) => setMenuForm({ ...menuForm, description: e.target.value })}
                className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                placeholder="Delicious dish..."
              />
            </div>

            <DialogFooter>
              <Button variant="secondary" onClick={() => setIsMenuDialogOpen(false)}>
                Cancel
              </Button>
              <Button
                onClick={async () => {
                  const name = menuForm.name;
                  const price = parseInt(menuForm.price, 10);
                  const category = menuForm.category;
                  const image = menuForm.image;
                  const description = menuForm.description;

                  if (!name || !price || !category || !image) {
                    toast.error("Please fill in Name, Price, Category, and Image");
                    return;
                  }

                  const restaurantId =
                    user?.restaurantId && typeof user.restaurantId === "string"
                      ? user.restaurantId
                      : typeof user?.restaurantId === "object" && user?.restaurantId !== null
                        ? (user.restaurantId as { id?: string; _id?: string }).id ||
                          (user.restaurantId as { id?: string; _id?: string })._id
                        : null;

                  if (!restaurantId) {
                    toast.error("No restaurant assigned to this account");
                    return;
                  }

                  try {
                    if (editingMenuId) {
                      const res = await updateMenuItem(editingMenuId, {
                        name,
                        price,
                        category,
                        image,
                        description,
                      });
                      setMenuList((current) =>
                        current.map((item) =>
                          item.id === editingMenuId ? { ...item, ...res.data } : item,
                        ),
                      );
                      toast.success(`Menu item ${name} updated successfully!`);
                    } else {
                      const res = await createMenuItem({
                        restaurantId,
                        name,
                        price,
                        category,
                        description,
                      });
                      setMenuList((current) => [
                        ...current,
                        {
                          ...res.data,
                          id: res.data._id || res.data.id || `m-${Date.now()}`,
                          name,
                          price,
                          category,
                          image,
                          available: true,
                        },
                      ]);
                      toast.success(`Menu item ${name} added successfully!`);
                    }

                    setIsMenuDialogOpen(false);
                    setMenuForm({
                      name: "",
                      price: "",
                      category: "MAIN_COURSE",
                      image: "",
                      description: "",
                    });
                    setEditingMenuId(null);
                  } catch (error) {
                    toast.error(
                      error instanceof Error ? error.message : "Failed to save menu item",
                    );
                  }
                }}
                className="ml-2"
              >
                {editingMenuId ? "Save changes" : "Add menu item"}
              </Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>

      {/* Staff invite dialog */}
      <Dialog open={isStaffDialogOpen} onOpenChange={setIsStaffDialogOpen}>
        <DialogContent className="max-w-2xl w-full">
          <DialogHeader>
            <DialogTitle>
              {editingStaffId ? "Edit staff member" : "Invite staff member"}
            </DialogTitle>
            <DialogDescription>
              {editingStaffId
                ? "Update the details of this staff member."
                : "Add a new staff member to your restaurant team."}
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-3 mt-3">
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Name</label>
              <input
                value={staffForm.name}
                onChange={(e) => setStaffForm({ ...staffForm, name: e.target.value })}
                className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                placeholder="Staff name"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Email</label>
              <input
                value={staffForm.email}
                onChange={(e) => setStaffForm({ ...staffForm, email: e.target.value })}
                type="email"
                className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                placeholder="staff@restaurant.com"
              />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-sm font-medium">Password</label>
                <div className="relative">
                  <input
                    value={staffForm.password}
                    onChange={(e) => setStaffForm({ ...staffForm, password: e.target.value })}
                    type={showStaffPassword ? "text" : "password"}
                    className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary pr-10"
                    placeholder={editingStaffId ? "Leave blank to keep current" : "Password"}
                  />
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      setShowStaffPassword((prev) => !prev);
                    }}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground focus:outline-none z-10"
                  >
                    {showStaffPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
                {editingStaffId && (
                  <p className="text-[11px] text-muted-foreground mt-1">
                    Leave empty if you don't want to change it.
                  </p>
                )}
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium">Role</label>
                <select
                  value={staffForm.role}
                  onChange={(e) => setStaffForm({ ...staffForm, role: e.target.value })}
                  className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                >
                  <option value="waiter">Waiter</option>
                  <option value="chef">Chef</option>
                  <option value="cashier">Cashier</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-sm font-medium">Phone</label>
                <input
                  value={staffForm.phone}
                  onChange={(e) => setStaffForm({ ...staffForm, phone: e.target.value })}
                  className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                  placeholder="+91 98xxxx"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium">Shift</label>
                <select
                  value={staffForm.shift}
                  onChange={(e) => setStaffForm({ ...staffForm, shift: e.target.value })}
                  className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                >
                  <option value="Morning">Morning</option>
                  <option value="Evening">Evening</option>
                  <option value="Night">Night</option>
                </select>
              </div>
            </div>

            <DialogFooter>
              <Button variant="secondary" onClick={() => setIsStaffDialogOpen(false)}>
                Cancel
              </Button>
              <Button
                onClick={async () => {
                  const { name, email, password, role, phone, shift } = staffForm;
                  if (!name || !email || !role || (!editingStaffId && !password)) {
                    toast.error("Please fill in Name, Email, Password, and Role");
                    return;
                  }

                  const restaurantId =
                    user?.restaurantId && typeof user.restaurantId === "string"
                      ? user.restaurantId
                      : typeof user?.restaurantId === "object" && user?.restaurantId !== null
                        ? (user.restaurantId as { id?: string; _id?: string }).id ||
                          (user.restaurantId as { id?: string; _id?: string })._id
                        : null;

                  if (!restaurantId) {
                    toast.error("No restaurant assigned to this account");
                    return;
                  }

                  try {
                    if (editingStaffId) {
                      const updateData: Partial<StaffMember> & { password?: string } = {
                        name,
                        email,
                        role,
                        phone,
                        shift,
                      };
                      if (password) updateData.password = password; // Only update password if provided

                      const res = await updateUser(editingStaffId, updateData);
                      setTeam((current) =>
                        current.map((member) =>
                          member.id === editingStaffId
                            ? { ...member, ...res.data, role: role.toUpperCase(), shift }
                            : member,
                        ),
                      );
                      toast.success(`Staff member ${name} updated successfully!`);
                    } else {
                      const res = await adminCreateUser({
                        name,
                        email,
                        password,
                        role,
                        restaurantId,
                        shift,
                      });
                      setTeam((current) => [
                        res.data || {
                          id: `s-${Date.now()}`,
                          name,
                          role: role.toUpperCase(),
                          phone,
                          email,
                          shift,
                        },
                        ...current,
                      ]);
                      toast.success(`Staff member ${name} created successfully!`);
                    }

                    setIsStaffDialogOpen(false);
                    setStaffForm({
                      name: "",
                      email: "",
                      password: "",
                      role: "waiter",
                      phone: "",
                      shift: "Morning",
                    });
                    setEditingStaffId(null);
                  } catch (error) {
                    toast.error(
                      error instanceof Error ? error.message : "Failed to save staff member",
                    );
                  }
                }}
                className="ml-2"
              >
                Save
              </Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>

      {/* Staff Delete Confirmation Dialog */}
      <Dialog open={!!staffToDelete} onOpenChange={(open) => !open && setStaffToDelete(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Remove Staff Member</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Are you sure you want to remove this staff member? They will lose access to the system
            immediately. This action cannot be undone.
          </p>
          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={() => setStaffToDelete(null)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={confirmRemoveStaff}>
              Remove
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!refundTarget} onOpenChange={(open) => !open && setRefundTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Refund Payment</DialogTitle>
            <DialogDescription>Enter a reason before refunding this paid bill.</DialogDescription>
          </DialogHeader>
          <Input
            value={refundReason}
            onChange={(event) => setRefundReason(event.target.value)}
            placeholder="Customer returned order item"
          />
          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={() => setRefundTarget(null)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={confirmRefund}>
              Refund
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {section === "dashboard" && (
        <>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <KpiCard
              label="Today's Orders"
              value={String(todaysOrders.length)}
              icon={ShoppingBag}
              delta="From live orders"
              index={0}
            />
            <KpiCard
              label="Revenue Today"
              value={formatINR(revenueToday)}
              icon={DollarSign}
              delta={`${paidBills.length} paid bills`}
              index={1}
            />
            <KpiCard
              label="On Shift"
              value={String(team.length)}
              icon={Users}
              delta="Active staff"
              index={2}
            />
            <KpiCard
              label="Menu Items"
              value={String(menuList.length)}
              icon={Star}
              delta={`${menuList.filter((item) => item.available).length} available`}
              index={3}
            />
          </div>

          <div className="mt-6 grid gap-4 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle className="font-display text-base">Top selling items</CardTitle>
              </CardHeader>
              <CardContent className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={topSellingItems}
                    margin={{ left: -10, right: 8, top: 8, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                    <XAxis
                      dataKey="name"
                      stroke="var(--muted-foreground)"
                      fontSize={11}
                      interval={0}
                    />
                    <YAxis stroke="var(--muted-foreground)" fontSize={11} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "var(--popover)",
                        border: "1px solid var(--border)",
                        borderRadius: 8,
                        fontSize: 12,
                      }}
                      cursor={false}
                    />
                    <Bar
                      dataKey="sold"
                      fill="var(--primary)"
                      radius={[6, 6, 0, 0]}
                      isAnimationActive={false}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="font-display text-base">Staff on shift</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {team.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No staff members found</p>
                ) : (
                  team.slice(0, 5).map((member) => (
                    <div
                      key={member.id}
                      className="flex items-center justify-between rounded-lg border p-3"
                    >
                      <div>
                        <p className="text-sm font-medium">{member.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {member.role} · {member.shift}
                        </p>
                      </div>
                      <Badge variant="secondary">{member.shift}</Badge>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        </>
      )}

      {section === "menu" && (
        <div className="space-y-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="font-display text-base">Add menu item</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-0">
              <div className="space-y-1">
                <p className="text-sm text-muted-foreground">
                  Open a focused form to add a menu item with details and description.
                </p>
              </div>
              <div className="w-full sm:w-48">
                <Button onClick={addMenuItem} className="w-full">
                  Add menu item
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="font-display text-base">Menu items</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex-1">
                  <input
                    value={menuSearch}
                    onChange={(event) => setMenuSearch(event.target.value)}
                    placeholder="Search items or categories"
                    className="w-full rounded-md border px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary"
                  />
                </div>
                <div className="text-sm text-muted-foreground">
                  {filteredMenu.length} items found
                </div>
              </div>

              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Item</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Price</TableHead>
                    <TableHead>Availability</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredMenu.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <span className="text-xl">{item.image}</span>
                          <span className="font-medium">{item.name}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">{item.category}</Badge>
                      </TableCell>
                      <TableCell>{formatINR(item.price)}</TableCell>
                      <TableCell>
                        <Badge variant={item.available ? "default" : "secondary"}>
                          {item.available ? "Available" : "Out of stock"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => toggleMenuAvailability(item.id)}
                        >
                          {item.available ? "Hide" : "Show"}
                        </Button>
                        <Button size="icon" variant="ghost" onClick={() => editMenuItem(item)}>
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button size="icon" variant="ghost" onClick={() => removeMenuItem(item.id)}>
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </div>
      )}

      {section === "orders" && (
        <div className="space-y-4">
          <div className="grid gap-4 md:grid-cols-3">
            <Card>
              <CardHeader>
                <CardTitle className="font-display text-base">Pending</CardTitle>
              </CardHeader>
              <CardContent>
                {orders.filter((order) => order.status === "pending").length}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="font-display text-base">Preparing</CardTitle>
              </CardHeader>
              <CardContent>
                {orders.filter((order) => order.status === "preparing").length}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="font-display text-base">Ready</CardTitle>
              </CardHeader>
              <CardContent>{orders.filter((order) => order.status === "ready").length}</CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle className="font-display text-base">Kitchen queue</CardTitle>
                <p className="text-sm text-muted-foreground">
                  Filter orders by preparation status.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {(["All", "pending", "preparing", "ready"] as const).map((status) => (
                  <Button
                    key={status}
                    size="sm"
                    variant={orderFilter === status ? "default" : "outline"}
                    onClick={() => setOrderFilter(status)}
                  >
                    {status === "All" ? "All" : status.charAt(0).toUpperCase() + status.slice(1)}
                  </Button>
                ))}
              </div>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Order</TableHead>
                    <TableHead>Table</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Placed</TableHead>
                    <TableHead className="text-right">Items</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredOrders.map((order) => (
                    <TableRow key={order.id}>
                      <TableCell className="font-medium">
                        <div className="flex flex-col">
                          <span
                            className="truncate max-w-[200px]"
                            title={order.items.map((i) => i.name).join(", ")}
                          >
                            {order.items.map((i) => i.name).join(", ") || "Empty Order"}
                          </span>
                          <span className="text-xs text-muted-foreground" title={order.id}>
                            #{order.id.slice(-6).toUpperCase()}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell>{order.table}</TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            order.status === "ready"
                              ? "default"
                              : order.status === "preparing"
                                ? "secondary"
                                : "outline"
                          }
                        >
                          {order.status}
                        </Badge>
                      </TableCell>
                      <TableCell>{order.placedAt}</TableCell>
                      <TableCell className="text-right">
                        {order.items.reduce((sum, item) => sum + item.qty, 0)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </div>
      )}

      {section === "bills" && (
        <div className="space-y-4">
          <div className="grid gap-4 md:grid-cols-3">
            <Card>
              <CardHeader>
                <CardTitle className="font-display text-base">Paid Bills</CardTitle>
              </CardHeader>
              <CardContent className="font-display text-2xl font-bold">
                {paidBills.length}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="font-display text-base">Paid Revenue</CardTitle>
              </CardHeader>
              <CardContent className="font-display text-2xl font-bold">
                {formatINR(paidBillsTotal)}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="font-display text-base">Today Paid</CardTitle>
              </CardHeader>
              <CardContent className="font-display text-2xl font-bold">
                {paidBills.filter((payment) => isToday(payment.paidAt)).length}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="font-display text-base">Cashier paid bill history</CardTitle>
            </CardHeader>
            <CardContent>
              {paidBills.length === 0 ? (
                <p className="text-sm text-muted-foreground">No paid bills yet.</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Bill</TableHead>
                      <TableHead>Order</TableHead>
                      <TableHead>Table</TableHead>
                      <TableHead>Server</TableHead>
                      <TableHead>Method</TableHead>
                      <TableHead>Paid At</TableHead>
                      <TableHead className="text-right">Subtotal</TableHead>
                      <TableHead className="text-right">GST</TableHead>
                      <TableHead className="text-right">Discount</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {payments.map((payment) => (
                      <TableRow key={payment.id}>
                        <TableCell>
                          <div className="flex flex-col">
                            <span className="font-medium">
                              {payment.receiptNumber || `#${payment.id.slice(-6).toUpperCase()}`}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell>#{payment.orderId.slice(-6).toUpperCase()}</TableCell>
                        <TableCell>Table {payment.table || "-"}</TableCell>
                        <TableCell>{payment.server || "Unknown"}</TableCell>
                        <TableCell>{payment.paymentMethod.replace("_", " ")}</TableCell>
                        <TableCell>
                          {payment.paidAt ? new Date(payment.paidAt).toLocaleString() : "-"}
                        </TableCell>
                        <TableCell className="text-right">{formatINR(payment.subtotal)}</TableCell>
                        <TableCell className="text-right">{formatINR(payment.gstAmount)}</TableCell>
                        <TableCell className="text-right">{formatINR(payment.discount)}</TableCell>
                        <TableCell className="text-right font-semibold">
                          {formatINR(payment.totalAmount)}
                        </TableCell>
                        <TableCell>
                          <Badge variant={payment.status === "REFUNDED" ? "secondary" : "default"}>
                            {payment.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={payment.status === "REFUNDED"}
                            onClick={() => setRefundTarget(payment.id)}
                          >
                            Refund
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {section === "staff" && (
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="font-display text-base">Add new team member</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-6 pb-6 pt-0">
              <div className="space-y-1">
                <p className="text-sm text-muted-foreground">
                  Open a focused form to invite staff and assign roles.
                </p>
              </div>
              <div className="w-full sm:w-48">
                <Button onClick={addStaffMember} className="w-full">
                  Add staff
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="font-display text-base">Team members</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Shift</TableHead>
                    <TableHead>Contact</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {team.map((member) => (
                    <TableRow key={member.id}>
                      <TableCell className="font-medium">{member.name}</TableCell>
                      <TableCell>
                        <Badge variant="outline">{member.role}</Badge>
                      </TableCell>
                      <TableCell>{member.shift || "Morning"}</TableCell>
                      <TableCell className="text-muted-foreground">{member.phone || "—"}</TableCell>
                      <TableCell className="text-right">
                        <Button size="icon" variant="ghost" onClick={() => editStaffMember(member)}>
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => removeStaffMember(member.id)}
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </div>
      )}

      {section === "reports" && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="font-display text-base">Item popularity</CardTitle>
            </CardHeader>
            <CardContent className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={topSellingItems}
                  margin={{ left: -10, right: 8, top: 8, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis
                    dataKey="name"
                    stroke="var(--muted-foreground)"
                    fontSize={11}
                    interval={0}
                  />
                  <YAxis stroke="var(--muted-foreground)" fontSize={11} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "var(--popover)",
                      border: "1px solid var(--border)",
                      borderRadius: 8,
                      fontSize: 12,
                    }}
                    cursor={false}
                  />
                  <Bar
                    dataKey="sold"
                    fill="var(--primary)"
                    radius={[6, 6, 0, 0]}
                    isAnimationActive={false}
                  />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="font-display text-base">Menu scorecard</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between rounded-lg border p-4">
                <div>
                  <p className="text-sm text-muted-foreground">Total menu items</p>
                  <p className="text-xl font-semibold">{menuList.length}</p>
                </div>
                <Badge variant="outline">Updated</Badge>
              </div>
              <div className="flex items-center justify-between rounded-lg border p-4">
                <div>
                  <p className="text-sm text-muted-foreground">Completed revenue</p>
                  <p className="text-xl font-semibold">{formatINR(totalRevenue)}</p>
                </div>
                <Badge variant="default">Live</Badge>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {section === "settings" && (
        <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
          <Card>
            <CardHeader>
              <CardTitle className="font-display text-base">Tax and GST</CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <label className="text-sm font-medium">GST percentage</label>
                  <Input
                    type="number"
                    min="0"
                    max="100"
                    step="0.01"
                    value={taxForm.gstPercentage}
                    onChange={(event) =>
                      setTaxForm((current) => ({
                        ...current,
                        gstPercentage: event.target.value,
                      }))
                    }
                    placeholder="5"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">GST number</label>
                  <Input
                    value={taxForm.gstNumber}
                    onChange={(event) =>
                      setTaxForm((current) => ({
                        ...current,
                        gstNumber: event.target.value.toUpperCase(),
                      }))
                    }
                    placeholder="22AAAAA0000A1Z5"
                  />
                </div>
              </div>

              <div className="rounded-lg border bg-muted/30 p-4 text-sm text-muted-foreground">
                This GST percentage is used when new order totals are updated and when the cashier
                settles a bill. Existing paid bills keep the GST that was applied at payment time.
              </div>

              <Button onClick={saveTaxSettings} disabled={savingTax}>
                {savingTax && <Loader2 className="h-4 w-4 animate-spin" />}
                Save tax settings
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="font-display text-base">Current billing setup</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="rounded-lg border p-4">
                <p className="text-sm text-muted-foreground">Restaurant</p>
                <p className="font-semibold">{restaurantInfo?.name || "Restaurant"}</p>
              </div>
              <div className="rounded-lg border p-4">
                <p className="text-sm text-muted-foreground">GST rate</p>
                <p className="font-display text-2xl font-bold">
                  {restaurantInfo?.gstPercentage ?? 5}%
                </p>
              </div>
              <div className="rounded-lg border p-4">
                <p className="text-sm text-muted-foreground">GST number</p>
                <p className="font-semibold">{restaurantInfo?.gstNumber || "Not added"}</p>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </DashboardLayout>
  );
}
