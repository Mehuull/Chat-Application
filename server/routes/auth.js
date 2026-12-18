const {
  login,
  register,
  googleLogin,
  getGoogleConfig,
  getAllUsers,
} = require("../controllers/userController");

const express = require("express");
const router = express.Router();

router.post("/login", login);
router.post("/register", register);
router.get("/google/config", getGoogleConfig);
router.post("/google", googleLogin);
router.get("/allusers/:id", getAllUsers);

module.exports = router;