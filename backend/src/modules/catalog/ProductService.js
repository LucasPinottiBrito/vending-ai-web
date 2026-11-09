const ProductDAO = require("./ProductDAO");
const LogService = require("../audit/LogService");
const ApiError = require("../../shared/utils/ApiError");
const { normalizeProduct } = require("./ProductModel");

class ProductService {
  constructor(productDAO = new ProductDAO(), logService = new LogService()) {
    this.productDAO = productDAO;
    this.logService = logService;
  }

  async create(data, context = {}) {
    const existing = await this.productDAO.findBySku(data.sku);

    if (existing) {
      throw new ApiError(409, "Product SKU already exists", "PRODUCT_SKU_ALREADY_EXISTS");
    }

    const product = normalizeProduct(
      await this.productDAO.create({
        ...data,
        is_active: data.is_active === undefined ? 1 : Number(Boolean(data.is_active)),
      }),
    );

    await this.logService.recordCrud("CREATE", { table: "products", context, recordId: product.id, after: product });

    return product;
  }

  async getById(id) {
    const product = normalizeProduct(await this.productDAO.findById(id));

    if (!product) {
      throw new ApiError(404, "Product not found", "PRODUCT_NOT_FOUND");
    }

    return product;
  }

  async list(filters = {}) {
    const products = await this.productDAO.findAll(filters);
    return products.map(normalizeProduct);
  }

  async update(id, data, context = {}) {
    const before = normalizeProduct(await this.productDAO.findById(id));

    if (!before) {
      throw new ApiError(404, "Product not found", "PRODUCT_NOT_FOUND");
    }

    if (data.sku && data.sku !== before.sku) {
      const existing = await this.productDAO.findBySku(data.sku);
      if (existing && existing.id !== Number(id)) {
        throw new ApiError(409, "Product SKU already exists", "PRODUCT_SKU_ALREADY_EXISTS");
      }
    }

    const updateData = { ...data };

    if (data.is_active !== undefined) {
      updateData.is_active = Number(Boolean(data.is_active));
    }

    const after = normalizeProduct(await this.productDAO.update(id, updateData));

    await this.logService.recordCrud("UPDATE", { table: "products",
      context,
      recordId: after.id,
      before,
      after,
      details: { changed_fields: Object.keys(data) },
    });

    return after;
  }

  async delete(id, context = {}) {
    const before = normalizeProduct(await this.productDAO.findById(id));

    if (!before) {
      throw new ApiError(404, "Product not found", "PRODUCT_NOT_FOUND");
    }

    const after = normalizeProduct(await this.productDAO.delete(id));

    await this.logService.recordCrud("DELETE", { table: "products",
      context,
      recordId: after.id,
      before,
      after,
    });

    return after;
  }

  async updateImage(id, file, context = {}) {
    if (!file) {
      throw new ApiError(400, "Product image is required", "PRODUCT_IMAGE_REQUIRED");
    }

    return this.update(
      id,
      {
        image_path: `/uploads/products/${file.filename}`,
      },
      context,
    );
  }

  
}

module.exports = ProductService;
