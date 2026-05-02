import { createFileRoute } from "@tanstack/react-router";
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
import { Building2, Users, DollarSign, Activity, LayoutDashboard, Settings, FileBarChart, Plus } from "lucide-react";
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
  { title: "Dashboard", url: "/admin", icon: LayoutDashboard },
  { title: "Restaurants", url: "/admin", icon: Building2 },
  { title: "Users", url: "/admin", icon: Users },
  { title: "Reports", url: "/admin", icon: FileBarChart },
  { title: "Settings", url: "/admin", icon: Settings },
];

const chartTooltip = {
  contentStyle: {
    backgroundColor: "var(--popover)",
    border: "1px solid var(--border)",
    borderRadius: 8,
    fontSize: 12,
  },
};

function AdminDashboard() {
  const totalRevenue = restaurants.reduce((s, r) => s + r.revenue, 0);
  return (
    <DashboardLayout role="main_admin" navItems={navItems} brandLabel="Developer Console">
      <PageHeader
        title="Platform Overview"
        subtitle="Monitor every restaurant on Servia in one place."
        action={<Button><Plus className="mr-2 h-4 w-4" />Add Restaurant</Button>}
      />

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <KpiCard label="Total Restaurants" value={String(restaurants.length)} icon={Building2} delta="+2 this month" index={0} />
        <KpiCard label="Active Users" value="820" icon={Users} delta="+12.4%" index={1} />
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
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="font-display text-base">Restaurants</CardTitle>
            <Button size="sm" variant="outline"><Plus className="mr-1 h-3 w-3" />New</Button>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead><TableHead>City</TableHead>
                  <TableHead>Staff</TableHead><TableHead>Revenue</TableHead><TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {restaurants.map((r) => (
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
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="font-display text-base">Recent users</CardTitle>
            <Button size="sm" variant="outline"><Plus className="mr-1 h-3 w-3" />Invite</Button>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead><TableHead>Role</TableHead><TableHead>Restaurant</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {platformUsers.map((u) => (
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
    </DashboardLayout>
  );
}
