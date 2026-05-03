import { createFileRoute, useRouterState } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { RoleGuard } from "@/components/role-guard";
import { DashboardLayout, type NavItem } from "@/components/dashboard-layout";
import { KpiCard, PageHeader } from "@/components/kpi-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid, LineChart, Line,
} from "recharts";
import { Building2, Users, DollarSign, Activity, LayoutDashboard, Settings, FileBarChart, Plus, Trash2 } from "lucide-react";
import { restaurants, platformUsers, revenueTrend, userGrowth, formatINR } from "@/lib/dummy-data";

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

const chartTooltip = {
  contentStyle: {
    backgroundColor: "var(--popover)",
    border: "1px solid var(--border)",
    borderRadius: 8,
    fontSize: 12,
  },
};

function getSection(search: Record<string, any>): Section {
  const value = search.section as Section | undefined;
  return value ?? "dashboard";
}

const sectionMeta: Record<Section, { title: string; subtitle: string; actionLabel?: string }> = {
  dashboard: { title: "Platform Overview", subtitle: "Monitor every restaurant on Servia in one place." },
  restaurants: { title: "Restaurant Management", subtitle: "Add, edit and monitor registered restaurants.", actionLabel: "New restaurant" },
  users: { title: "User Management", subtitle: "Invite staff and manage platform roles.", actionLabel: "Invite user" },
  reports: { title: "Reports", subtitle: "Review revenue and user growth trends." },
  settings: { title: "System Settings", subtitle: "Control platform configuration and logs." },
};

