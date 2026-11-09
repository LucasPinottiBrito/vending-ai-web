const crypto = require("node:crypto");

const WalletDAO = require("./WalletDAO");
const WalletTransactionDAO = require("./WalletTransactionDAO");
const PaymentDAO = require("./PaymentDAO");
const LogService = require("../audit/LogService");
const ApiError = require("../../shared/utils/ApiError");
const { normalizeWallet } = require("./WalletModel");
const { normalizeWalletTransaction } = require("./WalletTransactionModel");
const { normalizePayment } = require("./PaymentModel");

class WalletService {
  constructor(
    walletDAO = new WalletDAO(),
    walletTransactionDAO = new WalletTransactionDAO(),
    paymentDAO = new PaymentDAO(),
    logService = new LogService(),
  ) {
    this.walletDAO = walletDAO;
    this.walletTransactionDAO = walletTransactionDAO;
    this.paymentDAO = paymentDAO;
    this.logService = logService;
  }

  async create(data, context = {}) {
    return this.createMockTopup(data, context);
  }

  async getById(id) {
    const wallet = normalizeWallet(await this.walletDAO.findById(id));
    if (!wallet) {
      throw new ApiError(404, "Wallet not found", "WALLET_NOT_FOUND");
    }

    return wallet;
  }

  async list(filters = {}) {
    return (await this.walletTransactionDAO.findAll(filters)).map(normalizeWalletTransaction);
  }

  

  

  async getBalance(userId) {
    const wallet = normalizeWallet(await this.walletDAO.findByUserId(userId));
    if (!wallet) {
      throw new ApiError(404, "Wallet not found", "WALLET_NOT_FOUND");
    }

    return wallet;
  }

  async listTransactions(userId, filters = {}) {
    const wallet = await this.getBalance(userId);
    const transactions = await this.walletTransactionDAO.findAll({
      ...filters,
      wallet_id: wallet.id,
      user_id: userId,
    });

    return transactions.map(normalizeWalletTransaction);
  }

  async createMockTopup(data, context = {}) {
    const userId = context.user?.id;
    if (!userId) {
      throw new ApiError(401, "Authentication is required", "AUTH_REQUIRED");
    }

    const wallet = normalizeWallet(await this.walletDAO.findByUserId(userId));
    if (!wallet) {
      throw new ApiError(404, "Wallet not found", "WALLET_NOT_FOUND");
    }

    const providerPaymentId = `mock-${userId}-${crypto.randomUUID()}`;
    const payment = normalizePayment(
      await this.paymentDAO.create({
        user_id: userId,
        type: "MOCK_TOPUP",
        provider: "MOCK",
        provider_payment_id: providerPaymentId,
        amount_cents: data.amount_cents,
        status: "PENDING",
        mock_qr_code: `mock://topup/${providerPaymentId}`,
        mock_copy_paste: providerPaymentId,
        expires_at: new Date(Date.now() + 15 * 60 * 1000),
      }),
    );

    await this.logService.recordCrud("CREATE", {
      context,
      table: "payments",
      recordId: payment.id,
      after: payment,
    });

    return payment;
  }

  
}

module.exports = WalletService;
