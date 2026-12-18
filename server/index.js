const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const authRoutes = require("./routes/auth");
const messageRoutes = require("./routes/messages");
const http = require("http");
const { Server } = require("socket.io");

const app = express();
require("dotenv").config();

const allowedOrigins = [
  process.env.CLIENT_URL,
  "http://localhost:3000",
  "https://chat-application-delta-gules.vercel.app",
  "https://chat-application-mehul.netlify.app",
].filter(Boolean);

app.set("googleAllowedOrigins", allowedOrigins);
app.use(cors());
app.use(express.json());

mongoose
  .connect(process.env.MONGO_URL)
  .then(() => {
    console.log("Connected to MongoDB");
  })
  .catch((err) => {
    console.error("Could not connect to MongoDB:", err.message);
  });

app.use("/api/auth", authRoutes);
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

const onlineUsers = new Map();

io.on("connection", (socket) => {
  socket.on("add-user", (userId) => {
    socket.data.userId = String(userId);
    onlineUsers.set(socket.data.userId, socket.id);
    socket.join(socket.data.userId);
  });

  socket.on("send-msg", (message) => {
    const recipientSocket = onlineUsers.get(String(message.to));
    if (recipientSocket) {
      io.to(recipientSocket).emit("msg-recieve", message);
    }
  });

  socket.on("disconnect", () => {
    if (onlineUsers.get(socket.data.userId) === socket.id) {
      onlineUsers.delete(socket.data.userId);
    }
  });
});

server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});