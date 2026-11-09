const { Router } = require("express");

const UserController = require("./UserController");
const { authMiddleware, requireRole } = require("../../shared/middlewares/auth_middleware");
const validate = require("../../shared/middlewares/validation_middleware");
const { userListQuerySchema } = require("./userValidator");

class UserRoutes {
  constructor(userController = new UserController()) {
    this.router = Router();
    this.userController = userController;
    this.register();
  }

  register() {
    this.router.get(
      "/admin/users",
      authMiddleware,
      requireRole("ADMIN"),
      validate({ query: userListQuerySchema }),
      this.userController.list,
    );
  }

  getRouter() {
    return this.router;
  }
}

module.exports = UserRoutes;
