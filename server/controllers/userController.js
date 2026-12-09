const User = require("../models/userModel");
const bcrypt = require("bcryptjs");

const getPublicUser = (user) => ({
  _id: user._id,
  username: user.username,
  email: user.email,
});

const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (typeof password !== "string" || !email.trim() || !password) {
      return res.status(400).json({ msg: "email and password are required." });
    }

    const user = await User.findOne({ email: email.trim() });
    if (!user) {
      return res.status(401).json({ msg: "Incorrect email or password.", status: false });
    }

    const isPasswordValid = await bcrypt.compare(password, user.password);
    // console.log("Password valid:", isPasswordValid); // Debugging line
    // console.log("password:", password); // Debugging line
    // console.log("user.password:", user.password); // Debugging line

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
    if (cleanUsername.length < 3 || password.length < 8) {
      return res.status(400).json({ msg: "Use a username with at least 3 characters and a password with at least 8 characters." });
    }

    const usernameCheck = await User.findOne({ username: cleanUsername });
    if (usernameCheck) {
      return res.status(409).json({ msg: "Username already in use.", status: false });
    }

    const emailCheck = await User.findOne({ email: cleanEmail });
    if (emailCheck) {
      return res.status(409).json({ msg: "Email already in use.", status: false });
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
      return res.status(409).json({ msg: "Username or email is already in use.", status: false });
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