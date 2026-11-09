"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Receipt, User, Wallet } from "lucide-react";
import { cn } from "@/lib/utils";

const links = [
  { href: "/account", label: "Resumo", icon: User },
  { href: "/account/wallet", label: "Carteira", icon: Wallet },
  { href: "/account/purchases", label: "Compras", icon: Receipt },
];
export function AccountNav() {
  const pathname = usePathname();
  return <nav aria-label="Minha conta" className="grid grid-cols-3 gap-1 rounded-xl border bg-card p-1.5 sm:flex sm:w-fit">{links.map(({ href, label, icon: Icon }) => {
    const active = href === "/account" ? pathname === href : pathname.startsWith(href);
    return <Link key={href} href={href} aria-current={active ? "page" : undefined} className={cn("flex min-h-11 items-center justify-center gap-2 rounded-lg px-2 text-sm font-medium transition-colors sm:px-5", active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground")}><Icon className="size-4" aria-hidden="true" />{label}</Link>;
  })}</nav>;
}
