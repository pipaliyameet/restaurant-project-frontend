import { createFileRoute, useRouterState } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { RoleGuard } from "@/components/role-guard";
import { DashboardLayout, type NavItem } from "@/components/dashboard-layout";
import { KpiCard, PageHeader } from "@/components/kpi-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from "recharts";
import {
  LayoutDashboard, UtensilsCrossed, ListOrdered, Users, FileBarChart,
  ShoppingBag, DollarSign, Star, Plus, Edit, Trash2,
} from "lucide-react";
import { kitchenOrders, menuItems as defaultMenuItems, staff as defaultStaff, topItems, formatINR } from "@/lib/dummy-data";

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
  { title: "Staff", url: "/restaurant?section=staff", icon: Users },
  { title: "Reports", url: "/restaurant?section=reports", icon: FileBarChart },
];

type Section = "dashboard" | "menu" | "orders" | "staff" | "reports";

function getSection(search: Record<string, any>): Section {
  const value = search.section as Section | undefined;
  return value ?? "dashboard";
}

function RestaurantDashboard() {
  const { search } = useRouterState({ select: (r) => r.location });
  const section = useMemo(() => getSection(search), [search]);
  const [menuList, setMenuList] = useState(defaultMenuItems);
  const [team, setTeam] = useState(defaultStaff);
  const [menuSearch, setMenuSearch] = useState("");
  const [orderFilter, setOrderFilter] = useState<"All" | "pending" | "preparing" | "ready">("All");

  const sectionMeta: Record<Section, { title: string; subtitle: string; actionLabel?: string }> = {
    dashboard: {
      title: "Restaurant Dashboard",
      subtitle: "Today's performance, menu and team at a glance.",
    },
    menu: {
      title: "Menu Management",
      subtitle: "Update item availability, pricing and category organization.",
      actionLabel: "Add menu item",
    },
    orders: {
      title: "Kitchen Orders",
      subtitle: "Track active orders, status updates and delivery timing.",
    },
    staff: {
      title: "Staff Management",
      subtitle: "Manage your front of house and kitchen team in one place.",
      actionLabel: "Add staff member",
    },
    reports: {
      title: "Performance Reports",
      subtitle: "Review revenue and item popularity for better planning.",
    },
  };

  const sectionInfo = sectionMeta[section];

  const filteredMenu = useMemo(
    () => menuList.filter((item) =>
      item.name.toLowerCase().includes(menuSearch.toLowerCase()) ||
      item.category.toLowerCase().includes(menuSearch.toLowerCase()),
    ),
    [menuList, menuSearch],
  );

  const filteredOrders = useMemo(
    () => (orderFilter === "All" ? kitchenOrders : kitchenOrders.filter((order) => order.status === orderFilter)),
    [orderFilter],
  );

  const addMenuItem = () => {
    setMenuList((current) => [
      ...current,
      {
        id: `m-${Date.now()}`,
        name: "Seasonal Special",
        price: 320,
        category: "Specials",
        image: "🍛",
        available: true,
      },
    ]);
  };

  const toggleMenuAvailability = (id: string) => {
    setMenuList((current) => current.map((item) =>
      item.id === id ? { ...item, available: !item.available } : item,
    ));
  };

  const removeMenuItem = (id: string) => {
    setMenuList((current) => current.filter((item) => item.id !== id));
  };

  const addStaffMember = () => {
    setTeam((current) => [
      ...current,
      {
        id: `s-${Date.now()}`,
        name: "New Team Member",
        role: "Waiter",
        shift: "Evening",
        phone: "+91 98xxxx",
      },
    ]);
  };

  const removeStaffMember = (id: string) => {
    setTeam((current) => current.filter((member) => member.id !== id));
  };

  const headerAction = section === "menu"
    ? (
      <Button onClick={addMenuItem}>
        <Plus className="mr-2 h-4 w-4" />{sectionInfo.actionLabel}
      </Button>
    )
    : section === "staff"
      ? (
        <Button onClick={addStaffMember}>
          <Plus className="mr-2 h-4 w-4" />{sectionInfo.actionLabel}
        </Button>
      )
      : undefined;

  return (
    <DashboardLayout role="restaurant_admin" navItems={navItems} brandLabel="Olive & Ember">
      <PageHeader
        title={sectionInfo.title}
        subtitle={sectionInfo.subtitle}
        action={headerAction}
      />

      {section === "dashboard" && (
        <>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <KpiCard label="Today's Orders" value="86" icon={ShoppingBag} delta="+12 vs yesterday" index={0} />
            <KpiCard label="Revenue Today" value={formatINR(48230)} icon={DollarSign} delta="+9.4%" index={1} />
            <KpiCard label="On Shift" value={String(team.length)} icon={Users} delta="Active staff" index={2} />
            <KpiCard label="Avg. Rating" value="4.7" icon={Star} delta="+0.2" index={3} />
          </div>

          <div className="mt-6 grid gap-4 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle className="font-display text-base">Top selling items</CardTitle>
              </CardHeader>
              <CardContent className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={topItems} margin={{ left: -10, right: 8, top: 8, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                    <XAxis dataKey="name" stroke="var(--muted-foreground)" fontSize={11} interval={0} />
                    <YAxis stroke="var(--muted-foreground)" fontSize={11} />
                    <Tooltip
                      contentStyle={{ backgroundColor: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12 }}
                      cursor={false}
                    />
                    <Bar dataKey="sold" fill="var(--primary)" radius={[6, 6, 0, 0]} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="font-display text-base">Staff on shift</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {team.slice(0, 5).map((member) => (
                  <div key={member.id} className="flex items-center justify-between rounded-lg border p-3">
                    <div>
                      <p className="text-sm font-medium">{member.name}</p>
                      <p className="text-xs text-muted-foreground">{member.role} · {member.shift}</p>
                    </div>
                    <Badge variant="secondary">{member.shift}</Badge>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </>
      )}

      {section === "menu" && (
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="font-display text-base">Add menu item</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 md:grid-cols-5">
              <div className="space-y-1.5">
                <label className="text-sm font-medium">Item name</label>
                <input
                  id="menu-name"
                  className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                  placeholder="Margherita Pizza"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium">Price (₹)</label>
                <input
                  id="menu-price"
                  type="number"
                  className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                  placeholder="380"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium">Category</label>
                <select
                  id="menu-category"
                  className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                >
                  <option value="Pizza">Pizza</option>
                  <option value="Burgers">Burgers</option>
                  <option value="Salads">Salads</option>
                  <option value="Pasta">Pasta</option>
                  <option value="Drinks">Drinks</option>
                  <option value="Desserts">Desserts</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium">Image emoji</label>
                <input
                  id="menu-image"
                  className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                  placeholder="🍕"
                />
              </div>
              <div className="flex items-end">
                <Button onClick={() => {
                  const name = (document.getElementById("menu-name") as HTMLInputElement)?.value;
                  const price = parseInt((document.getElementById("menu-price") as HTMLInputElement)?.value);
                  const category = (document.getElementById("menu-category") as HTMLSelectElement)?.value;
                  const image = (document.getElementById("menu-image") as HTMLInputElement)?.value;
                  
                  if (!name || !price || !category || !image) {
                    alert("Please fill in all fields");
                    return;
                  }
                  
                  setMenuList((current) => [
                    ...current,
                    {
                      id: `m-${Date.now()}`,
                      name,
                      price,
                      category,
                      image,
                      available: true,
                    },
                  ]);
                  
                  (document.getElementById("menu-name") as HTMLInputElement).value = "";
                  (document.getElementById("menu-price") as HTMLInputElement).value = "";
                  (document.getElementById("menu-image") as HTMLInputElement).value = "";
                }} className="w-full">Add menu item</Button>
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
                <div className="text-sm text-muted-foreground">{filteredMenu.length} items found</div>
              </div>

              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Item</TableHead><TableHead>Category</TableHead>
                    <TableHead>Price</TableHead><TableHead>Availability</TableHead><TableHead className="text-right">Actions</TableHead>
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
                      <TableCell><Badge variant="outline">{item.category}</Badge></TableCell>
                      <TableCell>{formatINR(item.price)}</TableCell>
                      <TableCell>
                        <Badge variant={item.available ? "default" : "secondary"}>
                          {item.available ? "Available" : "Out of stock"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button size="sm" variant="ghost" onClick={() => toggleMenuAvailability(item.id)}>
                          {item.available ? "Hide" : "Show"}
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
              <CardHeader><CardTitle className="font-display text-base">Pending</CardTitle></CardHeader>
              <CardContent>{kitchenOrders.filter((order) => order.status === "pending").length}</CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle className="font-display text-base">Preparing</CardTitle></CardHeader>
              <CardContent>{kitchenOrders.filter((order) => order.status === "preparing").length}</CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle className="font-display text-base">Ready</CardTitle></CardHeader>
              <CardContent>{kitchenOrders.filter((order) => order.status === "ready").length}</CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle className="font-display text-base">Kitchen queue</CardTitle>
                <p className="text-sm text-muted-foreground">Filter orders by preparation status.</p>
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
                    <TableHead>Order</TableHead><TableHead>Table</TableHead>
                    <TableHead>Status</TableHead><TableHead>Placed</TableHead><TableHead className="text-right">Items</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredOrders.map((order) => (
                    <TableRow key={order.id}>
                      <TableCell className="font-medium">{order.id}</TableCell>
                      <TableCell>{order.table}</TableCell>
                      <TableCell><Badge variant={order.status === "ready" ? "default" : order.status === "preparing" ? "secondary" : "outline"}>{order.status}</Badge></TableCell>
                      <TableCell>{order.placedAt}</TableCell>
                      <TableCell className="text-right">{order.items.reduce((sum, item) => sum + item.qty, 0)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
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
            <CardContent className="grid gap-4 md:grid-cols-5">
              <div className="space-y-1.5">
                <label className="text-sm font-medium">Name</label>
                <input
                  type="text"
                  placeholder="Staff name"
                  className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                  id="staff-name"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium">Role</label>
                <select
                  className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                  id="staff-role"
                >
                  <option>Waiter</option>
                  <option>Chef</option>
                  <option>Cashier</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium">Shift</label>
                <select
                  className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                  id="staff-shift"
                >
                  <option>Morning</option>
                  <option>Evening</option>
                  <option>Night</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium">Phone</label>
                <input
                  type="tel"
                  placeholder="+91 98xxxx"
                  className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                  id="staff-phone"
                />
              </div>
              <div className="flex items-end">
                <Button onClick={() => {
                  const name = (document.getElementById("staff-name") as HTMLInputElement)?.value;
                  const role = (document.getElementById("staff-role") as HTMLSelectElement)?.value;
                  const shift = (document.getElementById("staff-shift") as HTMLSelectElement)?.value;
                  const phone = (document.getElementById("staff-phone") as HTMLInputElement)?.value;
                  
                  if (!name || !role || !shift || !phone) {
                    alert("Please fill in all fields");
                    return;
                  }
                  
                  setTeam((current) => [
                    ...current,
                    {
                      id: `s-${Date.now()}`,
                      name,
                      role,
                      shift,
                      phone,
                    },
                  ]);
                  
                  (document.getElementById("staff-name") as HTMLInputElement).value = "";
                  (document.getElementById("staff-phone") as HTMLInputElement).value = "";
                }} className="w-full">Add staff</Button>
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
                    <TableHead>Name</TableHead><TableHead>Role</TableHead>
                    <TableHead>Shift</TableHead><TableHead>Contact</TableHead><TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {team.map((member) => (
                    <TableRow key={member.id}>
                      <TableCell className="font-medium">{member.name}</TableCell>
                      <TableCell><Badge variant="outline">{member.role}</Badge></TableCell>
                      <TableCell>{member.shift}</TableCell>
                      <TableCell className="text-muted-foreground">{member.phone}</TableCell>
                      <TableCell className="text-right">
                        <Button size="icon" variant="ghost" onClick={() => removeStaffMember(member.id)}>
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
            <CardHeader><CardTitle className="font-display text-base">Item popularity</CardTitle></CardHeader>
            <CardContent className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={topItems} margin={{ left: -10, right: 8, top: 8, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis dataKey="name" stroke="var(--muted-foreground)" fontSize={11} interval={0} />
                  <YAxis stroke="var(--muted-foreground)" fontSize={11} />
                  <Tooltip
                    contentStyle={{ backgroundColor: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12 }}
                    cursor={false}
                  />
                  <Bar dataKey="sold" fill="var(--primary)" radius={[6, 6, 0, 0]} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="font-display text-base">Menu scorecard</CardTitle></CardHeader>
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
                  <p className="text-sm text-muted-foreground">Orders in queue</p>
                  <p className="text-xl font-semibold">{kitchenOrders.length}</p>
                </div>
                <Badge variant="default">Live</Badge>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </DashboardLayout>
  );
}
