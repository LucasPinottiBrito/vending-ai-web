const mysql = require("../../shared/config/mysql");
const PaymentDAO = require("./PaymentDAO");
const WalletDAO = require("./WalletDAO");
const WalletTransactionDAO = require("./WalletTransactionDAO");
const LogService = require("../audit/LogService");
const ApiError = require("../../shared/utils/ApiError");
const { normalizePayment } = require("./PaymentModel");
const { normalizeWallet } = require("./WalletModel");
const { normalizeWalletTransaction } = require("./WalletTransactionModel");

class PaymentService {
  constructor(
    paymentDAO = new PaymentDAO(),
    walletDAO = new WalletDAO(),
    walletTransactionDAO = new WalletTransactionDAO(),
    logService = new LogService(),
  ) {
    this.paymentDAO = paymentDAO;
    this.walletDAO = walletDAO;
    this.walletTransactionDAO = walletTransactionDAO;
    this.logService = logService;
  }

  

  async getById(id, context = {}) {
    const payment = normalizePayment(await this.paymentDAO.findById(id));
    if (!payment) {
      throw new ApiError(404, "Payment not found", "PAYMENT_NOT_FOUND");
    }

    this.assertCanAccessPayment(payment, context);
    return payment;
  }

  async list(filters = {}) {
    return (await this.paymentDAO.findAll(filters)).map(normalizePayment);
  }

  

  

  async confirmMockPayment(id, context = {}) {
    const connection = await mysql.getPool().getConnection();

    try {
      await connection.beginTransaction();

      const beforePayment = normalizePayment(
        await this.paymentDAO.findById(id, connection, { forUpdate: true }),
      );
      if (!beforePayment) {
        throw new ApiError(404, "Payment not found", "PAYMENT_NOT_FOUND");
      }

      this.assertCanAccessPayment(beforePayment, context);

      if (beforePayment.type !== "MOCK_TOPUP" || beforePayment.provider !== "MOCK") {
        throw new ApiError(400, "Only mock top-up payments can be confirmed", "PAYMENT_NOT_MOCK_TOPUP");
      }

      const walletBefore = normalizeWallet(
        await this.walletDAO.findByUserId(beforePayment.user_id, connection, { forUpdate: true }),
      );
      if (!walletBefore) {
        throw new ApiError(404, "Wallet not found", "WALLET_NOT_FOUND");
      }

      const existingTransactions = (
        await this.walletTransactionDAO.findByPaymentId(beforePayment.id, connection)
      ).map(normalizeWalletTransaction);

      if (beforePayment.status === "PAID") {
        const wallet = normalizeWallet(await this.walletDAO.findById(walletBefore.id, connection));
        await connection.commit();

        return {
          payment: beforePayment,
          wallet,
          transaction: existingTransactions[0] || null,
          idempotent: true,
        };
      }

      if (beforePayment.status !== "PENDING") {
        throw new ApiError(409, "Payment cannot be confirmed in its current status", "PAYMENT_NOT_PENDING");
      }

      const afterPayment = normalizePayment(
        await this.paymentDAO.update(
          beforePayment.id,
          {
            status: "PAID",
            paid_at: new Date(),
          },
          connection,
        ),
      );
      const walletAfter = normalizeWallet(
        await this.walletDAO.credit(walletBefore.id, beforePayment.amount_cents, connection),
      );
      const transaction = normalizeWalletTransaction(
        await this.walletTransactionDAO.create(
          {
            wallet_id: walletAfter.id,
            user_id: beforePayment.user_id,
            payment_id: beforePayment.id,
            type: "CREDIT",
            amount_cents: beforePayment.amount_cents,
            status: "COMPLETED",
            reference_type: "MOCK_TOPUP",
            reference_id: beforePayment.id,
            description: "Mock wallet top-up",
          },
          connection,
        ),
      );

      await connection.commit();

      await this.logService.recordCrud("UPDATE", {
        context,
        table: "payments",
        recordId: afterPayment.id,
        before: beforePayment,
        after: afterPayment,
      });
      await this.logService.recordCrud("UPDATE", {
        context,
        table: "wallets",
        recordId: walletAfter.id,
        before: walletBefore,
        after: walletAfter,
        details: { payment_id: afterPayment.id },
      });
      await this.logService.recordCrud("CREATE", {
        context,
        table: "wallet_transactions",
        recordId: transaction.id,
        after: transaction,
      });

      return {
        payment: afterPayment,
        wallet: walletAfter,
        transaction,
        idempotent: false,
      };
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }

  assertCanAccessPayment(payment, context = {}) {
    const user = context.user;
    if (!user) {
      throw new ApiError(401, "Authentication is required", "AUTH_REQUIRED");
    }

    if (user.role !== "ADMIN" && Number(payment.user_id) !== Number(user.id)) {
      throw new ApiError(403, "Payment access denied", "FORBIDDEN");
    }
  }

  
}

module.exports = PaymentService;
