const User = require("../models/userModel");
const bcrypt = require("bcryptjs");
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

    const isPasswordValid = await bcrypt.compare(password, user.password);
    // console.log("Password valid:", isPasswordValid); 
    // console.log("password:", password); 
    // console.log("user.password:", user.password); 

    if (!isPasswordValid) {
      return res.status(401).json({ msg: "Incorrect username or password.", status: false });
    }

    return res.json({ status: true, user: getPublicUser(user) });
  } catch (error) {
    next(error);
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
    return res.status(201).json({ status: true, user: getPublicUser(user) });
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
    // Return all users except the one with the ID provided in the request params.
    const users = await User.find({ _id: { $ne: req.params.id } }).select([
      "email", "username", "_id",
    ]);
    return res.json(users);
  } catch (error) {
    next(error);
  }
};

module.exports = { login, register, getAllUsers };