import { CircleCheck, CircleX } from "lucide-react";

import { Badge } from "@/components/ui/badge";

type MachineStatusBadgeProps = {
  status?: string;
  canSell?: boolean;
};

export function MachineStatusBadge({ status = "OFFLINE", canSell = false }: MachineStatusBadgeProps) {
  const Icon = canSell ? CircleCheck : CircleX;

  return (
    <Badge variant="outline" className={canSell ? "w-fit gap-1.5 border-transparent bg-[var(--success-surface)] px-2.5 py-1 text-[var(--success)]" : "w-fit gap-1.5 border-transparent bg-[var(--warning-surface)] px-2.5 py-1 text-[var(--warning)]"}>
      <Icon data-icon="inline-start" />
      {canSell ? "Online" : status === "MAINTENANCE" ? "Em manutenção" : status === "ONLINE" ? "Sem comunicação" : "Offline"}
    </Badge>
  );
}
