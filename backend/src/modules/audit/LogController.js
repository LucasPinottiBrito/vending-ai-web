const LogService = require("./LogService");
const ApiError = require("../../shared/utils/ApiError");

class LogController {
  constructor(logService = new LogService()) {
    this.logService = logService;
    this.getById = this.getById.bind(this);
    this.list = this.list.bind(this);
    this.exportXml = this.exportXml.bind(this);
  }

  async getById(req, res, next) {
    try {
      const log = await this.logService.getById(req.params.id);
      if (!log) {
        return next(new ApiError(404, "Log not found", "NOT_FOUND"));
      }
      const { sendSuccess } = require("../../shared/utils/response");
      return sendSuccess(res, { log }, "Log found");
    } catch (error) {
      return next(error);
    }
  }

  async list(req, res, next) {
    try {
      const logs = await this.logService.list(req.query);
      const { sendSuccess } = require("../../shared/utils/response");
      return sendSuccess(res, { logs }, "Logs found");
    } catch (error) {
      return next(error);
    }
  }

  async exportXml(req, res, next) {
    try {
      const xml = await this.logService.exportXml(req.query, this.buildContext(req));

      res.setHeader("Content-Type", "application/xml; charset=utf-8");
      res.setHeader("Content-Disposition", 'attachment; filename="logs-export.xml"');
      return res.status(200).send(xml);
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

module.exports = LogController;
