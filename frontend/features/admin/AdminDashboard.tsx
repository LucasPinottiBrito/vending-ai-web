"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AlertCircle, ArrowUpRight, BarChart3, Boxes, FileText, MonitorCog, Package, Receipt, Users, WalletCards } from "lucide-react";
import { AdminShell } from "@/components/layout/AdminShell";
import { PageHeader } from "@/components/layout/PageHeader";
import { apiRequest } from "@/lib/api";
import { formatCurrency } from "@/lib/formatters";
import { LoadingState } from "@/components/feedback/LoadingState";
import { ErrorAlert } from "@/components/feedback/ErrorAlert";
import { cn } from "@/lib/utils";

type DashboardSummary = {
  total_sales: number;
  total_revenue_cents: number;
  product_count: number;
  machine_count: number;
  low_stock_count: number;
  recent_failure_count: number;
};

const navigationItems = [
  { href: "/admin/machines", title: "Máquinas", description: "Equipamentos e slots", icon: MonitorCog },
  { href: "/admin/products", title: "Produtos", description: "Catálogo e imagens", icon: Package },
  { href: "/admin/inventory", title: "Inventário", description: "Estoque e alertas", icon: Boxes },
  { href: "/admin/sales", title: "Vendas", description: "Histórico e status", icon: Receipt },
  { href: "/admin/users", title: "Usuários", description: "Perfis e acessos", icon: Users },
  { href: "/admin/payments", title: "Pagamentos", description: "Recargas de teste e status", icon: WalletCards },
  { href: "/admin/reports", title: "Relatórios", description: "Exportação de vendas em PDF", icon: FileText },
  { href: "/admin/charts", title: "Gráficos", description: "Análise de desempenho", icon: BarChart3 },
];

export function AdminDashboard() {
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    apiRequest<DashboardSummary>("/api/admin/dashboard/summary")
      .then(res => setSummary(res.data))
      .catch(err => setError(err))
      .finally(() => setIsLoading(false));
  }, []);

  if (isLoading) return <AdminShell><LoadingState label="Carregando resumo do dashboard..." /></AdminShell>;
  if (error) return <AdminShell><ErrorAlert error={error} /></AdminShell>;

  const metrics = [
    { title: "Vendas totais", value: summary?.total_sales, detail: "Volume acumulado" },
    { title: "Receita total", value: formatCurrency(summary?.total_revenue_cents || 0), detail: "Receita bruta" },
    { title: "Máquinas ativas", value: summary?.machine_count, detail: "Equipamentos cadastrados e ativos" },
    { title: "Estoque baixo", value: summary?.low_stock_count, detail: "Itens abaixo do mínimo", warning: Boolean(summary?.low_stock_count) },
    { title: "Falhas recentes", value: summary?.recent_failure_count, detail: "Nas últimas 24 horas", danger: Boolean(summary?.recent_failure_count) },
    { title: "Produtos", value: summary?.product_count, detail: "Cadastrados e ativos" },
  ];

  return (
    <AdminShell>
      <PageHeader title="Painel Administrativo" description="Acompanhe os resultados e acesse a operação da plataforma." />
      <section aria-label="Resumo da plataforma" className="overflow-hidden rounded-xl border bg-card">
        <dl className="grid grid-cols-2 xl:grid-cols-3">
          {metrics.map(metric => <div key={metric.title} className={cn("flex min-w-0 flex-col gap-2 border-r border-b p-4 last:border-b-0 sm:p-5", metric.warning && "bg-[var(--warning-surface)]", metric.danger && "bg-destructive/5")}>
            <dt className="flex items-center gap-2 text-sm text-muted-foreground">{metric.title}{metric.warning || metric.danger ? <AlertCircle aria-hidden="true" className={cn("size-4", metric.danger ? "text-destructive" : "text-[var(--warning)]")} /> : null}</dt>
            <dd className={cn("break-words text-2xl font-semibold tracking-tight tabular-nums", metric.danger && "text-destructive", metric.warning && "text-[var(--warning)]")}>{metric.value ?? "—"}</dd>
            <dd className="text-xs leading-5 text-muted-foreground">{metric.detail}</dd>
          </div>)}
        </dl>
      </section>
      <section className="mt-2">
        <h2 className="mb-4 text-lg font-semibold">Módulos de Gerenciamento</h2>
        <div className="grid gap-x-8 sm:grid-cols-2">
          {navigationItems.map(({ href, title, description, icon: Icon }) => <Link key={href} href={href} className="group flex items-center gap-3 border-b py-4 transition-colors hover:text-primary">
            <Icon className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" /><div className="min-w-0 flex-1"><h3 className="text-sm font-semibold">{title}</h3><p className="mt-0.5 text-sm text-muted-foreground">{description}</p></div><ArrowUpRight className="size-4 shrink-0 text-muted-foreground group-hover:text-primary" aria-hidden="true" />
          </Link>)}
        </div>
      </section>
    </AdminShell>
  );
}
