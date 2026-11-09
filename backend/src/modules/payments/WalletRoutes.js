const { Router } = require("express");

const WalletController = require("./WalletController");
const { authMiddleware } = require("../../shared/middlewares/auth_middleware");
const validate = require("../../shared/middlewares/validation_middleware");
const {
  mockTopupSchema,
  walletTransactionsQuerySchema,
} = require("./walletValidator");

class WalletRoutes {
  constructor(walletController = new WalletController()) {
    this.router = Router();
    this.walletController = walletController;
    this.register();
  }

  register() {
    this.router.get(
      "/wallet/balance",
      authMiddleware,
      this.walletController.getBalance,
    );
    this.router.get(
      "/wallet/transactions",
      authMiddleware,
      validate({ query: walletTransactionsQuerySchema }),
      this.walletController.listTransactions,
    );
    this.router.post(
      "/wallet/topup/mock",
      authMiddleware,
      validate({ body: mockTopupSchema }),
      this.walletController.createMockTopup,
    );
  }

  getRouter() {
    return this.router;
  }
}

module.exports = WalletRoutes;
