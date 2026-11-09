const { Router } = require("express");

const ImportExportController = require("./ImportExportController");
const { authMiddleware, requireRole } = require("../../shared/middlewares/auth_middleware");
const validate = require("../../shared/middlewares/validation_middleware");
const { jsonFileUpload } = require("../../shared/utils/fileUpload");
const { importExportEntityQuerySchema } = require("./importExportValidator");

class ImportExportRoutes {
  constructor(importExportController = new ImportExportController()) {
    this.router = Router();
    this.importExportController = importExportController;
    this.register();
  }

  register() {
    this.router.get(
      "/admin/export/json",
      authMiddleware,
      requireRole("ADMIN"),
      validate({ query: importExportEntityQuerySchema }),
      this.importExportController.exportJson,
    );

    this.router.post(
      "/admin/import/json",
      authMiddleware,
      requireRole("ADMIN"),
      validate({ query: importExportEntityQuerySchema }),
      jsonFileUpload.single("file"),
      this.importExportController.importJson,
    );
  }

  getRouter() {
    return this.router;
  }
}

module.exports = ImportExportRoutes;
