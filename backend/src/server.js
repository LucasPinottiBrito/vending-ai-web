const app = require("./app");
const env = require("./shared/config/env");
const mysql = require("./shared/config/mysql");
const { ensureAuditSchema, pruneAccessLogs } = require("./modules/audit/storage");
const MqttService = require("./modules/machines/MqttService");
const MachineEventService = require("./modules/machines/MachineEventService");
const ensureStripeSchema = require("./modules/payments/ensureStripeSchema");

async function bootstrap() {
  await mysql.testConnection();
  await ensureAuditSchema();

  const mqttService = new MqttService();
  const machineEventService = new MachineEventService();
  await mqttService.start(machineEventService);

  const stripeCheckout = app.locals.stripeCheckout;
  if (stripeCheckout) {
    await ensureStripeSchema();
    let ticking = false;
    setInterval(async () => {
      if (ticking) return;
      ticking = true;
      try {
        await stripeCheckout.tick();
      } catch (error) {
        console.error("[stripe-checkout] worker failed", error.code || error.name);
      } finally {
        ticking = false;
      }
    }, 1000).unref();
  }

  const offlineInterval = setInterval(() => {
    machineEventService.markOfflineMachines().catch((error) => {
      console.error("[machine-status] failed to mark stale machines offline", error.message);
    });
  }, 15 * 1000);
  offlineInterval.unref?.();

  const retentionInterval = setInterval(() => {
    pruneAccessLogs(env.auditRetentionDays).catch((error) => {
      console.error("[audit-retention]", error.message);
    });
  }, 60 * 60 * 1000);
  retentionInterval.unref?.();

  app.listen(env.port, "0.0.0.0", () => {
    console.log(`Backend listening on port ${env.port}`);
  });
}

bootstrap().catch(async (error) => {
  console.error("Failed to start backend", error);
  await mysql.closePool().catch(() => {});
  process.exit(1);
});
