const jwt = require("jsonwebtoken");

const ISSUER = "chat-application";
const AUDIENCE = "chat-application";

const getSecret = () => {
  const secret = process.env.JWT_SECRET;
  if (!secret || Buffer.byteLength(secret) < 32) {
    throw new Error("JWT_SECRET must be set to a random value of at least 32 bytes.");
  }
  return secret;
};

const issueToken = (userId) => jwt.sign({}, getSecret(), {
  algorithm: "HS256",
  subject: String(userId),
  issuer: ISSUER,
  audience: AUDIENCE,
  expiresIn: "1d",
});

const verifyToken = (token) => jwt.verify(token, getSecret(), {
  algorithms: ["HS256"],
  issuer: ISSUER,
  audience: AUDIENCE,
});

const authenticate = (req, res, next) => {
  const match = (req.get("authorization") || "").match(/^Bearer ([^\s]+)$/i);
  if (!match) {
    return res.status(401).json({ msg: "Authentication is required." });
  }

  try {
    const payload = verifyToken(match[1]);
    if (!payload || typeof payload === "string" || !payload.sub) {
      return res.status(401).json({ msg: "A valid authentication token is required." });
    }
    req.auth = { userId: String(payload.sub) };
    return next();
  } catch {
    return res.status(401).json({ msg: "Your session is invalid or has expired. Please sign in again." });
  }
};

module.exports = { authenticate, getSecret, issueToken, verifyToken };
