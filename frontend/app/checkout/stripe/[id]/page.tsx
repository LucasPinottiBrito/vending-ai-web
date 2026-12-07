import { StripeOrderStatus } from "@/features/orders/checkout/StripeOrderStatus";
import { PageHeader } from "@/components/layout/PageHeader";

export default async function StripeCheckoutPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <main className="mx-auto flex w-full max-w-lg flex-1 flex-col gap-5 px-4 py-6">
      <PageHeader title="Pedido de teste" />
      <StripeOrderStatus id={id} />
    </main>
  );
}
