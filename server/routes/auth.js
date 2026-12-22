const {
  login,
  register,
  googleLogin,
  getGoogleConfig,
  getAllUsers,
} = require("../controllers/userController");

const express = require("express");
const { rateLimit } = require("express-rate-limit");
const { authenticate } = require("../middleware/authenticate");
const router = express.Router();

const authRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) =>
    res.status(429).json({ msg: "Too many authentication attempts. Please try again later." }),
});

router.post("/login", authRateLimit, login);
router.post("/register", authRateLimit, register);
router.get("/google/config", getGoogleConfig);
router.post("/google", authRateLimit, googleLogin);
router.get("/allusers/:id", authenticate, getAllUsers);

module.exports = router;