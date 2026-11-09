import Link from "next/link";
import { ArrowRight, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MachineStatusBadge } from "./MachineStatusBadge";
import { formatDateTime } from "@/lib/formatters";

export type MachineListItem = {
  id: number;
  name?: string;
  slug: string;
  location?: string | null;
  status?: string;
  is_active?: boolean | number;
  can_sell?: boolean;
  last_seen_at?: string | null;
};

export function MachineCard({ machine }: { machine: MachineListItem }) {
  const canSell = Boolean(machine.can_sell);
  return (
    <article className="grid gap-6 rounded-xl border bg-card p-5 sm:grid-cols-[minmax(0,1fr)_17rem] sm:p-6">
      <div className="flex min-w-0 flex-col gap-3">
        <h2 className="text-xl font-semibold tracking-tight">{machine.name || "Máquina"}</h2>
        <p className="flex items-start gap-2 text-sm text-muted-foreground"><MapPin className="mt-0.5 size-4 shrink-0" aria-hidden="true" /><span>{machine.location || "Localização não informada"}</span></p>
        <p className="max-w-[65ch] text-sm leading-6 text-muted-foreground">{canSell ? "Consulte os produtos e preços disponíveis nesta máquina." : "As compras estão indisponíveis nesta máquina no momento. Confira a disponibilidade novamente mais tarde."}</p>
        {machine.last_seen_at ? <p className="text-xs leading-5 text-muted-foreground">Última comunicação: <span className="tabular-nums">{formatDateTime(machine.last_seen_at)}</span></p> : null}
      </div>
      <div className="flex flex-col items-start justify-between gap-5 sm:border-l sm:pl-6">
        <MachineStatusBadge status={machine.status} canSell={canSell} />
        {canSell ? <Button asChild className="w-full justify-between"><Link href={`/m/${machine.slug}`}>Ver produtos<ArrowRight aria-hidden="true" /></Link></Button> : <Button className="w-full" variant="secondary" disabled>Compra indisponível</Button>}
      </div>
    </article>
  );
}
