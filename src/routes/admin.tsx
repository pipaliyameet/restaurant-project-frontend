import { createFileRoute, useRouterState } from "@tanstack/react-router";
import { useMemo, useState, useEffect } from "react";
import { RoleGuard } from "@/components/role-guard";
import { DashboardLayout, type NavItem } from "@/components/dashboard-layout";
import { KpiCard, PageHeader } from "@/components/kpi-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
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
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  LineChart,
  Line,
} from "recharts";
import {
  Building2,
  Users,
  DollarSign,
  Activity,
  LayoutDashboard,
  Settings,
  FileBarChart,
  Plus,
  Trash2,
  Edit,
  Eye,
  EyeOff,
} from "lucide-react";
import {
  getRestaurants,
  getAllUsers,
  createRestaurant,
  deleteRestaurant,
  deleteUser,
  deactivateUser,
  updateUser,
  updateRestaurant,
  getOrders,
} from "@/lib/api";
import { formatINR } from "@/lib/utils";

export const Route = createFileRoute("/admin")({
  head: () => ({ meta: [{ title: "Main Admin — Servia" }] }),
  component: () => (
    <RoleGuard allow="main_admin">
      <AdminDashboard />
    </RoleGuard>
  ),
});

const navItems: NavItem[] = [
  { title: "Dashboard", url: "/admin?section=dashboard", icon: LayoutDashboard },
  { title: "Restaurants", url: "/admin?section=restaurants", icon: Building2 },
  { title: "Users", url: "/admin?section=users", icon: Users },
  { title: "Reports", url: "/admin?section=reports", icon: FileBarChart },
  { title: "Settings", url: "/admin?section=settings", icon: Settings },
];

type Section = "dashboard" | "restaurants" | "users" | "reports" | "settings";
type AdminOrderItem = {
  quantity?: number;
  qty?: number;
  price?: number;
};
type AdminOrder = {
  id: string;
  restaurantId: string;
  status?: string;
  createdAt?: string;
  totalAmount?: number;
  items?: AdminOrderItem[];
};
type AdminRestaurant = {
  id?: string;
  _id?: string;
  name?: string;
  status?: string;
  location?: string;
  address?: { city?: string };
  staff?: number;
  city?: string;
  revenue?: number;
};
type AdminUser = {
  id?: string;
  _id?: string;
  name?: string;
  email?: string;
  role?: string;
  restaurantId?: string | { id?: string; _id?: string };
  isActive?: boolean;
  createdAt?: string;
};
type DeleteTarget =
  | { type: "restaurant"; id: string; name: string }
  | { type: "user"; id: string; name: string };
type BackendOrderResponse = {
  data?: Array<
    AdminOrder & {
      _id?: string;
      restaurantId?: string | { id?: string; _id?: string };
    }
  >;
};
type ChartPoint = {
  month: string;
  revenue?: number;
  users?: number;
};

const chartTooltip = {
  contentStyle: {
    backgroundColor: "var(--popover)",
    border: "1px solid var(--border)",
    borderRadius: 8,
    fontSize: 12,
  },
};

function getSection(search: Record<string, string>): Section {
  const value = search.section as Section | undefined;
  return value ?? "dashboard";
}

const monthLabels = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const isCompletedOrder = (order: AdminOrder) =>
  ["COMPLETED", "BILLED"].includes((order.status || "").toUpperCase());

const getOrderSubtotal = (order: AdminOrder) =>
  (order.items || []).reduce(
    (sum, item) => sum + (item.price || 0) * (item.quantity || item.qty || 1),
    0,
  );

const getOrderTotal = (order: AdminOrder) =>
  order.totalAmount && order.totalAmount > 0
    ? order.totalAmount
    : Math.round(getOrderSubtotal(order) * 1.05);

const buildMonthlyRevenue = (orders: AdminOrder[]): ChartPoint[] => {
  const currentYear = new Date().getFullYear();
  const totals = Array.from({ length: 12 }, () => 0);

  orders.filter(isCompletedOrder).forEach((order) => {
    if (!order.createdAt) return;
    const date = new Date(order.createdAt);
    if (date.getFullYear() === currentYear) {
      totals[date.getMonth()] += getOrderTotal(order);
    }
  });

  return monthLabels.map((month, index) => ({ month, revenue: totals[index] }));
};

