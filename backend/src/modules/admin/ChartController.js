const ChartService = require("./ChartService");
const { sendSuccess } = require("../../shared/utils/response");

class ChartController {
  constructor(chartService = new ChartService()) {
    this.chartService = chartService;
    this.list = this.list.bind(this);
    this.salesByMonth = this.salesByMonth.bind(this);
  }

  async list(req, res, next) {
    return this.salesByMonth(req, res, next);
  }

  async salesByMonth(req, res, next) {
    try {
      const chart = await this.chartService.getSalesByMonth(req.query, this.buildContext(req));
      return sendSuccess(res, { chart }, "Sales by month chart generated");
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

module.exports = ChartController;
