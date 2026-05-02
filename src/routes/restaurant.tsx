import { createFileRoute } from "@tanstack/react-router";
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
import { menuItems, staff, topItems, formatINR } from "@/lib/dummy-data";

export const Route = createFileRoute("/restaurant")({
  head: () => ({ meta: [{ title: "Restaurant Admin — Servia" }] }),
  component: () => (
    <RoleGuard allow="restaurant_admin">
      <RestaurantDashboard />
    </RoleGuard>
  ),
});

const navItems: NavItem[] = [
  { title: "Dashboard", url: "/restaurant", icon: LayoutDashboard },
  { title: "Menu", url: "/restaurant", icon: UtensilsCrossed },
  { title: "Orders", url: "/restaurant", icon: ListOrdered },
  { title: "Staff", url: "/restaurant", icon: Users },
  { title: "Reports", url: "/restaurant", icon: FileBarChart },
];

function RestaurantDashboard() {
  return (
    <DashboardLayout role="restaurant_admin" navItems={navItems} brandLabel="Olive & Ember">
      <PageHeader
        title="Restaurant Dashboard"
        subtitle="Today's performance, menu and team at a glance."
      />

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <KpiCard label="Today's Orders" value="86" icon={ShoppingBag} delta="+12 vs yesterday" index={0} />
        <KpiCard label="Revenue Today" value={formatINR(48230)} icon={DollarSign} delta="+9.4%" index={1} />
        <KpiCard label="Active Staff" value={String(staff.length)} icon={Users} delta="On shift" index={2} />
        <KpiCard label="Avg. Rating" value="4.7" icon={Star} delta="+0.2" index={3} />
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle className="font-display text-base">Top selling items</CardTitle></CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={topItems} margin={{ left: -10, right: 8, top: 8, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="name" stroke="var(--muted-foreground)" fontSize={11} interval={0} />
                <YAxis stroke="var(--muted-foreground)" fontSize={11} />
                <Tooltip
                  contentStyle={{ backgroundColor: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12 }}
                />
                <Bar dataKey="sold" fill="var(--primary)" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="font-display text-base">Staff on shift</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {staff.slice(0, 5).map((s) => (
              <div key={s.id} className="flex items-center justify-between rounded-lg border p-3">
                <div>
                  <p className="text-sm font-medium">{s.name}</p>
                  <p className="text-xs text-muted-foreground">{s.role} · {s.shift}</p>
                </div>
                <Badge variant="secondary">{s.shift}</Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="font-display text-base">Menu management</CardTitle>
            <Button size="sm"><Plus className="mr-1 h-3 w-3" />Add item</Button>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Item</TableHead><TableHead>Category</TableHead>
                  <TableHead>Price</TableHead><TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {menuItems.slice(0, 6).map((m) => (
                  <TableRow key={m.id}>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <span className="text-xl">{m.image}</span>
                        <span className="font-medium">{m.name}</span>
                      </div>
                    </TableCell>
                    <TableCell><Badge variant="outline">{m.category}</Badge></TableCell>
                    <TableCell>{formatINR(m.price)}</TableCell>
                    <TableCell className="text-right">
                      <Button size="icon" variant="ghost"><Edit className="h-4 w-4" /></Button>
                      <Button size="icon" variant="ghost"><Trash2 className="h-4 w-4 text-destructive" /></Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="font-display text-base">Staff directory</CardTitle>
            <Button size="sm" variant="outline"><Plus className="mr-1 h-3 w-3" />Add staff</Button>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead><TableHead>Role</TableHead>
                  <TableHead>Shift</TableHead><TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {staff.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell className="font-medium">{s.name}</TableCell>
                    <TableCell><Badge variant="outline">{s.role}</Badge></TableCell>
                    <TableCell className="text-muted-foreground">{s.shift}</TableCell>
                    <TableCell className="text-right">
                      <Button size="icon" variant="ghost"><Edit className="h-4 w-4" /></Button>
                      <Button size="icon" variant="ghost"><Trash2 className="h-4 w-4 text-destructive" /></Button>
                    </TableCell>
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
