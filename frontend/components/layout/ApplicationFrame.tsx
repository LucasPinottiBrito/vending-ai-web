"use client";
import { usePathname } from "next/navigation";
import { AppHeader } from "./AppHeader";

export function ApplicationFrame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const account = pathname === "/account" || pathname.startsWith("/account/");
  return <div className="flex min-h-screen flex-col"><AppHeader /><div id="conteudo" tabIndex={-1} className={`flex flex-1 flex-col outline-none ${account ? "account-surface" : ""}`}>{children}</div></div>;
}
