import { PurchaseStatusClient } from "@/features/orders/PurchaseStatusClient";

export default async function PurchasePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return <PurchaseStatusClient id={id} />;
}
