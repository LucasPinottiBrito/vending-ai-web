"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ApiClientError, apiRequest } from "@/lib/api";
import { formatCurrency } from "@/lib/formatters";
import { orderTokenKey, type StripeOrder } from "./StripeCheckoutButton";

function statusText(order: StripeOrder) {
  if (order.payment_status === "REFUNDED") return "Reembolso confirmado.";
  if (order.payment_status === "REFUND_PENDING") return "Reembolso em andamento.";
  if (order.payment_status === "EXPIRED") return "O prazo de pagamento terminou.";
  if (order.payment_status === "REVIEW" || order.delivery_status === "REVIEW") return "Pedido em revisão. Informe a referência ao suporte.";
  if (order.delivery_status === "DELIVERED") return "Produto entregue.";
  if (order.payment_status === "PAID") return "Pagamento confirmado. Aguarde a retirada.";
  if (order.payment_status === "PIX_PENDING") return "Aguardando a confirmação do Pix.";
  return "Aguardando pagamento.";
}

export function StripeOrderStatus({ id }: { id: string }) {
  const [order, setOrder] = useState<StripeOrder>();
  const [message, setMessage] = useState("Consultando pedido…");
  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    async function load() {
      try {
        const token = sessionStorage.getItem(orderTokenKey(id));
        if (!token) {
          setMessage("Abra o pedido no mesmo navegador usado para pagar.");
          return;
        }
        const { data } = await apiRequest<StripeOrder>(`/api/checkout/stripe/${id}`, { token });
        if (cancelled) return;
        setOrder(data);
        setMessage(statusText(data));
        if (!["CREATING", "OPEN", "PIX_PENDING"].includes(data.payment_status)) {
          const attempt = sessionStorage.getItem(`${orderTokenKey(id)}:attempt`);
          if (attempt && sessionStorage.getItem(attempt) === token) sessionStorage.removeItem(attempt);
        }
        if (data.delivery_status === "DELIVERED" || data.payment_status === "REFUNDED") return;
      } catch (error) {
        if (cancelled) return;
        if (error instanceof ApiClientError && error.status === 404) {
          setMessage("Pedido não encontrado neste navegador.");
          return;
        }
        setMessage("Conexão indisponível. Tentando novamente…");
      }
      timer = setTimeout(load, 3000);
    }
    void load();
    return () => { cancelled = true; clearTimeout(timer); };
  }, [id]);

  return (
    <Card className="mx-auto w-full max-w-lg">
      <CardContent className="space-y-4">
        {order && <p>{order.product_name} • {formatCurrency(order.amount_cents)}</p>}
        <p role="status">{message}</p>
        <p className="break-all text-xs text-muted-foreground">Referência {id}</p>
        {order?.checkout_url && <Button asChild><a href={order.checkout_url}>Continuar pagamento</a></Button>}
        <Button asChild variant="outline"><Link href="/catalogo">Voltar ao catálogo</Link></Button>
      </CardContent>
    </Card>
  );
}
