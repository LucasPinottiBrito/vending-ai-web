const ReportService = require("./ReportService");
const { sendSuccess } = require("../../shared/utils/response");

class ReportController {
  constructor(reportService = new ReportService()) {
    this.reportService = reportService;
    this.create = this.create.bind(this);
    this.list = this.list.bind(this);
    this.sales = this.sales.bind(this);
    this.purchaseHistory = this.purchaseHistory.bind(this);
  }

  async create(req, res, next) {
    return this.sales(req, res, next);
  }

  async list(req, res, next) {
    return this.sales(req, res, next);
  }

  async sales(req, res, next) {
    try {
      const report = await this.reportService.generateSalesReport(req.query, this.buildContext(req));
      return sendSuccess(res, { report }, "Sales report generated");
    } catch (error) {
      return next(error);
    }
  }

  async purchaseHistory(req, res, next) {
    try {
      const report = await this.reportService.generatePurchaseHistory(
        req.query,
        this.buildContext(req),
      );
      return sendSuccess(res, { report }, "Purchase history report generated");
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

module.exports = ReportController;
