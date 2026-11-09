const HealthService = require("./HealthService");
const { sendSuccess } = require("../../shared/utils/response");

class HealthController {
  constructor(healthService = new HealthService()) {
    this.healthService = healthService;
    this.show = this.show.bind(this);
  }

  show(req, res, next) {
    try {
      const status = this.healthService.getStatus();
      return sendSuccess(res, status, "Backend is healthy");
    } catch (error) {
      return next(error);
    }
  }

}

module.exports = HealthController;
