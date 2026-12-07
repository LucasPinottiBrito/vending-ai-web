const { X509Certificate } = require("node:crypto");
const { Agent } = require("node:https");
const { rootCertificates } = require("node:tls");
const Stripe = require("stripe");

const PIX_SECONDS = 240;

function stripeSettings(env = process.env) {
  const enabled = env.STRIPE_TEST_ENABLED === "true";
  const key = env.STRIPE_API_KEY;
  const validKey = /^(rk|sk)_test_\S+$/.test(key || "");
  const secret = env.STRIPE_WEBHOOK_SECRET;
  const webhookSecret = /^whsec_\S+$/.test(secret || "") ? secret : undefined;
  const caPem = env.STRIPE_CA_PEM?.trim();
  // Existing orders use the checkout settings stored on the order.
  if (!enabled) return validKey ? { enabled, key, webhookSecret, caPem } : null;

  const paymentConfiguration = env.STRIPE_PAYMENT_CONFIGURATION;
  const returnUrl = new URL(env.STRIPE_RETURN_ORIGIN || "http://localhost:3000");
  const machineId = Number(env.STRIPE_MACHINE_ID || 1);

  if (!validKey || (secret && !webhookSecret) || !/^pmc_\w+$/.test(paymentConfiguration || "") ||
      !["http:", "https:"].includes(returnUrl.protocol) || returnUrl.username || returnUrl.password ||
      returnUrl.href !== returnUrl.origin + "/" || !Number.isSafeInteger(machineId) || machineId <= 0) {
    throw new Error("Invalid Stripe test settings. See docs/usage/stripe-test.md.");
  }
  return { enabled, key, webhookSecret, caPem, paymentConfiguration, returnOrigin: returnUrl.origin, machineId };
}

function stripeAgent(caPem) {
  if (!caPem) return undefined;

  try {
    if (!new X509Certificate(caPem).ca) throw new Error("Expected a CA certificate");
  } catch {
    throw new Error("STRIPE_CA_PEM must contain a valid CA certificate in PEM format.");
  }
  return new Agent({ ca: [...rootCertificates, caPem], keepAlive: true });
}

function stripeErrorDetails(error) {
  // Stripe SDK errors can carry headers, credentials, and payment details.
  const type = [error?.type, error?.name].find((value) =>
    typeof value === "string" && /^[A-Za-z][A-Za-z0-9]{0,63}$/.test(value));
  const code = [error?.code, error?.detail?.code, error?.cause?.code].find((value) =>
    typeof value === "string" && /^(?:[A-Z_]{2,64}|[a-z]+(?:_[a-z]+)+)$/.test(value));
  const status = error?.statusCode;
  const requestId = error?.requestId;
  return {
    type: type || "Error",
    ...(code && { code }),
    ...(Number.isInteger(status) && status >= 400 && status < 600 && { status }),
    ...(typeof requestId === "string" && /^req_[A-Za-z0-9]{1,64}$/.test(requestId) && { requestId }),
  };
}

class StripeGateway {
  constructor(settings) {
    this.client = new Stripe(settings.key, {
      apiVersion: "2026-11-18.endive",
      maxNetworkRetries: 1,
      timeout: 8000,
      httpAgent: stripeAgent(settings.caPem),
    });
    this.webhookSecret = settings.webhookSecret;
  }

  createSession(order) {
    const url = `${order.return_origin}/checkout/stripe/${order.id}`;
    return this.client.checkout.sessions.create({
      mode: "payment",
      locale: "pt-BR",
      adaptive_pricing: { enabled: false },
      integration_identifier: "vending-lan-jmquvkps",
      customer_creation: "if_required",
      client_reference_id: order.id,
      metadata: { vending_checkout: order.id },
      payment_method_configuration: order.payment_configuration,
      payment_method_options: { pix: { expires_after_seconds: PIX_SECONDS } },
      expires_at: Math.floor(new Date(order.checkout_deadline).getTime() / 1000) + 1800,
      success_url: url,
      cancel_url: url,
      line_items: [{
        quantity: 1,
        price_data: {
          currency: "brl",
          unit_amount: Number(order.total_cents),
          product_data: { name: order.product_name },
        },
      }],
    }, { idempotencyKey: `vending-checkout-${order.id}` });
  }

  session(id) {
    return this.client.checkout.sessions.retrieve(id, { expand: ["payment_intent"] });
  }

  expireSession(id) {
    return this.client.checkout.sessions.expire(id);
  }

  refund(order) {
    return this.client.refunds.create({
      payment_intent: order.payment_intent_id,
      amount: Number(order.total_cents),
      metadata: { vending_checkout: order.id },
    }, { idempotencyKey: `vending-refund-${order.id}` });
  }

  getRefund(id) {
    return this.client.refunds.retrieve(id);
  }

  listRefunds(paymentIntentId) {
    return this.client.refunds.list({ payment_intent: paymentIntentId });
  }

  verifyEvent(body, signature) {
    return this.client.webhooks.constructEvent(body, signature, this.webhookSecret);
  }
}

module.exports = { StripeGateway, stripeSettings, stripeErrorDetails, PIX_SECONDS };