function AdminDashboard() {
  const { search } = useRouterState({ select: (r) => r.location });
  const section = getSection(search);
  const [restaurantList, setRestaurantList] = useState(restaurants);
  const [userList, setUserList] = useState(platformUsers);

  const totalRevenue = useMemo(() => restaurantList.reduce((sum, r) => sum + r.revenue, 0), [restaurantList]);
  const sectionInfo = sectionMeta[section];

  return (
    <DashboardLayout role="main_admin" navItems={navItems} brandLabel="Developer Console">
      <PageHeader
        title={sectionInfo.title}
        subtitle={sectionInfo.subtitle}
      />

      {section === "dashboard" && (
        <>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <KpiCard label="Total Restaurants" value={String(restaurantList.length)} icon={Building2} delta="+2 this month" index={0} />
            <KpiCard label="Active Users" value={String(userList.length)} icon={Users} delta="+12.4%" index={1} />
            <KpiCard label="Total Revenue" value={formatINR(totalRevenue)} icon={DollarSign} delta="+8.9%" index={2} />
            <KpiCard label="System Uptime" value="99.98%" icon={Activity} delta="30d" index={3} />
          </div>

          <div className="mt-6 grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader><CardTitle className="font-display text-base">Revenue trend</CardTitle></CardHeader>
              <CardContent className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={revenueTrend} margin={{ left: -10, right: 8, top: 8, bottom: 0 }}>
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
                    <Area dataKey="revenue" stroke="var(--primary)" fill="url(#rev)" strokeWidth={2} />
                  </AreaChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle className="font-display text-base">User growth</CardTitle></CardHeader>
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
                {true && (
                  <div className="mb-4 p-4 border rounded-lg bg-muted/50">
                    <h4 className="font-medium mb-3">Restaurant Details</h4>
                    <div className="grid gap-4 md:grid-cols-3">
                      <div className="space-y-1.5">
                        <label className="text-sm font-medium">Restaurant name</label>
                        <input
                          id="restaurant-name"
                          className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                          placeholder="Riverside Grill"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-sm font-medium">City</label>
                        <input
                          id="restaurant-city"
                          className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                          placeholder="Mumbai"
                        />
                      </div>
                      <div className="flex items-end">
                        <Button onClick={() => {
                          const name = (document.getElementById("restaurant-name") as HTMLInputElement)?.value;
                          const city = (document.getElementById("restaurant-city") as HTMLInputElement)?.value;
                          if (name && city) {
                            setRestaurantList((current) => [
                              ...current,
                              {
                                id: `r-${Date.now()}`,
                                name,
                                city,
                                staff: 16,
                                status: "Active",
                                revenue: 0,
                              },
                            ]);
                            (document.getElementById("restaurant-name") as HTMLInputElement).value = "";
                            (document.getElementById("restaurant-city") as HTMLInputElement).value = "";
                          }
                        }} className="w-full">Create restaurant</Button>
                      </div>
                    </div>
                  </div>
                )}
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead><TableHead>City</TableHead>
                      <TableHead>Staff</TableHead><TableHead>Revenue</TableHead><TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {restaurantList.map((r) => (
                      <TableRow key={r.id}>
                        <TableCell className="font-medium">{r.name}</TableCell>
                        <TableCell className="text-muted-foreground">{r.city}</TableCell>
                        <TableCell>{r.staff}</TableCell>
                        <TableCell>{formatINR(r.revenue)}</TableCell>
                        <TableCell>
                          <Badge variant={r.status === "Active" ? "default" : "secondary"}>{r.status}</Badge>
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
                {true && (
                  <div className="mb-4 p-4 border rounded-lg bg-muted/50">
                    <h4 className="font-medium mb-3">Invite User</h4>
                    <div className="grid gap-4 md:grid-cols-4">
                      <div className="space-y-1.5">
                        <label className="text-sm font-medium">Full name</label>
                        <input
                          id="invite-name"
                          className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                          placeholder="Priya Shah"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-sm font-medium">Email</label>
                        <input
                          id="invite-email"
                          type="email"
                          className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                          placeholder="priya@saffron.com"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-sm font-medium">Role</label>
                        <select
                          id="invite-role"
                          className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                        >
                          <option value="main_admin">Main Admin</option>
                          <option value="restaurant_admin">Restaurant Admin</option>
                          <option value="waiter">Waiter</option>
                          <option value="chef">Chef</option>
                          <option value="cashier">Cashier</option>
                        </select>
                      </div>
                      <div className="flex items-end">
                        <Button onClick={() => {
                          const name = (document.getElementById("invite-name") as HTMLInputElement)?.value;
                          const email = (document.getElementById("invite-email") as HTMLInputElement)?.value;
                          const role = (document.getElementById("invite-role") as HTMLSelectElement)?.value;
                          if (name && email && role) {
                            setUserList((current) => [
                              ...current,
                              {
                                id: `u-${Date.now()}`,
                                name,
                                email,
                                role: role.replace("_", " ").replace(/\b\w/g, (l) => l.toUpperCase()),
                                restaurant: "Olive & Ember",
                              },
                            ]);
                            (document.getElementById("invite-name") as HTMLInputElement).value = "";
                            (document.getElementById("invite-email") as HTMLInputElement).value = "";
                          }
                        }} className="w-full">Invite user</Button>
                      </div>
                    </div>
                  </div>
                )}
                <div className="mt-6">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead><TableHead>Role</TableHead><TableHead>Restaurant</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {userList.map((u) => (
                      <TableRow key={u.id}>
                        <TableCell>
                          <div className="font-medium">{u.name}</div>
                          <div className="text-xs text-muted-foreground">{u.email}</div>
                        </TableCell>
                        <TableCell><Badge variant="outline">{u.role}</Badge></TableCell>
                        <TableCell className="text-muted-foreground">{u.restaurant}</TableCell>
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
            <CardHeader><CardTitle className="font-display text-base">Add a restaurant</CardTitle></CardHeader>
            <CardContent className="grid gap-4 md:grid-cols-3">
              <div className="space-y-1.5">
                <label className="text-sm font-medium">Restaurant name</label>
                <input
                  id="restaurants-name"
                  className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                  placeholder="Riverside Grill"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium">City</label>
                <input
                  id="restaurants-city"
                  className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                  placeholder="Mumbai"
                />
              </div>
              <div className="flex items-end">
                <Button onClick={() => {
                  const name = (document.getElementById("restaurants-name") as HTMLInputElement)?.value;
                  const city = (document.getElementById("restaurants-city") as HTMLInputElement)?.value;
                  if (name && city) {
                    setRestaurantList((current) => [
                      ...current,
                      {
                        id: `r-${Date.now()}`,
                        name,
                        city,
                        staff: 16,
                        status: "Active",
                        revenue: 0,
                      },
                    ]);
                    (document.getElementById("restaurants-name") as HTMLInputElement).value = "";
                    (document.getElementById("restaurants-city") as HTMLInputElement).value = "";
                  }
                }} className="w-full">Create restaurant</Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="font-display text-base">Restaurant directory</CardTitle></CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead><TableHead>City</TableHead>
                    <TableHead>Staff</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {restaurantList.map((r) => (
                    <TableRow key={r.id}>
                      <TableCell className="font-medium">{r.name}</TableCell>
                      <TableCell className="text-muted-foreground">{r.city}</TableCell>
                      <TableCell>{r.staff}</TableCell>
                      <TableCell>
                        <Badge variant={r.status === "Active" ? "default" : "secondary"}>{r.status}</Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button size="icon" variant="ghost" onClick={() => setRestaurantList(prev => prev.filter(r => r.id !== r.id))}>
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
            <CardHeader><CardTitle className="font-display text-base">Invite a user</CardTitle></CardHeader>
            <CardContent className="grid gap-4 md:grid-cols-4">
              <div className="space-y-1.5">
                <label className="text-sm font-medium">Full name</label>
                <input
                  id="users-name"
                  className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                  placeholder="Priya Shah"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium">Email</label>
                <input
                  id="users-email"
                  type="email"
                  className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                  placeholder="priya@saffron.com"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium">Role</label>
                <select
                  id="users-role"
                  className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                >
                  <option value="main_admin">Main Admin</option>
                  <option value="restaurant_admin">Restaurant Admin</option>
                  <option value="waiter">Waiter</option>
                  <option value="chef">Chef</option>
                  <option value="cashier">Cashier</option>
                </select>
              </div>
              <div className="flex items-end">
                <Button onClick={() => {
                  const name = (document.getElementById("users-name") as HTMLInputElement)?.value;
                  const email = (document.getElementById("users-email") as HTMLInputElement)?.value;
                  const role = (document.getElementById("users-role") as HTMLSelectElement)?.value;
                  if (name && email && role) {
                    setUserList((current) => [
                      ...current,
                      {
                        id: `u-${Date.now()}`,
                        name,
                        email,
                        role: role.replace("_", " ").replace(/\b\w/g, (l) => l.toUpperCase()),
                        restaurant: "Olive & Ember",
                      },
                    ]);
                    (document.getElementById("users-name") as HTMLInputElement).value = "";
                    (document.getElementById("users-email") as HTMLInputElement).value = "";
                  }
                }} className="w-full">Invite user</Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="font-display text-base">Platform users</CardTitle></CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead><TableHead>Role</TableHead><TableHead>Restaurant</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {userList.map((u) => (
                    <TableRow key={u.id}>
                      <TableCell>
                        <div className="font-medium">{u.name}</div>
                        <div className="text-xs text-muted-foreground">{u.email}</div>
                      </TableCell>
                      <TableCell><Badge variant="outline">{u.role}</Badge></TableCell>
                      <TableCell className="text-muted-foreground">{u.restaurant}</TableCell>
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
            <CardHeader><CardTitle className="font-display text-base">Revenue analytics</CardTitle></CardHeader>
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
                  <Area dataKey="revenue" stroke="var(--primary)" fill="url(#rev-analytics)" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="font-display text-base">Adoption</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <div className="rounded-xl border p-4">
                <p className="text-sm font-semibold">Team onboarding</p>
                <p className="text-xs text-muted-foreground">Invite new staff members with role-based permissions.</p>
              </div>
              <div className="rounded-xl border p-4">
                <p className="text-sm font-semibold">Revenue momentum</p>
                <p className="text-xs text-muted-foreground">Revenue is trending higher as more restaurants come online.</p>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {section === "settings" && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader><CardTitle className="font-display text-base">Platform settings</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="rounded-lg border p-4">
                <p className="text-sm font-semibold">Auto role assignment</p>
                <p className="text-sm text-muted-foreground">New users can be assigned roles automatically based on their team.</p>
              </div>
              <div className="rounded-lg border p-4">
                <p className="text-sm font-semibold">Security enforcement</p>
                <p className="text-sm text-muted-foreground">Main admins can review login and audit events from one place.</p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="font-display text-base">Audit logs</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              {[
                "Main admin signed in",
                "Restaurant created: Olive & Ember",
                "User invited: Rohit Iyer (Waiter)",
                "Daily report generated",
              ].map((item) => (
                <div key={item} className="rounded-xl border border-border/80 bg-background p-3 text-sm text-muted-foreground">
                  {item}
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}
    </DashboardLayout>
  );
}
