"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ChevronDown, LayoutDashboard, LogOut, Menu, ShoppingBag, User, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useAuth } from "@/hooks/useAuth";

type NavigationItem = { href: string; label: string };

function HeaderLinks({ items, onNavigate }: { items: NavigationItem[]; onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Navegação principal" className="flex flex-col gap-1 lg:flex-row lg:items-center">
      {items.map(item => {
        const purchaseRoute = pathname.startsWith("/m/") || pathname.startsWith("/machine/");
        const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href) || (item.href === "/catalogo" && purchaseRoute);
        return (
          <Button key={item.href} asChild variant={active ? "secondary" : "ghost"} className="justify-start lg:justify-center">
            <Link href={item.href} aria-current={active ? "page" : undefined} onClick={onNavigate}>{item.label}</Link>
          </Button>
        );
      })}
    </nav>
  );
}

export function AppHeader() {
  const router = useRouter();
  const { user, isAuthenticated, isAdmin, isLoading, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const items: NavigationItem[] = [{ href: "/", label: "Início" }, { href: "/catalogo", label: "Comprar" }];
  if (!isLoading && isAuthenticated) items.push({ href: "/account", label: "Minha conta" });
  if (!isLoading && isAuthenticated && isAdmin) items.push({ href: "/admin", label: "Administração" });

  async function handleLogout() {
    await logout();
    router.push("/login");
  }

  return (
    <header className="sticky top-0 z-40 border-b bg-card">
      <a href="#conteudo" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-primary focus:p-3 focus:text-primary-foreground">Pular para o conteúdo</a>
      <div className="mx-auto flex h-18 w-full max-w-6xl items-center justify-between gap-2 px-4 lg:grid lg:grid-cols-[auto_minmax(0,1fr)_auto] lg:gap-8">
        <div className="flex min-w-0 items-center gap-2">
          <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
            <SheetTrigger asChild><Button variant="ghost" size="icon" className="lg:hidden" aria-label="Abrir menu"><Menu aria-hidden="true" /></Button></SheetTrigger>
            <SheetContent side="left" className="w-[min(20rem,calc(100%-2rem))]">
              <SheetHeader><SheetTitle>Vending AI</SheetTitle><SheetDescription>Escolha seu próximo destino.</SheetDescription></SheetHeader>
              <div className="px-4"><HeaderLinks items={items} onNavigate={() => setMenuOpen(false)} /></div>
            </SheetContent>
          </Sheet>
          <Link href="/" aria-label="Vending AI — início" className="flex items-center gap-2.5 rounded-md font-semibold tracking-tight">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground"><ShoppingBag className="size-5" aria-hidden="true" /></span><span className="whitespace-nowrap">Vending AI</span>
          </Link>
        </div>
        <div className="hidden lg:block"><HeaderLinks items={items} /></div>
        <div className="flex shrink-0 items-center">
          {isLoading ? <span role="status" className="h-11 w-24 rounded-lg bg-muted"><span className="sr-only">Carregando sessão</span></span> : isAuthenticated ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" className="max-w-36 gap-2 px-3 sm:max-w-56" aria-label={user?.name}><User aria-hidden="true" /><span className="max-w-20 truncate sm:max-w-40">{user?.name}</span><ChevronDown className="hidden sm:block" aria-hidden="true" /></Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="max-w-[calc(100vw-2rem)] min-w-56">
                <DropdownMenuLabel className="break-all">{user?.email}</DropdownMenuLabel><DropdownMenuSeparator />
                <DropdownMenuItem asChild><Link href="/account"><User aria-hidden="true" />Minha conta</Link></DropdownMenuItem>
                <DropdownMenuItem asChild><Link href="/account/wallet"><Wallet aria-hidden="true" />Carteira</Link></DropdownMenuItem>
                {isAdmin ? <DropdownMenuItem asChild><Link href="/admin"><LayoutDashboard aria-hidden="true" />Administração</Link></DropdownMenuItem> : null}
                <DropdownMenuSeparator /><DropdownMenuItem onClick={handleLogout}><LogOut aria-hidden="true" />Sair</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : <Button asChild><Link href="/login"><User aria-hidden="true" />Entrar</Link></Button>}
        </div>
      </div>
    </header>
  );
}
