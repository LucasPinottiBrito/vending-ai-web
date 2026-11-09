const { Router } = require("express");

const AuthRoutes = require("./auth/AuthRoutes");
const ChartRoutes = require("./admin/ChartRoutes");
const DashboardRoutes = require("./admin/DashboardRoutes");
const HealthRoutes = require("./health/HealthRoutes");
const ImportExportRoutes = require("./admin/ImportExportRoutes");
const InventoryRoutes = require("./machines/InventoryRoutes");
const LogRoutes = require("./audit/LogRoutes");
const MachineRoutes = require("./machines/MachineRoutes");
const PaymentRoutes = require("./payments/PaymentRoutes");
const ProductRoutes = require("./catalog/ProductRoutes");
const ReportRoutes = require("./admin/ReportRoutes");
const SaleRoutes = require("./orders/SaleRoutes");
const SlotRoutes = require("./machines/SlotRoutes");
const UserRoutes = require("./auth/UserRoutes");
const WalletRoutes = require("./payments/WalletRoutes");

function createMainRouter() {
  const router = Router();

  router.use(new HealthRoutes().getRouter());
  router.use(new AuthRoutes().getRouter());
  router.use(new ProductRoutes().getRouter());
  router.use(new MachineRoutes().getRouter());
  router.use(new SlotRoutes().getRouter());
  router.use(new InventoryRoutes().getRouter());
  router.use(new UserRoutes().getRouter());
  router.use(new WalletRoutes().getRouter());
  router.use(new PaymentRoutes().getRouter());
  router.use(new SaleRoutes().getRouter());
  router.use(new ImportExportRoutes().getRouter());
  router.use(new LogRoutes().getRouter());
  router.use(new ReportRoutes().getRouter());
  router.use(new ChartRoutes().getRouter());
  router.use(new DashboardRoutes().getRouter());

  return router;
}

module.exports = createMainRouter;
