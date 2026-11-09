const ImportExportService = require("./ImportExportService");
const { sendSuccess } = require("../../shared/utils/response");

class ImportExportController {
  constructor(importExportService = new ImportExportService()) {
    this.importExportService = importExportService;
    this.create = this.create.bind(this);
    this.list = this.list.bind(this);
    this.exportJson = this.exportJson.bind(this);
    this.importJson = this.importJson.bind(this);
  }

  async create(req, res, next) {
    return this.importJson(req, res, next);
  }

  async list(req, res, next) {
    return this.exportJson(req, res, next);
  }

  async exportJson(req, res, next) {
    try {
      const exported = await this.importExportService.exportEntity(
        req.query.entity,
        this.buildContext(req),
      );

      res.setHeader("Content-Disposition", `attachment; filename="${req.query.entity}-export.json"`);
      return sendSuccess(res, { export: exported }, "JSON exported successfully");
    } catch (error) {
      return next(error);
    }
  }

  async importJson(req, res, next) {
    try {
      const result = await this.importExportService.importEntity(
        req.query.entity,
        req.file,
        this.buildContext(req, 201),
      );

      return sendSuccess(res, result, "JSON imported successfully", 201);
    } catch (error) {
      return next(error);
    }
  }

  buildContext(req, statusCode = 200) {
    return {
      method: req.method,
      endpoint: req.originalUrl,
      ip: req.ip,
      user_agent: req.get("user-agent") || null,
      user: req.user || null,
      status_code: statusCode,
    };
  }
}

module.exports = ImportExportController;
