"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { apiRequest, getErrorMessage } from "@/lib/api";

export type StripeOrder = {
  id: string;
  product_name: string;
  amount_cents: number;
  payment_status: string;
  delivery_status: string;
  checkout_url: string | null;
};

export function orderTokenKey(id: string) {
  return `stripe-visitor:${id}`;
}

export function StripeCheckoutButton({ machineId, slotId, productId, available }: {
  machineId: number;
  slotId: number;
  productId: number;
  available: boolean;
}) {
  const router = useRouter();
  const busy = useRef(false);
  const [submitting, setSubmitting] = useState(false);
  const attemptKey = `stripe-attempt:${machineId}:${slotId}:${productId}`;
  const [canResume, setCanResume] = useState(
    () => typeof window !== "undefined" && Boolean(sessionStorage.getItem(attemptKey)),
  );

  async function pay() {
    if (busy.current) return;
    busy.current = true;
    setSubmitting(true);
    try {
      // getRandomValues is available when the LAN demo runs over HTTP.
      const token = sessionStorage.getItem(attemptKey) || Array.from(
        crypto.getRandomValues(new Uint8Array(32)), (byte) => byte.toString(16).padStart(2, "0"),
      ).join("");
      sessionStorage.setItem(attemptKey, token);
      setCanResume(true);
      const { data } = await apiRequest<StripeOrder>("/api/checkout/stripe", {
        method: "POST", token,
        body: { machine_id: machineId, slot_id: slotId, product_id: productId },
      });
      sessionStorage.setItem(orderTokenKey(data.id), token);
      sessionStorage.setItem(`${orderTokenKey(data.id)}:attempt`, attemptKey);
      if (data.checkout_url) {
        window.location.assign(data.checkout_url);
        return;
      }
      if (data.payment_status !== "CREATING") sessionStorage.removeItem(attemptKey);
      router.push(`/checkout/stripe/${data.id}`);
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setSubmitting(false);
      busy.current = false;
    }
  }

  return (
    <Button className="w-full" size="lg" disabled={submitting || (!available && !canResume)} onClick={pay}>
      {submitting ? "Abrindo pagamento…" : "Pagar com Stripe (teste)"}
    </Button>
  );
}
