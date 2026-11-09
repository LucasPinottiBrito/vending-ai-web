const { Router } = require("express");

const PaymentController = require("./PaymentController");
const { authMiddleware, requireRole } = require("../../shared/middlewares/auth_middleware");
const validate = require("../../shared/middlewares/validation_middleware");
const { paymentIdParamSchema, paymentListQuerySchema } = require("./paymentValidator");

class PaymentRoutes {
  constructor(paymentController = new PaymentController()) {
    this.router = Router();
    this.paymentController = paymentController;
    this.register();
  }

  register() {
    this.router.get(
      "/admin/payments",
      authMiddleware,
      requireRole("ADMIN"),
      validate({ query: paymentListQuerySchema }),
      this.paymentController.list,
    );
    this.router.get(
      "/payments/:id",
      authMiddleware,
      validate({ params: paymentIdParamSchema }),
      this.paymentController.getById,
    );
    this.router.post(
      "/payments/:id/confirm-mock",
      authMiddleware,
      validate({ params: paymentIdParamSchema }),
      this.paymentController.confirmMock,
    );
  }

  getRouter() {
    return this.router;
  }
}

module.exports = PaymentRoutes;