const buildMonthlyUserGrowth = (users: AdminUser[]): ChartPoint[] => {
  const currentYear = new Date().getFullYear();
  let runningTotal = users.filter((user) => {
    if (!user.createdAt) return true;
    return new Date(user.createdAt).getFullYear() < currentYear;
  }).length;

  return monthLabels.map((month, index) => {
    runningTotal += users.filter((user) => {
      if (!user.createdAt) return false;
      const date = new Date(user.createdAt);
      return date.getFullYear() === currentYear && date.getMonth() === index;
    }).length;

    return { month, users: runningTotal };
  });
};

const sectionMeta: Record<Section, { title: string; subtitle: string; actionLabel?: string }> = {
  dashboard: {
    title: "Platform Overview",
    subtitle: "Monitor every restaurant on Servia in one place.",
  },
  restaurants: {
    title: "Restaurant Management",
    subtitle: "Add, edit and monitor registered restaurants.",
    actionLabel: "New restaurant",
  },
  users: {
    title: "User Management",
    subtitle: "Invite staff and manage platform roles.",
    actionLabel: "Invite user",
  },
  reports: { title: "Reports", subtitle: "Review revenue and user growth trends." },
  settings: { title: "System Settings", subtitle: "Control platform configuration and logs." },
};

function AdminDashboard() {
  const { search } = useRouterState({ select: (r) => r.location });
  const section = getSection(search);
  const [restaurantList, setRestaurantList] = useState<AdminRestaurant[]>([]);
  const [userList, setUserList] = useState<AdminUser[]>([]);
  const [orderList, setOrderList] = useState<AdminOrder[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [isAdminDialogOpen, setIsAdminDialogOpen] = useState(false);
  const [newRestaurantForAdmin, setNewRestaurantForAdmin] = useState<AdminRestaurant | null>(null);
  const [adminName, setAdminName] = useState("");
  const [adminEmail, setAdminEmail] = useState("");
  const [adminPassword, setAdminPassword] = useState("");
  const [isRestaurantDialogOpen, setIsRestaurantDialogOpen] = useState(false);
  const [editingRestaurantId, setEditingRestaurantId] = useState<string | null>(null);
  const [restaurantForm, setRestaurantForm] = useState({
    name: "",
    location: "",
    phone: "",
    email: "",
    description: "",
  });
  const [isInviteDialogOpen, setIsInviteDialogOpen] = useState(false);
  const [inviteForm, setInviteForm] = useState({
    id: "",
    name: "",
    email: "",
    password: "",
    role: "main_admin",
  });
  const [showAdminPassword, setShowAdminPassword] = useState(false);
  const [showInvitePassword, setShowInvitePassword] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Load restaurants and users from backend
  useEffect(() => {
    const loadData = async () => {
      setLoadingData(true);
      try {
        const [restaurantsRes, usersRes] = await Promise.all([getRestaurants(), getAllUsers()]);
        const restaurants = (restaurantsRes.data ||
          restaurantsRes.pagination?.data ||
          []) as AdminRestaurant[];
        setRestaurantList(restaurants);
        setUserList((usersRes.data || usersRes.pagination?.data || []) as AdminUser[]);
        const orderResponses = await Promise.all(
          restaurants.map((restaurant) =>
            getOrders(restaurant._id || restaurant.id || "", 1, 1000),
          ),
        );
        setOrderList(
          (orderResponses as BackendOrderResponse[]).flatMap((response) =>
            (response.data || []).map((order) => ({
              id: order._id || order.id,
              restaurantId:
                typeof order.restaurantId === "object"
                  ? order.restaurantId?._id || order.restaurantId?.id
                  : order.restaurantId,
              status: order.status,
              createdAt: order.createdAt,
              totalAmount: order.totalAmount || 0,
              items: order.items || [],
            })),
          ),
        );
      } catch (error) {
        console.error("Failed to load data:", error);
        toast.error("Failed to load restaurant and user data");
      } finally {
        setLoadingData(false);
      }
    };

    loadData();
  }, []);

  const totalRevenue = useMemo(
    () => orderList.filter(isCompletedOrder).reduce((sum, order) => sum + getOrderTotal(order), 0),
    [orderList],
  );
  const completedOrderCount = useMemo(() => orderList.filter(isCompletedOrder).length, [orderList]);
  const activeUserCount = useMemo(
    () => userList.filter((user) => user.isActive !== false).length,
    [userList],
  );
  const activeRestaurantCount = useMemo(
    () =>
      restaurantList.filter((restaurant) => (restaurant.status || "ACTIVE") === "ACTIVE").length,
    [restaurantList],
  );
  const revenueTrend = useMemo(() => buildMonthlyRevenue(orderList), [orderList]);
  const userGrowth = useMemo(() => buildMonthlyUserGrowth(userList), [userList]);
  const revenueByRestaurant = useMemo(() => {
    const totals = new Map<string, number>();
    orderList.filter(isCompletedOrder).forEach((order) => {
      totals.set(order.restaurantId, (totals.get(order.restaurantId) || 0) + getOrderTotal(order));
    });
    return totals;
  }, [orderList]);

  // Calculate staff count for each restaurant
  const restaurantsWithStaff = useMemo(() => {
    return restaurantList.map((restaurant) => {
      const restaurantId = restaurant._id || restaurant.id;
      const staffCount = userList.filter((user) => {
        const userRestaurantId =
          typeof user.restaurantId === "object"
            ? user.restaurantId?._id || user.restaurantId?.id
            : user.restaurantId;
        return userRestaurantId === restaurantId;
      }).length;
      return {
        ...restaurant,
        staff: staffCount,
        city: restaurant.address?.city || restaurant.location || "N/A",
        revenue: revenueByRestaurant.get(restaurantId) || 0,
      };
    });
  }, [restaurantList, userList, revenueByRestaurant]);

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;

    setIsDeleting(true);
    try {
      if (deleteTarget.type === "restaurant") {
        await deleteRestaurant(deleteTarget.id);
        setRestaurantList((prev) =>
          prev.filter((item) => (item._id || item.id) !== deleteTarget.id),
        );
      } else {
        await deleteUser(deleteTarget.id);
        setUserList((prev) => prev.filter((user) => (user._id || user.id) !== deleteTarget.id));
      }

      toast.success(`${deleteTarget.name} deleted`);
      setDeleteTarget(null);
    } catch (error) {
      toast.error(`Failed to delete ${deleteTarget.name}`);
    } finally {
      setIsDeleting(false);
    }
  };
  const sectionInfo = sectionMeta[section];

  if (loadingData && section !== "dashboard") {
    return (
      <DashboardLayout role="main_admin" navItems={navItems} brandLabel="Developer Console">
        <div className="flex items-center justify-center min-h-screen">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout role="main_admin" navItems={navItems} brandLabel="Developer Console">
      <PageHeader title={sectionInfo.title} subtitle={sectionInfo.subtitle} />

      {section === "dashboard" && (
        <>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <KpiCard
              label="Total Restaurants"
              value={String(restaurantList.length)}
              icon={Building2}
              delta={`${activeRestaurantCount} active`}
              index={0}
            />
            <KpiCard
              label="Active Users"
              value={String(activeUserCount)}
              icon={Users}
              delta={`${userList.length} total`}
              index={1}
            />
            <KpiCard
              label="Total Revenue"
              value={formatINR(totalRevenue)}
              icon={DollarSign}
              delta={`${completedOrderCount} completed orders`}
              index={2}
            />
            <KpiCard
              label="Total Orders"
              value={String(orderList.length)}
              icon={Activity}
              delta="From restaurants"
              index={3}
            />
          </div>

          <div className="mt-6 grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="font-display text-base">Revenue trend</CardTitle>
              </CardHeader>
              <CardContent className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={revenueTrend}
                    margin={{ left: -10, right: 8, top: 8, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id="rev" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="var(--primary)" stopOpacity={0.4} />
                        <stop offset="100%" stopColor="var(--primary)" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                    <XAxis dataKey="month" stroke="var(--muted-foreground)" fontSize={11} />
                    <YAxis stroke="var(--muted-foreground)" fontSize={11} />
                    <Tooltip {...chartTooltip} />
                    <Area
                      dataKey="revenue"
                      stroke="var(--primary)"
                      fill="url(#rev)"
                      strokeWidth={2}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="font-display text-base">User growth</CardTitle>
              </CardHeader>
              <CardContent className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={userGrowth} margin={{ left: -10, right: 8, top: 8, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                    <XAxis dataKey="month" stroke="var(--muted-foreground)" fontSize={11} />
                    <YAxis stroke="var(--muted-foreground)" fontSize={11} />
                    <Tooltip {...chartTooltip} />
                    <Line dataKey="users" stroke="var(--chart-2)" strokeWidth={2.5} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>

          <div className="mt-6 grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="font-display text-base">Add New Restaurant</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="mb-4 p-4 border rounded-lg bg-muted/50 flex items-center justify-between">
                  <div>
                    <h4 className="font-medium">Restaurant Details</h4>
                  </div>
                  <div className="w-48">
                    <Button onClick={() => setIsRestaurantDialogOpen(true)} className="w-full">
                      New restaurant
                    </Button>
                  </div>
                </div>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Revenue</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {restaurantsWithStaff.map((r) => (
                      <TableRow key={r._id || r.id}>
                        <TableCell className="font-medium">{r.name}</TableCell>
                        <TableCell>{formatINR(r.revenue)}</TableCell>
                        <TableCell>
                          <Badge variant={r.status === "ACTIVE" ? "default" : "secondary"}>
                            {r.status}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="font-display text-base">Invite users from here</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="mb-4 p-4 border rounded-lg bg-muted/50 flex items-center justify-between">
                  <div>
                    <h4 className="font-medium">Invite User</h4>
                  </div>
                  <div className="w-48">
                    <Button
                      onClick={() => {
                        setInviteForm({
                          id: "",
                          name: "",
                          email: "",
                          password: "",
                          role: "main_admin",
                        });
                        setIsInviteDialogOpen(true);
                      }}
                      className="w-full"
                    >
                      Invite user
                    </Button>
                  </div>
                </div>
                <div className="mt-6">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Name</TableHead>
                        <TableHead>Role</TableHead>
                        <TableHead>Restaurant</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {userList
                        .filter((u) => u.role === "MAIN_ADMIN" || u.role === "RESTAURANT_ADMIN")
                        .map((u) => (
                          <TableRow key={u.id}>
                            <TableCell>
                              <div className="font-medium">{u.name}</div>
                              <div className="text-xs text-muted-foreground">{u.email}</div>
                            </TableCell>
                            <TableCell>
                              <Badge variant="outline">{u.role}</Badge>
                            </TableCell>
                            <TableCell className="text-muted-foreground">
                              {(u.restaurantId && u.restaurantId.name) || u.restaurant || "N/A"}
                            </TableCell>
                          </TableRow>
                        ))}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          </div>
        </>
      )}

      {section === "restaurants" && (
        <div className="space-y-4">
          <Card>
            <CardContent className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-6">
              <div className="space-y-1">
                <p className="font-medium">Add a restaurant</p>
                <p className="text-sm text-muted-foreground">
                  Create a restaurant using the focused form.
                </p>
              </div>
              <div className="w-full sm:w-48">
                <Button
                  onClick={() => {
                    setEditingRestaurantId(null);
                    setRestaurantForm({
                      name: "",
                      location: "",
                      phone: "",
                      email: "",
                      description: "",
                    });
                    setIsRestaurantDialogOpen(true);
                  }}
                  className="w-full"
                >
                  New restaurant
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="font-display text-base">Restaurant directory</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>City</TableHead>
                    <TableHead>Staff</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {restaurantsWithStaff.map((r) => (
                    <TableRow key={r.id}>
                      <TableCell className="font-medium">{r.name}</TableCell>
                      <TableCell className="text-muted-foreground">{r.city}</TableCell>
                      <TableCell>{r.staff}</TableCell>
                      <TableCell>
                        <Badge variant={r.status === "Active" ? "default" : "secondary"}>
                          {r.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => {
                            setEditingRestaurantId(r._id || r.id);
                            setRestaurantForm({
                              name: r.name || "",
                              location: r.location || r.city || "",
                              phone: r.phone || "",
                              email: r.email || "",
                              description: r.description || "",
                            });
                            setIsRestaurantDialogOpen(true);
                          }}
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => {
                            const restaurantId = r._id || r.id;
                            if (!restaurantId) {
                              toast.error("Restaurant id is missing");
                              return;
                            }
                            setDeleteTarget({
                              type: "restaurant",
                              id: restaurantId,
                              name: r.name || "this restaurant",
                            });
                          }}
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

      {section === "users" && (
        <div className="space-y-4">
          <Card>
            <CardContent className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-6">
              <div className="space-y-1">
                <p className="font-medium">Invite a user</p>
                <p className="text-sm text-muted-foreground">
                  Open a focused form to invite a platform user.
                </p>
              </div>
              <div className="w-full sm:w-48">
                <Button
                  onClick={() => {
                    setInviteForm({
                      id: "",
                      name: "",
                      email: "",
                      password: "",
                      role: "main_admin",
                    });
                    setIsInviteDialogOpen(true);
                  }}
                  className="w-full"
                >
                  Invite user
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="font-display text-base">Platform users</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Restaurant</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {userList
                    .filter((u) => u.role === "MAIN_ADMIN" || u.role === "RESTAURANT_ADMIN")
                    .map((u) => (
                      <TableRow key={u.id}>
                        <TableCell>
                          <div className="font-medium">{u.name}</div>
                          <div className="text-xs text-muted-foreground">{u.email}</div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">{u.role}</Badge>
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {u.restaurantId?.name || "N/A"}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={() => {
                                setInviteForm({
                                  id: u._id || u.id,
                                  name: u.name,
                                  email: u.email,
                                  password: "",
                                  role: u.role,
                                });
                                setIsInviteDialogOpen(true);
                              }}
                              title="Edit user"
                            >
                              <Edit className="h-4 w-4" />
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={() => {
                                const userId = u._id || u.id;
                                if (!userId) {
                                  toast.error("User id is missing");
                                  return;
                                }
                                setDeleteTarget({
                                  type: "user",
                                  id: userId,
                                  name: u.name || "this user",
                                });
                              }}
                              title="Delete user"
                            >
                              <Trash2 className="h-4 w-4 text-destructive" />
                            </Button>
                          </div>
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
              <CardTitle className="font-display text-base">Revenue analytics</CardTitle>
            </CardHeader>
            <CardContent className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={revenueTrend} margin={{ left: -10, right: 8, top: 8, bottom: 0 }}>
                  <defs>
                    <linearGradient id="rev-analytics" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--primary)" stopOpacity={0.35} />
                      <stop offset="100%" stopColor="var(--primary)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis dataKey="month" stroke="var(--muted-foreground)" fontSize={11} />
                  <YAxis stroke="var(--muted-foreground)" fontSize={11} />
                  <Tooltip {...chartTooltip} />
                  <Area
                    dataKey="revenue"
                    stroke="var(--primary)"
                    fill="url(#rev-analytics)"
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="font-display text-base">Adoption</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="rounded-xl border p-4">
                <p className="text-sm font-semibold">Team onboarding</p>
                <p className="text-xs text-muted-foreground">
                  Invite new staff members with role-based permissions.
                </p>
              </div>
              <div className="rounded-xl border p-4">
                <p className="text-sm font-semibold">Revenue momentum</p>
                <p className="text-xs text-muted-foreground">
                  Revenue is trending higher as more restaurants come online.
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {section === "settings" && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="font-display text-base">Platform settings</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="rounded-lg border p-4">
                <p className="text-sm font-semibold">Auto role assignment</p>
                <p className="text-sm text-muted-foreground">
                  New users can be assigned roles automatically based on their team.
                </p>
              </div>
              <div className="rounded-lg border p-4">
                <p className="text-sm font-semibold">Security enforcement</p>
                <p className="text-sm text-muted-foreground">
                  Main admins can review login and audit events from one place.
                </p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="font-display text-base">Audit logs</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {[
                "Main admin signed in",
                "Restaurant created: Olive & Ember",
                "User invited: Rohit Iyer (Waiter)",
                "Daily report generated",
              ].map((item) => (
                <div
                  key={item}
                  className="rounded-xl border border-border/80 bg-background p-3 text-sm text-muted-foreground"
                >
                  {item}
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}
      <AlertDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open && !isDeleting) {
            setDeleteTarget(null);
          }
        }}
      >
        <AlertDialogContent className="max-w-md overflow-hidden rounded-2xl border-destructive/25 p-0 shadow-2xl">
          <div className="border-b border-destructive/15 bg-destructive/10 px-6 py-5">
            <div className="flex items-start gap-4">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-destructive/15 text-destructive">
                <Trash2 className="h-5 w-5" />
              </div>
              <AlertDialogHeader className="space-y-1 text-left">
                <AlertDialogTitle className="font-display text-xl">
                  Delete {deleteTarget?.type === "restaurant" ? "restaurant" : "user"}?
                </AlertDialogTitle>
                <AlertDialogDescription className="text-sm leading-6">
                  This will permanently remove{" "}
                  <span className="font-semibold text-foreground">{deleteTarget?.name}</span>.
                  This action cannot be undone.
                </AlertDialogDescription>
              </AlertDialogHeader>
            </div>
          </div>
          <div className="space-y-4 px-6 py-5">
            <div className="rounded-lg border border-destructive/20 bg-background px-4 py-3 text-sm text-muted-foreground">
              Please confirm before continuing. Related access and records may no longer be
              available from this admin panel.
            </div>
            <AlertDialogFooter className="gap-2 sm:space-x-0">
              <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
              <AlertDialogAction
                className="bg-destructive text-destructive-foreground shadow-sm hover:bg-destructive/90"
                disabled={isDeleting}
                onClick={(event) => {
                  event.preventDefault();
                  void handleConfirmDelete();
                }}
              >
                {isDeleting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Deleting
                  </>
                ) : (
                  "Delete"
                )}
              </AlertDialogAction>
            </AlertDialogFooter>
          </div>
        </AlertDialogContent>
      </AlertDialog>

      {/* Dialog: create Restaurant Admin after creating a restaurant */}
      <Dialog open={isAdminDialogOpen} onOpenChange={setIsAdminDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Restaurant Admin</DialogTitle>
            <DialogDescription>
              Create an admin user for{" "}
              <strong>{newRestaurantForAdmin?.name || "the new restaurant"}</strong>.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-3">
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Full name</label>
              <input
                value={adminName}
                onChange={(e) => setAdminName(e.target.value)}
                className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                placeholder="Manager name"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-medium">Email</label>
              <input
                value={adminEmail}
                onChange={(e) => setAdminEmail(e.target.value)}
                type="email"
                className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                placeholder="manager@restaurant.com"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-medium">Password</label>
              <div className="relative">
                <input
                  value={adminPassword}
                  onChange={(e) => setAdminPassword(e.target.value)}
                  type={showAdminPassword ? "text" : "password"}
                  className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary pr-10"
                  placeholder="Choose a password"
                />
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    setShowAdminPassword((prev) => !prev);
                  }}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground focus:outline-none z-10"
                >
                  {showAdminPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <DialogFooter>
              <Button
                onClick={async () => {
                  if (!adminName || !adminEmail || !adminPassword) {
                    toast.error("Please fill name, email and password for admin");
                    return;
                  }

                  try {
                    const res = await adminCreateUser({
                      name: adminName,
                      email: adminEmail,
                      password: adminPassword,
                      role: "restaurant_admin",
                      restaurantId: newRestaurantForAdmin?._id || newRestaurantForAdmin?.id,
                    });

                    const created = res.data || res;
                    setUserList((current) => [...current, created]);
                    toast.success(`Admin ${adminName} created`);
                    setIsAdminDialogOpen(false);
                  } catch (error) {
                    toast.error(
                      error instanceof Error ? error.message : "Failed to create admin user",
                    );
                  }
                }}
                className="w-full"
              >
                Create Admin
              </Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>

      {/* Dialog: Invite user (generic) */}
      <Dialog open={isInviteDialogOpen} onOpenChange={setIsInviteDialogOpen}>
        <DialogContent className="max-w-lg w-full">
          <DialogHeader>
            <DialogTitle>{inviteForm.id ? "Edit user" : "Invite user"}</DialogTitle>
            <DialogDescription>
              {inviteForm.id ? "Update user details." : "Invite a user to the platform."}
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-3">
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Full name</label>
              <input
                value={inviteForm.name}
                onChange={(e) => setInviteForm({ ...inviteForm, name: e.target.value })}
                className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                placeholder="Full name"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-medium">Email</label>
              <input
                value={inviteForm.email}
                onChange={(e) => setInviteForm({ ...inviteForm, email: e.target.value })}
                type="email"
                className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                placeholder="email@domain.com"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-medium">Password</label>
              <div className="relative">
                <input
                  value={inviteForm.password}
                  onChange={(e) => setInviteForm({ ...inviteForm, password: e.target.value })}
                  type={showInvitePassword ? "text" : "password"}
                  className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary pr-10"
                  placeholder="Temporary password"
                />
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    setShowInvitePassword((prev) => !prev);
                  }}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground focus:outline-none z-10"
                >
                  {showInvitePassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-medium">Role</label>
              <select
                value={inviteForm.role}
                onChange={(e) => setInviteForm({ ...inviteForm, role: e.target.value })}
                className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary"
              >
                <option value="main_admin">Main Admin</option>
                <option value="restaurant_admin">Restaurant Admin</option>
                <option value="waiter">Waiter</option>
                <option value="chef">Chef</option>
                <option value="cashier">Cashier</option>
              </select>
            </div>

            <DialogFooter>
              <Button variant="secondary" onClick={() => setIsInviteDialogOpen(false)}>
                Cancel
              </Button>
              <Button
                onClick={async () => {
                  const { id, name, email, password, role } = inviteForm;
                  if (!name || !email || !role) {
                    toast.error("Please fill name, email and role");
                    return;
                  }

                  try {
                    if (id) {
                      const res = await updateUser(id, {
                        name,
                        email,
                        ...(password ? { password } : {}),
                        role,
                      });
                      const updated = res.data || res;
                      setUserList((current) =>
                        current.map((u) => ((u._id || u.id) === id ? updated : u)),
                      );
                      toast.success(`${name} updated`);
                    } else {
                      const res = await adminCreateUser({
                        name,
                        email,
                        password: password || undefined,
                        role,
                      });
                      const created = res.data || res;
                      setUserList((current) => [created, ...current]);
                      toast.success(`${name} invited`);
                    }
                    setIsInviteDialogOpen(false);
                    setInviteForm({
                      id: "",
                      name: "",
                      email: "",
                      password: "",
                      role: "main_admin",
                    });
                  } catch (error) {
                    toast.error(error instanceof Error ? error.message : "Failed to save user");
                  }
                }}
                className="ml-2"
              >
                {inviteForm.id ? "Save changes" : "Send invite"}
              </Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>

      {/* Dialog: new Restaurant full form */}
      <Dialog open={isRestaurantDialogOpen} onOpenChange={setIsRestaurantDialogOpen}>
        <DialogContent className="max-w-3xl w-full">
          <DialogHeader>
            <DialogTitle>
              {editingRestaurantId ? "Edit restaurant" : "Add a new restaurant"}
            </DialogTitle>
            <DialogDescription>
              {editingRestaurantId
                ? "Update the details for this restaurant."
                : "Create a new restaurant profile in the system."}
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 mt-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-sm font-medium">Restaurant name</label>
                <input
                  value={restaurantForm.name}
                  onChange={(e) => setRestaurantForm({ ...restaurantForm, name: e.target.value })}
                  className="w-full rounded-lg border border-input bg-background px-3 py-3 text-sm outline-none focus:border-primary"
                  placeholder="Riverside Grill"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-medium">Location</label>
                <input
                  value={restaurantForm.location}
                  onChange={(e) =>
                    setRestaurantForm({ ...restaurantForm, location: e.target.value })
                  }
                  className="w-full rounded-lg border border-input bg-background px-3 py-3 text-sm outline-none focus:border-primary"
                  placeholder="Downtown, Mumbai"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-sm font-medium">Phone</label>
                <input
                  value={restaurantForm.phone}
                  onChange={(e) => setRestaurantForm({ ...restaurantForm, phone: e.target.value })}
                  className="w-full rounded-lg border border-input bg-background px-3 py-3 text-sm outline-none focus:border-primary"
                  placeholder="+91 9876543210"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-medium">Email</label>
                <input
                  value={restaurantForm.email}
                  onChange={(e) => setRestaurantForm({ ...restaurantForm, email: e.target.value })}
                  type="email"
                  className="w-full rounded-lg border border-input bg-background px-3 py-3 text-sm outline-none focus:border-primary"
                  placeholder="contact@riverside.com"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-medium">Description</label>
              <textarea
                value={restaurantForm.description}
                onChange={(e) =>
                  setRestaurantForm({ ...restaurantForm, description: e.target.value })
                }
                className="w-full rounded-lg border border-input bg-background px-3 py-3 text-sm outline-none focus:border-primary"
                rows={3}
                placeholder="Optional description"
              />
            </div>

            <DialogFooter>
              <Button
                variant="secondary"
                onClick={() => {
                  setIsRestaurantDialogOpen(false);
                  setEditingRestaurantId(null);
                  setRestaurantForm({
                    name: "",
                    location: "",
                    phone: "",
                    email: "",
                    description: "",
                  });
                }}
                className="mr-2"
              >
                Cancel
              </Button>
              <Button
                onClick={async () => {
                  const { name, location, phone, email, description } = restaurantForm;
                  if (!name || !location || !phone) {
                    toast.error("Please fill Name, Location and Phone");
                    return;
                  }

                  try {
                    if (editingRestaurantId) {
                      const res = await updateRestaurant(editingRestaurantId, {
                        name: restaurantForm.name,
                        address: { city: restaurantForm.location },
                        location: restaurantForm.location,
                        phone: restaurantForm.phone,
                        email: restaurantForm.email,
                        description: restaurantForm.description,
                      });
                      setRestaurantList((prev) =>
                        prev.map((r) =>
                          (r._id || r.id) === editingRestaurantId
                            ? { ...r, ...res.data, city: restaurantForm.location }
                            : r,
                        ),
                      );
                      toast.success("Restaurant updated successfully");
                    } else {
                      const res = await createRestaurant({
                        name,
                        location,
                        phone,
                        email,
                        description,
                      });
                      const restaurantObj = res.data || {
                        _id: `r-${Date.now()}`,
                        name,
                        location,
                        phone,
                      };
                      setRestaurantList((current) => [restaurantObj, ...current]);

                      // Prefill admin dialog
                      setNewRestaurantForAdmin(restaurantObj);
                      setAdminName("");
                      setAdminEmail("");
                      setAdminPassword("");
                      setIsAdminDialogOpen(true);
                      toast.success("Restaurant created — now add a Restaurant Admin");
                    }
                    setIsRestaurantDialogOpen(false);
                    setEditingRestaurantId(null);
                    setRestaurantForm({
                      name: "",
                      location: "",
                      phone: "",
                      email: "",
                      description: "",
                    });
                  } catch (error) {
                    toast.error(
                      error instanceof Error ? error.message : "Failed to save restaurant",
                    );
                  }
                }}
                className="w-44"
              >
                {editingRestaurantId ? "Save changes" : "Create restaurant"}
              </Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
}
