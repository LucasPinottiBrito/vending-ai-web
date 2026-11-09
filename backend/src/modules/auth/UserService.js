const UserDAO = require("./UserDAO");
const ApiError = require("../../shared/utils/ApiError");
const { sanitizeUser } = require("./UserModel");

class UserService {
  constructor(userDAO = new UserDAO()) {
    this.userDAO = userDAO;
  }

  

  async getById(id) {
    const user = sanitizeUser(await this.userDAO.findById(id));
    if (!user) {
      throw new ApiError(404, "User not found", "USER_NOT_FOUND");
    }
    return user;
  }

  async list(filters = {}) {
    return (await this.userDAO.findAll(filters)).map(sanitizeUser);
  }

  

  
}

module.exports = UserService;
