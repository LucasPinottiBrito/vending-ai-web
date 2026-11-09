import { AccountNav } from "@/components/layout/AccountNav";
import { RouteGuard } from "@/components/layout/RouteGuard";

export default function AccountLayout({ children }: { children: React.ReactNode }) {
  return <RouteGuard><main className="mx-auto w-full max-w-5xl py-6 md:py-8"><div className="px-4"><AccountNav /></div>{children}</main></RouteGuard>;
}
