"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, Boxes, Download, FileText, LayoutDashboard, Menu, MonitorCog, Package, Receipt, ScrollText, Users, WalletCards, Zap } from "lucide-react";
import { AdminBreadcrumbs } from "./AdminBreadcrumbs";
import { RouteGuard } from "./RouteGuard";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

const adminLinks = [
  { href: "/admin", label: "Painel", icon: LayoutDashboard },
  { href: "/admin/machines", label: "Máquinas", icon: MonitorCog },
  { href: "/admin/products", label: "Produtos", icon: Package },
  { href: "/admin/inventory", label: "Estoque", icon: Boxes },
  { href: "/admin/users", label: "Usuários", icon: Users },
  { href: "/admin/sales", label: "Vendas", icon: Receipt },
  { href: "/admin/payments", label: "Pagamentos", icon: WalletCards },
  { href: "/admin/import-export", label: "Importar / Exportar", icon: Download },
  { href: "/admin/reports", label: "Relatórios", icon: FileText },
  { href: "/admin/charts", label: "Indicadores", icon: BarChart3 },
  { href: "/admin/logs", label: "Atividades / XML", icon: ScrollText },
  { href: "/admin/events", label: "Eventos", icon: Zap },
];

function AdminNavigation({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  return <nav aria-label="Navegação administrativa" className="flex flex-col gap-1 p-3">{adminLinks.map(item => {
    const active = item.href === "/admin" ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
    const Icon = item.icon;
    return <Link key={item.href} href={item.href} onClick={onNavigate} aria-current={active ? "page" : undefined} className="flex min-h-11 items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors"><Icon className="size-4 shrink-0" aria-hidden="true" />{item.label}</Link>;
  })}</nav>;
}

export function AdminShell({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <RouteGuard adminOnly>
      <div className="mx-auto grid w-full max-w-6xl gap-6 px-4 py-6 md:grid-cols-[216px_minmax(0,1fr)] md:gap-8 md:py-8">
        <aside className="admin-navigation hidden self-start rounded-xl md:sticky md:top-24 md:block"><h2 className="border-b border-sidebar-border px-6 py-5 font-semibold">Administração</h2><AdminNavigation /></aside>
        <div className="md:hidden">
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild><Button variant="outline" className="w-full justify-start"><Menu aria-hidden="true" />Menu administrativo</Button></SheetTrigger>
            <SheetContent side="left" className="admin-navigation w-[min(20rem,calc(100%-2rem))] overflow-y-auto">
              <SheetHeader><SheetTitle className="text-sidebar-foreground">Administração</SheetTitle><SheetDescription className="text-sidebar-foreground">Acesse os módulos da plataforma.</SheetDescription></SheetHeader><AdminNavigation onNavigate={() => setOpen(false)} />
            </SheetContent>
          </Sheet>
        </div>
        <main className="flex min-w-0 flex-col gap-6"><AdminBreadcrumbs />{children}</main>
      </div>
    </RouteGuard>
  );
}
