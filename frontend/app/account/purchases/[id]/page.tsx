import { PurchaseStatusClient } from "@/features/orders/PurchaseStatusClient";

export default async function PurchaseDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return <PurchaseStatusClient id={id} />;
}
