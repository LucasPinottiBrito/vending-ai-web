const { Router } = require("express");

const ChartController = require("./ChartController");
const { authMiddleware, requireRole } = require("../../shared/middlewares/auth_middleware");
const validate = require("../../shared/middlewares/validation_middleware");
const { salesByMonthQuerySchema } = require("./chartValidator");

class ChartRoutes {
  constructor(chartController = new ChartController()) {
    this.router = Router();
    this.chartController = chartController;
    this.register();
  }

  register() {
    this.router.get(
      "/admin/charts/sales-by-month",
      authMiddleware,
      requireRole("ADMIN"),
      validate({ query: salesByMonthQuerySchema }),
      this.chartController.salesByMonth,
    );
  }

  getRouter() {
    return this.router;
  }
}

module.exports = ChartRoutes;
