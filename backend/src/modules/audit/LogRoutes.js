const { Router } = require("express");

const LogController = require("./LogController");
const { authMiddleware, requireRole } = require("../../shared/middlewares/auth_middleware");
const validate = require("../../shared/middlewares/validation_middleware");
const {
  logXmlExportQuerySchema,
  logListQuerySchema,
} = require("./logValidator");

class LogRoutes {
  constructor(logController = new LogController()) {
    this.router = Router();
    this.logController = logController;
    this.register();
  }

  register() {
    this.router.get(
      "/admin/logs",
      authMiddleware,
      requireRole("ADMIN"),
      validate({ query: logListQuerySchema }),
      this.logController.list,
    );

    this.router.get(
      "/admin/logs/export/xml",
      authMiddleware,
      requireRole("ADMIN"),
      validate({ query: logXmlExportQuerySchema }),
      this.logController.exportXml,
    );
  }

  getRouter() {
    return this.router;
  }
}

module.exports = LogRoutes;
