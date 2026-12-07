"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, Wallet } from "lucide-react";
import { toast } from "sonner";

import { CatalogItem, CatalogMachine } from "@/features/catalog/CatalogClient";
import { ErrorAlert } from "@/components/feedback/ErrorAlert";
import { LoadingState } from "@/components/feedback/LoadingState";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { apiRequest, getErrorMessage } from "@/lib/api";
import { getStoredSession } from "@/lib/auth";
import { formatCurrency } from "@/lib/formatters";
import { CheckoutSummary } from "./CheckoutSummary";
import { StripeCheckoutButton } from "./StripeCheckoutButton";

export function CheckoutClient({
  slug,
  slotId,
}: {
  slug: string;
  slotId: string;
}) {
  const router = useRouter();
  const [machine, setMachine] = useState<CatalogMachine | null>(null);
  const [item, setItem] = useState<CatalogItem | null>(null);
  const [balance, setBalance] = useState<number | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [stripeMachine, setStripeMachine] = useState<number | null>(null);

  useEffect(() => {
    async function load() {
      try {
        const session = getStoredSession();
        const [catalogRes, balanceRes, stripeRes] = await Promise.all([
          apiRequest<{ machine: CatalogMachine; items: CatalogItem[] }>(
            `/api/machines/slug/${slug}/catalog`,
            { token: null },
          ),
          session ? apiRequest<{ wallet: { balance_cents: number } }>(
            "/api/wallet/balance", { token: session.token },
          ).catch(() => null) : null,
          apiRequest<{ enabled: boolean; machine_id: number | null }>(
            "/api/checkout/stripe", { token: null },
          ).catch(() => null),
        ]);

        setMachine(catalogRes.data.machine);
        setStripeMachine(stripeRes?.data.enabled ? stripeRes.data.machine_id : null);
        setItem(
          catalogRes.data.items.find(
            (candidate) => Number(candidate.slot_id) === Number(slotId),
          ) ?? null,
        );

        if (balanceRes) {
          setBalance(balanceRes.data.wallet.balance_cents);
        }
      } catch (caught) {
        setError(caught);
      } finally {
        setIsLoading(false);
      }
    }

    load();
  }, [slotId, slug]);

  async function checkout() {
    const session = getStoredSession();

    if (!session) {
      router.push(`/login?returnTo=${encodeURIComponent(`/m/${slug}/checkout/${slotId}`)}`);
      return;
    }

    if (!item || !machine) {
      return;
    }

    if (balance !== null && balance < item.price_cents) {
      toast.error("Saldo insuficiente");
      return;
    }

    if (!machine.can_sell) {
      toast.error("Maquina offline. Aguarde um novo heartbeat para comprar.");
      return;
    }

    setIsSubmitting(true);

    try {
      const response = await apiRequest<{ sale: { id: number } }>(
        "/api/sales/checkout",
        {
          method: "POST",
          body: {
            machine_id: machine.id,
            slot_id: item.slot_id,
            product_id: item.product_id,
          },
          headers: {
            "Idempotency-Key":
              typeof crypto !== "undefined" && "randomUUID" in crypto
                ? crypto.randomUUID()
                : `checkout-${item.slot_id}-${Date.now()}`,
          },
        },
      );

      toast.success("Compra autorizada");
      router.push(`/purchase/${response.data.sale.id}`);
    } catch (caught) {
      toast.error(getErrorMessage(caught));
    } finally {
      setIsSubmitting(false);
    }
  }

  if (isLoading) {
    return <LoadingState label="Carregando detalhes da compra..." />;
  }

  if (error) {
    return <ErrorAlert error={error} />;
  }

  if (!item || !machine) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Item ou maquina indisponivel</CardTitle>
          <CardDescription>
            Nao foi possivel carregar os dados para esta compra.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild variant="outline">
            <Link href={`/m/${slug}`}>Voltar ao catalogo</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  const hasBalance = balance === null || balance >= item.price_cents;
  const isMachineOnline = machine.can_sell;

  return (
    <div className="flex flex-col gap-6">
      <CheckoutSummary
        item={item}
        machineName={machine.name}
        machineLocation={machine.location}
      />

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Wallet className="h-5 w-5 text-muted-foreground" />
              <CardTitle className="text-lg">Pagamento</CardTitle>
            </div>
            {balance !== null ? (
              <p className="font-semibold">{formatCurrency(balance)}</p>
            ) : null}
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {stripeMachine === machine.id && (
            <StripeCheckoutButton
              key={`${machine.id}:${item.slot_id}:${item.product_id}`}
              machineId={machine.id}
              slotId={item.slot_id}
              productId={item.product_id}
              available={item.available_for_sale > 0 && isMachineOnline}
            />
          )}
          {!hasBalance ? (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>Saldo insuficiente</AlertTitle>
              <AlertDescription className="flex flex-col gap-2">
                Voce precisa de mais{" "}
                {formatCurrency(item.price_cents - (balance || 0))} para esta
                compra.
                <Button asChild size="sm" variant="outline" className="w-fit">
                  <Link href="/account/wallet/topup">Recarregar agora</Link>
                </Button>
              </AlertDescription>
            </Alert>
          ) : null}

          {!isMachineOnline ? (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>Maquina offline</AlertTitle>
              <AlertDescription>
                A maquina nao recebeu heartbeat no ultimo minuto. A compra sera
                liberada quando a conexao MQTT voltar.
              </AlertDescription>
            </Alert>
          ) : null}

          <Button
            className="w-full"
            size="lg"
            onClick={checkout}
            disabled={
              isSubmitting ||
              item.available_for_sale <= 0 ||
              !hasBalance ||
              !isMachineOnline
            }
          >
            {isSubmitting ? "Autorizando..." : stripeMachine === machine.id ? "Pagar com carteira" : "Confirmar e comprar"}
          </Button>

          <p className="text-center text-xs text-muted-foreground">
            Ao confirmar, seu saldo sera debitado e a retirada sera iniciada.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
