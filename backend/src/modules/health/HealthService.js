const ApiError = require("../../shared/utils/ApiError");

class HealthService {
  getStatus() {
    return {
      status: "ok",
      service: "backend",
      environment: process.env.NODE_ENV || "development",
    };
  }

  

  getById() {
    return this.getStatus();
  }

  list() {
    return this.getStatus();
  }

  

  
}

module.exports = HealthService;
