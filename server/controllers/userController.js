const User = require("../models/userModel");
const bcrypt = require("bcryptjs");
const { OAuth2Client } = require("google-auth-library");
const { issueToken } = require("../middleware/authenticate");
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const usernamePattern = /^(?=.*[A-Za-z])[A-Za-z0-9._ -]{3,20}$/;

const getPublicUser = (user) => ({
  _id: user._id,
  username: user.username,
  email: user.email,
});

const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (
      typeof email !== "string" ||
      typeof password !== "string" ||
      !email.trim() ||
      !password
    ) {
      return res.status(400).json({ msg: "Email and password are required." });
    }
    const cleanEmail = email.trim().toLowerCase();
    if (!emailPattern.test(cleanEmail) || cleanEmail.length > 50) {
      return res.status(400).json({ msg: "Please enter a valid email address." });
    }
    if (password.length < 8) {
      return res.status(400).json({ msg: "Password must be at least 8 characters." });
    }

    const user = await User.findOne({ email: cleanEmail });
    if (!user) {
      return res.status(401).json({ msg: "Incorrect email or password.", status: false });
    }

    if (typeof user.password !== "string") {
      return res.status(401).json({ msg: "Incorrect email or password.", status: false });
    }

    const isPasswordValid = await bcrypt.compare(password, user.password);

    if (!isPasswordValid) {
      return res.status(401).json({ msg: "Incorrect username or password.", status: false });
    }

    return res.json({
      status: true,
      user: getPublicUser(user),
      token: issueToken(user._id),
    });
  } catch (error) {
    next(error);
  }
};

const getGoogleConfig = (req, res) => {
  if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {
    return res.status(503).json({ msg: "Google sign-in is not configured." });
  }
  return res.json({ clientId: process.env.GOOGLE_CLIENT_ID });
};

const googleAuthError = (status, message) => {
  const error = new Error(message);
  error.status = status;
  return error;
};

const linkGoogleAccount = async (user, googleId) => {
  if (user.googleId && user.googleId !== googleId) {
    throw googleAuthError(409, "This email is linked to a different Google account.");
  }

  user.googleId = googleId;
  try {
    await user.save();
    return user;
  } catch (error) {
    if (error.code !== 11000) {
      throw error;
    }

    const linkedUser = await User.findOne({ googleId });
    if (linkedUser) {
      return linkedUser;
    }
    throw googleAuthError(409, "This email is linked to a different Google account.");
  }
};

const findOrCreateGoogleUser = async (payload) => {
  if (
    !payload ||
    typeof payload.sub !== "string" ||
    !payload.sub ||
    typeof payload.email !== "string" ||
    payload.email_verified !== true
  ) {
    throw googleAuthError(401, "Google sign-in requires a verified email address.");
  }

  const email = payload.email.trim().toLowerCase();
  if (!emailPattern.test(email) || email.length > 50) {
    throw googleAuthError(400, "The Google account email is not supported.");
  }

  let user = await User.findOne({ googleId: payload.sub });
  if (user) {
    return user;
  }

  user = await User.findOne({ email });
  if (user) {
    return linkGoogleAccount(user, payload.sub);
  }

  const name = typeof payload.name === "string" ? payload.name : email.split("@")[0];
  const normalizedName = name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Za-z0-9._ -]/g, " ")
    .trim()
    .replace(/\s+/g, " ")
    .slice(0, 20);
  const baseUsername = usernamePattern.test(normalizedName) ? normalizedName : "googleuser";
  const emailSuffix = email
    .split("@")[0]
    .replace(/[^A-Za-z0-9._-]/g, "")
    .slice(0, 10);
  const emailSuffixText = emailSuffix ? ` ${emailSuffix}` : "";
  const emailUsernameCandidate = emailSuffixText
    ? `${baseUsername.slice(0, 20 - emailSuffixText.length).trimEnd()}${emailSuffixText}`
    : null;
  const emailUsername = emailUsernameCandidate
    ? usernamePattern.test(emailUsernameCandidate)
      ? emailUsernameCandidate
      : `googleuser${emailSuffixText}`
    : null;
  const usernameCandidates = [
    baseUsername,
    emailUsername,
    ...Array.from({ length: 99 }, (_, index) => {
      const suffixText = ` ${index + 1}`;
      return `${baseUsername.slice(0, 20 - suffixText.length).trimEnd()}${suffixText}`;
    }),
  ].filter(Boolean);

  for (const username of usernameCandidates) {
    try {
      return await User.create({ username, email, googleId: payload.sub });
    } catch (error) {
      if (error.code !== 11000) {
        throw error;
      }

      user = await User.findOne({ googleId: payload.sub });
      if (user) {
        return user;
      }

      user = await User.findOne({ email });
      if (user) {
        return linkGoogleAccount(user, payload.sub);
      }
    }
  }

  throw googleAuthError(409, "Unable to create a unique username for this Google account.");
};

