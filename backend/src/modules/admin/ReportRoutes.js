const { Router } = require("express");

const ReportController = require("./ReportController");
const { authMiddleware, requireRole } = require("../../shared/middlewares/auth_middleware");
const validate = require("../../shared/middlewares/validation_middleware");
const {
  salesReportQuerySchema,
  purchaseHistoryReportQuerySchema,
} = require("./reportValidator");

class ReportRoutes {
  constructor(reportController = new ReportController()) {
    this.router = Router();
    this.reportController = reportController;
    this.register();
  }

  register() {
    this.router.get(
      "/admin/reports/sales",
      authMiddleware,
      requireRole("ADMIN"),
      validate({ query: salesReportQuerySchema }),
      this.reportController.sales,
    );

    this.router.get(
      "/admin/reports/purchase-history",
      authMiddleware,
      requireRole("ADMIN"),
      validate({ query: purchaseHistoryReportQuerySchema }),
      this.reportController.purchaseHistory,
    );
  }

  getRouter() {
    return this.router;
  }
}

module.exports = ReportRoutes;
