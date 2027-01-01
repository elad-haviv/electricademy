import { Boxes, Calculator, ClipboardCheck, GraduationCap, MessagesSquare, Newspaper } from "lucide-react";

export const NAV_ITEMS = [
  { href: "/tracks", label: "מסלולי לימוד", short: "מסלולי לימוד", icon: GraduationCap },
  { href: "/license-exam", label: "בחינות רישוי", short: "בחינות", icon: ClipboardCheck },
  { href: "/simulators", label: "סימולטורים", short: "סימולטורים", icon: Boxes },
  { href: "/tools", label: "כלים", short: "כלים", icon: Calculator },
  { href: "/community", label: "קהילה", short: "קהילה", icon: MessagesSquare },
  { href: "/articles", label: "מאמרים", short: "מאמרים", icon: Newspaper },
] as const;
