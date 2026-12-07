const fs = require("node:fs");
const path = require("node:path");

const multer = require("multer");

const env = require("../config/env");
const ApiError = require("./ApiError");

const imageExtensions = new Map([
  ["image/jpeg", ".jpg"],
  ["image/png", ".png"],
  ["image/webp", ".webp"],
]);
const allowedJsonMimeTypes = new Set([
  "application/json",
  "text/json",
  "text/plain",
  "application/octet-stream",
]);

const storage = multer.diskStorage({
  destination(req, file, cb) {
    fs.mkdir(env.uploadPath, { recursive: true }, (error) => cb(error, env.uploadPath));
  },
  filename(req, file, cb) {
    const safeBase = path.parse(file.originalname).name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");

    cb(null, `${Date.now()}-${safeBase || "product"}${imageExtensions.get(file.mimetype)}`);
  },
});

function imageFileFilter(req, file, cb) {
  if (!imageExtensions.has(file.mimetype)) {
    cb(new ApiError(400, "Invalid image type", "INVALID_FILE_TYPE"));
    return;
  }

  cb(null, true);
}

const productImageUpload = multer({
  storage,
  fileFilter: imageFileFilter,
  limits: {
    fileSize: 2 * 1024 * 1024,
  },
});

function jsonFileFilter(req, file, cb) {
  const ext = path.extname(file.originalname).toLowerCase();

  if (ext !== ".json" || !allowedJsonMimeTypes.has(file.mimetype)) {
    cb(new ApiError(400, "Invalid JSON file type", "INVALID_FILE_TYPE"));
    return;
  }

  cb(null, true);
}

const jsonFileUpload = multer({
  storage: multer.memoryStorage(),
  fileFilter: jsonFileFilter,
  limits: {
    fileSize: 1 * 1024 * 1024,
  },
});

module.exports = {
  productImageUpload,
  jsonFileUpload,
};
