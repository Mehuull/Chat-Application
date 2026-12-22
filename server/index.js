const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const helmet = require("helmet");
const authRoutes = require("./routes/auth");
const messageRoutes = require("./routes/messages");
const groupRoutes = require("./routes/groups");
const Group = require("./models/groupModel");
const User = require("./models/userModel");
const { getSecret, verifyToken } = require("./middleware/authenticate");
const { groupRoom, userRoom } = require("./utils/socketRooms");
const http = require("http");
const { Server } = require("socket.io");
const path = require("path");

require("dotenv").config({ path: path.join(__dirname, ".env") });
getSecret();

const app = express();

const allowedOrigins = [
  process.env.CLIENT_URL,
  "http://localhost:3000",
  "https://chat-application-delta-gules.vercel.app",
  "https://chat-application-mehul.netlify.app",
].filter(Boolean);

app.set("googleAllowedOrigins", allowedOrigins);
if (process.env.TRUST_PROXY_HOPS) {
  const proxyHops = Number(process.env.TRUST_PROXY_HOPS);
  if (!Number.isInteger(proxyHops) || proxyHops < 1) {
    throw new Error("TRUST_PROXY_HOPS must be a positive integer when configured.");
  }
  app.set("trust proxy", proxyHops);
}
app.use(helmet());
app.use(cors({ origin: allowedOrigins }));
app.use(express.json({ limit: "100kb" }));

mongoose
  .connect(process.env.MONGO_URL)
  .then(() => {
    console.log("Connected to MongoDB");
  })
  .catch((err) => {
    console.error("Could not connect to MongoDB:", err.message);
  });

app.use("/api/auth", authRoutes);
app.use("/api/groups", groupRoutes);
app.use("/api/messages", messageRoutes);

const PORT = process.env.PORT || 5000;
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: allowedOrigins,
    methods: ["GET", "POST", "PUT", "DELETE"],
    credentials: true,
  },
});
app.set("io", io);

io.use(async (socket, next) => {
  try {
    const token = socket.handshake.auth?.token;
    if (typeof token !== "string" || !token) {
      return next(new Error("Authentication required."));
    }
    const payload = verifyToken(token);
    if (!payload || typeof payload === "string" || !payload.sub) {
      return next(new Error("Authentication required."));
    }
    const user = await User.findById(payload.sub).select("_id");
    if (!user) {
      return next(new Error("Authentication required."));
    }
    socket.data.userId = String(user._id);
    return next();
  } catch {
    return next(new Error("Authentication failed or expired."));
  }
});

io.on("connection", (socket) => {
  socket.join(userRoom(socket.data.userId));
  Group.find({ members: socket.data.userId })
    .select("_id")
    .then((groups) => Promise.all(groups.map((group) => socket.join(groupRoom(group._id)))))
    .catch((error) => console.error("Could not join existing group rooms:", error.message));

  socket.on("join-group", async (groupId, acknowledge) => {
    try {
      if (!mongoose.isValidObjectId(groupId)) {
        return acknowledge?.({ ok: false, msg: "Invalid group." });
      }
      const isMember = await Group.exists({
        _id: groupId,
        members: socket.data.userId,
      });
      if (!isMember) {
        return acknowledge?.({ ok: false, msg: "You are not a member of this group." });
      }
      await socket.join(groupRoom(groupId));
      return acknowledge?.({ ok: true });
    } catch (error) {
      console.error("Could not join group room:", error.message);
      return acknowledge?.({ ok: false, msg: "Could not join this group." });
    }
  });
});

app.use((error, _req, res, next) => {
  if (res.headersSent) {
    return next(error);
  }
  const status = Number.isInteger(error.status) && error.status >= 400 && error.status < 600
    ? error.status
    : 500;
  if (status >= 500) {
    console.error("Request failed:", error.message);
  }
  return res.status(status).json({
    msg: status >= 500 ? "An unexpected server error occurred." : error.message,
  });
});

server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});