"use client";

import { useEffect, useState } from "react";
import { ApiClientError, apiRequest } from "@/lib/api";
import { formatCurrency } from "@/lib/formatters";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

type Order = {
  id: string;
  sale_id: number;
  product_name: string;
  amount_cents: number;
  payment_status: string;
  delivery_status: string;
};

const statusLabels: Record<string, string> = {
  CREATING: "Criando checkout", OPEN: "Aguardando pagamento", PIX_PENDING: "Pix pendente",
  PAID: "Pago", EXPIRED: "Expirado", REFUND_PENDING: "Reembolso pendente", REFUNDED: "Reembolsado",
  REVIEW: "Em revisão", WAITING: "Aguardando", DISPENSING: "Em retirada", DELIVERED: "Entregue", FAILED: "Falha",
};

export function StripePaymentsAdmin() {
  const [orders, setOrders] = useState<Order[]>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    apiRequest<{ orders: Order[] }>("/api/admin/checkout/stripe")
      .then(({ data }) => { if (active) setOrders(data.orders); })
      .catch((error) => {
        if (active && !(error instanceof ApiClientError && error.status === 404)) setFailed(true);
      });
    return () => { active = false; };
  }, []);

  if (!orders && !failed) return null;
  return (
    <Card>
      <CardHeader><CardTitle>Stripe de teste</CardTitle></CardHeader>
      <CardContent>
        {failed ? <p>Não foi possível carregar os pedidos Stripe.</p> : !orders?.length ? (
          <p className="text-muted-foreground">Nenhum pedido de teste.</p>
        ) : (
          <Table>
            <TableHeader><TableRow>
              <TableHead>Pedido</TableHead><TableHead>Cliente</TableHead>
              <TableHead>Valor</TableHead><TableHead>Pagamento</TableHead><TableHead>Retirada</TableHead>
            </TableRow></TableHeader>
            <TableBody>
              {orders.map((order) => (
                <TableRow key={order.id}>
                  <TableCell>
                    <p>#{order.sale_id} · {order.product_name}</p>
                    <p className="font-mono text-xs text-muted-foreground">{order.id}</p>
                  </TableCell>
                  <TableCell>Visitante</TableCell>
                  <TableCell>{formatCurrency(order.amount_cents)}</TableCell>
                  <TableCell>{statusLabels[order.payment_status] || order.payment_status}</TableCell>
                  <TableCell>{statusLabels[order.delivery_status] || order.delivery_status}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
