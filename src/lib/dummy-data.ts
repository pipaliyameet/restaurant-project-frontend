// Dummy data shared across role dashboards.

export const restaurants = [
  { id: "r1", name: "Olive & Ember", city: "Mumbai", staff: 24, status: "Active", revenue: 184230 },
  { id: "r2", name: "Saffron House", city: "Delhi", staff: 18, status: "Active", revenue: 142800 },
  { id: "r3", name: "Coastal Catch", city: "Goa", staff: 12, status: "Active", revenue: 98450 },
  { id: "r4", name: "The Copper Pan", city: "Bangalore", staff: 30, status: "Paused", revenue: 76210 },
  { id: "r5", name: "Tandoor Lane", city: "Pune", staff: 16, status: "Active", revenue: 121090 },
];

export const platformUsers = [
  { id: "u1", name: "Aarav Mehta", email: "aarav@olive.com", role: "Restaurant Admin", restaurant: "Olive & Ember" },
  { id: "u2", name: "Priya Shah", email: "priya@saffron.com", role: "Restaurant Admin", restaurant: "Saffron House" },
  { id: "u3", name: "Rohit Iyer", email: "rohit@olive.com", role: "Waiter", restaurant: "Olive & Ember" },
  { id: "u4", name: "Neha Kapoor", email: "neha@coastal.com", role: "Chef", restaurant: "Coastal Catch" },
  { id: "u5", name: "Vikram Roy", email: "vikram@tandoor.com", role: "Cashier", restaurant: "Tandoor Lane" },
];

export const revenueTrend = [
  { month: "Jan", revenue: 42000 }, { month: "Feb", revenue: 48000 },
  { month: "Mar", revenue: 51000 }, { month: "Apr", revenue: 49500 },
  { month: "May", revenue: 58200 }, { month: "Jun", revenue: 62100 },
  { month: "Jul", revenue: 67800 }, { month: "Aug", revenue: 71200 },
  { month: "Sep", revenue: 69400 }, { month: "Oct", revenue: 76500 },
  { month: "Nov", revenue: 81200 }, { month: "Dec", revenue: 88900 },
];

export const userGrowth = [
  { month: "Jan", users: 120 }, { month: "Feb", users: 168 },
  { month: "Mar", users: 210 }, { month: "Apr", users: 252 },
  { month: "May", users: 318 }, { month: "Jun", users: 392 },
  { month: "Jul", users: 461 }, { month: "Aug", users: 534 },
  { month: "Sep", users: 598 }, { month: "Oct", users: 672 },
  { month: "Nov", users: 741 }, { month: "Dec", users: 820 },
];

export type MenuItem = {
  id: string; name: string; price: number; category: string; image: string; available: boolean;
};

export const menuItems: MenuItem[] = [
  { id: "m1", name: "Margherita Pizza",  price: 380, category: "Pizza",   image: "🍕", available: true },
  { id: "m2", name: "Pepperoni Pizza",   price: 460, category: "Pizza",   image: "🍕", available: true },
  { id: "m3", name: "Veg Burger",        price: 220, category: "Burgers", image: "🍔", available: true },
  { id: "m4", name: "Chicken Burger",    price: 280, category: "Burgers", image: "🍔", available: true },
  { id: "m5", name: "Caesar Salad",      price: 240, category: "Salads",  image: "🥗", available: true },
  { id: "m6", name: "Greek Salad",       price: 260, category: "Salads",  image: "🥗", available: true },
  { id: "m7", name: "Spaghetti Carbonara", price: 360, category: "Pasta", image: "🍝", available: true },
  { id: "m8", name: "Penne Arrabbiata",  price: 320, category: "Pasta",   image: "🍝", available: true },
  { id: "m9", name: "Cold Brew Coffee",  price: 180, category: "Drinks",  image: "☕", available: true },
  { id: "m10", name: "Fresh Lemonade",   price: 140, category: "Drinks",  image: "🍋", available: true },
  { id: "m11", name: "Tiramisu",         price: 240, category: "Desserts",image: "🍰", available: true },
  { id: "m12", name: "Chocolate Lava",   price: 280, category: "Desserts",image: "🍫", available: true },
];

