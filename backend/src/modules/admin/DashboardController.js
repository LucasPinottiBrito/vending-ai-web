const DashboardService = require("./DashboardService");
const { sendSuccess } = require("../../shared/utils/response");

class DashboardController {
  constructor(dashboardService = new DashboardService()) {
    this.dashboardService = dashboardService;
    this.getSummary = this.getSummary.bind(this);
  }

  async getSummary(req, res, next) {
    try {
      const summary = await this.dashboardService.getSummary();
      return sendSuccess(res, summary, "Dashboard summary found");
    } catch (error) {
      return next(error);
    }
  }

  async create() { throw new Error("Method not implemented."); }
  async getById() { throw new Error("Method not implemented."); }
  async list() { throw new Error("Method not implemented."); }
  async update() { throw new Error("Method not implemented."); }
  async delete() { throw new Error("Method not implemented."); }
}

module.exports = DashboardController;
