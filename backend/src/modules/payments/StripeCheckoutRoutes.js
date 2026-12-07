const express = require("express");
const Joi = require("joi");
const ApiError = require("../../shared/utils/ApiError");
const { authMiddleware, requireRole } = require("../../shared/middlewares/auth_middleware");
const validate = require("../../shared/middlewares/validation_middleware");
const { sendSuccess } = require("../../shared/utils/response");
const { stripeErrorDetails } = require("./StripeGateway");

const id = Joi.number().integer().positive().required();
const checkout = Joi.object({ machine_id: id, slot_id: id, product_id: id });
const orderId = Joi.object({ id: Joi.string().uuid({ version: "uuidv4" }).required() });

function visitorToken(req) {
  const token = req.get("Authorization")?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];
  if (!token) throw new ApiError(401, "Tentativa de compra inválida.", "STRIPE_TOKEN_REQUIRED");
  return token;
}

function mountStripeWebhook(app, service) {
  if (!service?.settings.webhookSecret) return;
  app.post("/webhooks/stripe", express.raw({ type: "application/json", limit: "256kb" }), async (req, res, next) => {
    let event;
    try {
      event = service.gateway.verifyEvent(req.body, req.get("Stripe-Signature"));
    } catch {
      return next(new ApiError(400, "Assinatura Stripe inválida.", "STRIPE_SIGNATURE"));
    }
    try {
      await service.acceptEvent(event);
      return res.sendStatus(200);
    } catch (error) {
      return next(error);
    }
  });
}

function mountStripeCheckout(app, service) {
  const enabled = service?.settings.enabled === true;
  app.get("/api/checkout/stripe", (_req, res) => {
    res.set("Cache-Control", "no-store");
    return sendSuccess(res, { enabled, machine_id: enabled ? service.settings.machineId : null });
  });
  if (!service) return;
  app.get("/api/admin/checkout/stripe", authMiddleware, requireRole("ADMIN"), async (_req, res, next) => {
    try {
      res.set("Cache-Control", "no-store");
      return sendSuccess(res, { orders: await service.listForAdmin() });
    } catch (error) {
      return next(error);
    }
  });
  app.post("/api/checkout/stripe", validate({ body: checkout }), async (req, res, next) => {
    try {
      res.set("Cache-Control", "no-store");
      return sendSuccess(res, await service.start(req.body, visitorToken(req)));
    } catch (error) {
      if (error instanceof ApiError) return next(error);
      console.error("[stripe-checkout] start failed", stripeErrorDetails(error));
      return next(new ApiError(503, "Checkout temporariamente indisponível. Tente novamente.", "STRIPE_UNAVAILABLE"));
    }
  });
  app.get("/api/checkout/stripe/:id", validate({ params: orderId }), async (req, res, next) => {
    try {
      res.set("Cache-Control", "no-store");
      return sendSuccess(res, await service.get(req.params.id, visitorToken(req)));
    } catch (error) {
      return next(error);
    }
  });
}

module.exports = { mountStripeWebhook, mountStripeCheckout };