export const menuCategories = ["All", "Pizza", "Burgers", "Salads", "Pasta", "Drinks", "Desserts"];

export const tables = Array.from({ length: 16 }, (_, i) => ({
  id: `t${i + 1}`,
  number: i + 1,
  seats: [2, 4, 4, 6][i % 4],
  status: (["available", "occupied", "reserved"] as const)[i % 3],
}));

export type OrderStatus = "pending" | "preparing" | "ready" | "served" | "billed";

export type KitchenOrder = {
  id: string;
  table: number;
  items: { name: string; qty: number; note?: string }[];
  status: OrderStatus;
  placedAt: string;
};

export const kitchenOrders: KitchenOrder[] = [
  { id: "o101", table: 5, status: "pending",   placedAt: "2 min ago",
    items: [{ name: "Margherita Pizza", qty: 2 }, { name: "Caesar Salad", qty: 1, note: "no croutons" }] },
  { id: "o102", table: 9, status: "preparing", placedAt: "6 min ago",
    items: [{ name: "Spaghetti Carbonara", qty: 1 }, { name: "Cold Brew Coffee", qty: 2 }] },
  { id: "o103", table: 2, status: "ready",     placedAt: "11 min ago",
    items: [{ name: "Chicken Burger", qty: 3 }, { name: "Fresh Lemonade", qty: 3 }] },
  { id: "o104", table: 11, status: "pending",  placedAt: "1 min ago",
    items: [{ name: "Pepperoni Pizza", qty: 1 }, { name: "Tiramisu", qty: 2 }] },
  { id: "o105", table: 7, status: "preparing", placedAt: "8 min ago",
    items: [{ name: "Penne Arrabbiata", qty: 2 }, { name: "Greek Salad", qty: 1 }] },
  { id: "o106", table: 14, status: "ready",    placedAt: "14 min ago",
    items: [{ name: "Veg Burger", qty: 2 }, { name: "Chocolate Lava", qty: 2 }] },
];

export const billableOrders = [
  { id: "o103", table: 2, waiter: "Rohit", items: [
    { name: "Chicken Burger", qty: 3, price: 280 },
    { name: "Fresh Lemonade", qty: 3, price: 140 },
  ]},
  { id: "o106", table: 14, waiter: "Anjali", items: [
    { name: "Veg Burger", qty: 2, price: 220 },
    { name: "Chocolate Lava", qty: 2, price: 280 },
  ]},
  { id: "o107", table: 6, waiter: "Rohit", items: [
    { name: "Margherita Pizza", qty: 1, price: 380 },
    { name: "Greek Salad", qty: 1, price: 260 },
    { name: "Cold Brew Coffee", qty: 2, price: 180 },
  ]},
];

export const orderHistory = [
  { id: "h201", table: 4, placedAt: "Yesterday 8:12 PM", total: 1290, items: 4, status: "Paid" },
  { id: "h202", table: 11, placedAt: "Yesterday 7:45 PM", total: 940, items: 3, status: "Paid" },
  { id: "h203", table: 5, placedAt: "Today 12:28 PM", total: 1560, items: 5, status: "Paid" },
];

export const topItems = [
  { name: "Margherita Pizza", sold: 142 },
  { name: "Chicken Burger", sold: 118 },
  { name: "Spaghetti Carbonara", sold: 96 },
  { name: "Caesar Salad", sold: 81 },
  { name: "Cold Brew Coffee", sold: 73 },
];

export const staff = [
  { id: "s1", name: "Rohit Iyer",   role: "Waiter",  shift: "Morning", phone: "+91 98xxxx" },
  { id: "s2", name: "Anjali Verma", role: "Waiter",  shift: "Evening", phone: "+91 97xxxx" },
  { id: "s3", name: "Neha Kapoor",  role: "Chef",    shift: "Morning", phone: "+91 96xxxx" },
  { id: "s4", name: "Imran Khan",   role: "Chef",    shift: "Evening", phone: "+91 95xxxx" },
  { id: "s5", name: "Vikram Roy",   role: "Cashier", shift: "Morning", phone: "+91 94xxxx" },
];

export const formatINR = (n: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n);
