import { MachineSelector } from "@/features/machines/MachineSelector";
import { QrCode } from "lucide-react";

export default function CatalogoPage() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-8 px-4 py-(--space-page)">
      <section className="grid gap-6 border-b pb-8 md:grid-cols-[1fr_18rem] md:items-end">
        <div className="flex flex-col gap-3">
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Escolha uma máquina</h1>
          <p className="max-w-[58ch] text-base leading-7 text-muted-foreground">Encontre a máquina mais próxima, consulte os produtos e escolha o que levar.</p>
        </div>
        <div className="flex items-start gap-3 rounded-xl bg-secondary p-4 text-secondary-foreground">
          <QrCode className="mt-1 size-6 shrink-0" aria-hidden="true" />
          <p className="text-sm leading-6">Já está na máquina? Leia o QR Code dela para abrir o catálogo direto.</p>
        </div>
      </section>
      <MachineSelector />
    </main>
  );
}
