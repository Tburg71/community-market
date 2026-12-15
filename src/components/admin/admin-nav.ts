import type { LucideIcon } from "lucide-react";
import {
  AlertTriangle,
  BarChart3,
  Bug,
  ClipboardList,
  Gavel,
  Image,
  KeyRound,
  LayoutDashboard,
  ListOrdered,
  MessageSquare,
  Package,
  Scale,
  Settings,
  Shield,
  ShoppingBag,
  Sparkles,
  Users,
  Wrench,
} from "lucide-react";

export type AdminNavItem = {
  label: string;
  href: string;
  icon: LucideIcon;
  founderOnly?: boolean;
};

export const ADMIN_NAV_ITEMS: AdminNavItem[] = [
  { label: "Triage", href: "/admin", icon: LayoutDashboard },
  { label: "Users", href: "/admin/users", icon: Users },
  { label: "Stores", href: "/admin/products", icon: ShoppingBag },
  { label: "Batches", href: "/admin/batches", icon: Package },
  { label: "Orders", href: "/admin/orders", icon: ClipboardList },
  { label: "Queues", href: "/admin/queues", icon: ListOrdered },
  { label: "Auctions", href: "/admin/auctions", icon: Gavel },
  { label: "Moderation", href: "/admin/moderation", icon: Shield },
  { label: "Disputes", href: "/admin/disputes", icon: Scale },
  { label: "Feedback", href: "/admin/feedback", icon: MessageSquare },
  { label: "Problem reports", href: "/admin/problem-reports", icon: Bug },
  { label: "Subscriptions", href: "/admin/subscriptions", icon: Sparkles },
  { label: "Media", href: "/admin/media", icon: Image },
  { label: "Keyword alerts", href: "/admin/keywords", icon: KeyRound },
  { label: "Skills wanted", href: "/admin/skills", icon: Wrench },
  { label: "Transparency", href: "/admin/transparency", icon: BarChart3 },
  { label: "Audit log", href: "/admin/audit", icon: AlertTriangle },
  { label: "Settings", href: "/admin/settings", icon: Settings, founderOnly: true },
];