const googleLogin = async (req, res, next) => {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const { code } = req.body || {};
  const origin = req.get("origin");
  const allowedOrigins = req.app.get("googleAllowedOrigins") || [];

  if (!clientId || !clientSecret) {
    return res.status(503).json({ msg: "Google sign-in is not configured.", status: false });
  }
  if (typeof code !== "string" || !code || code.length > 4096) {
    return res.status(400).json({ msg: "A valid Google authorization code is required.", status: false });
  }
  if (
    req.get("X-Requested-With") !== "XmlHttpRequest" ||
    !allowedOrigins.includes(origin)
  ) {
    return res.status(403).json({ msg: "Google sign-in request could not be verified.", status: false });
  }

  try {
    const googleClient = new OAuth2Client(clientId, clientSecret);
    let tokens;
    try {
      ({ tokens } = await googleClient.getToken({ code, redirect_uri: origin }));
    } catch (error) {
      if (error.response?.status === 400 || error.response?.status === 401) {
        return res.status(401).json({ msg: "Google sign-in failed. Please try again.", status: false });
      }
      return next(error);
    }

    if (!tokens.id_token) {
      return res.status(401).json({ msg: "Google did not return a valid sign-in token.", status: false });
    }

    let payload;
    try {
      const ticket = await googleClient.verifyIdToken({
        idToken: tokens.id_token,
        audience: clientId,
      });
      payload = ticket.getPayload();
    } catch (error) {
      if (error.code || error.response?.status >= 500) {
        return next(error);
      }
      return res.status(401).json({ msg: "Google sign-in failed. Please try again.", status: false });
    }

    const user = await findOrCreateGoogleUser(payload);
    return res.json({
      status: true,
      user: getPublicUser(user),
      token: issueToken(user._id),
    });
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ msg: error.message, status: false });
    }
    return next(error);
  }
};

const register = async (req, res, next) => {
  try {
    const { username, email, password } = req.body;
    if (
      typeof username !== "string" ||
      typeof email !== "string" ||
      typeof password !== "string" ||
      !username.trim() ||
      !email.trim() ||
      !password
    ) {
      return res.status(400).json({ msg: "Username, email, and password are required." });
    }
    const cleanUsername = username.trim();
    const cleanEmail = email.trim().toLowerCase();
    if (!usernamePattern.test(cleanUsername)) {
      return res.status(400).json({
        msg: "Username must be 3-20 characters, include a letter, and use only letters, spaces, numbers, '.', '_' or '-'.",
      });
    }
    if (cleanEmail.length > 50 || !emailPattern.test(cleanEmail)) {
      return res.status(400).json({ msg: "Please enter a valid email address." });
    }
    if (password.length < 8) {
      return res.status(400).json({ msg: "Password must be at least 8 characters." });
    }

    const usernameCheck = await User.findOne({ username: cleanUsername });
    if (usernameCheck) {
      return res.status(409).json({
        msg: "Username already in use.",
        field: "username",
        status: false,
      });
    }

    const emailCheck = await User.findOne({ email: cleanEmail });
    if (emailCheck) {
      return res.status(409).json({
        msg: "Email already in use.",
        field: "email",
        status: false,
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const user = await User.create({
      email: cleanEmail,
      username: cleanUsername,
      password: hashedPassword,
    });
    return res.status(201).json({
      status: true,
      user: getPublicUser(user),
      token: issueToken(user._id),
    });
  } catch (error) {
    if (error.code === 11000) {
      const field = error.keyPattern?.username
        ? "username"
        : error.keyPattern?.email
          ? "email"
          : null;
      return res.status(409).json({
        msg: field === "username"
          ? "Username already in use."
          : field === "email"
            ? "Email already in use."
            : "Username or email is already in use.",
        ...(field && { field }),
        status: false,
      });
    }
    next(error);
  }
};

const getAllUsers = async (req, res, next) => {
  try {
    if (String(req.params.id) !== String(req.auth.userId)) {
      return res.status(403).json({ msg: "You can only load contacts for your own account." });
    }
    // Return all users except the one with the ID provided in the request params.
    const users = await User.find({ _id: { $ne: req.auth.userId } }).select([
      "email", "username", "_id",
    ]);
    return res.json(users);
  } catch (error) {
    next(error);
  }
};

module.exports = { login, register, googleLogin, getGoogleConfig, getAllUsers };