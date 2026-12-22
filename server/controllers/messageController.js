const Messages = require("../models/messageModel");
const User = require("../models/userModel");
const mongoose = require("mongoose");
const { randomUUID } = require("crypto");
const { findGroupForMember } = require("./groupController");
const { groupRoom, userRoom } = require("../utils/socketRooms");

const DELETED_MESSAGE_TEXT = "This message has been deleted.";
const MAX_MESSAGE_LENGTH = 5000;
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const MAX_FILE_SIZE = 10 * 1024 * 1024;
const ALLOWED_MIME_TYPES = {
  image: {
    ".jpg": ["image/jpeg"],
    ".jpeg": ["image/jpeg"],
    ".png": ["image/png"],
    ".gif": ["image/gif"],
  },
  file: {
    ".pdf": ["application/pdf"],
    ".doc": ["application/msword"],
    ".docx": ["application/vnd.openxmlformats-officedocument.wordprocessingml.document"],
    ".txt": ["text/plain"],
    ".csv": ["text/csv", "application/vnd.ms-excel", "application/csv"],
  },
};

const getUnreadSenders = async (req, res, next) => {
  try {
    const { userId } = req.params;
    if (!mongoose.isValidObjectId(userId)) {
      return res.status(400).json({ msg: "A valid user ID is required." });
    }
    if (String(userId) !== String(req.auth.userId)) {
      return res.status(403).json({ msg: "You can only view your own unread messages." });
    }

    const unreadSenders = await Messages.distinct("sender", {
      reciever: req.auth.userId,
      groupId: { $exists: false },
      isRead: { $ne: true },
    });

    return res.json(unreadSenders);
  } catch (error) {
    next(error);
  }
};

const markMessagesRead = async (req, res, next) => {
  try {
    const { from, to } = req.body || {};
    if (
      !mongoose.isValidObjectId(from) ||
      String(from) !== String(req.auth.userId) ||
      !mongoose.isValidObjectId(to)
    ) {
      return res.status(400).json({ msg: "Both user IDs are required." });
    }

    const unreadMessages = await Messages.find(
      {
        sender: to,
        reciever: req.auth.userId,
        groupId: { $exists: false },
        isRead: { $ne: true },
      },
    ).select("_id");

    if (unreadMessages.length > 0) {
      const messageIds = unreadMessages.map((message) => message._id);
      await Messages.updateMany(
        { _id: { $in: messageIds } },
        { $set: { isRead: true } }
      );

      const io = req.app.get("io");
      io.to(userRoom(to)).emit("messages-read", {
        messageIds: messageIds.map(String),
      });
    }

    return res.sendStatus(204);
  } catch (error) {
    next(error);
  }
};

const getMessages = async (req, res, next) => {
  try {
    const { from, to } = req.body || {};
    if (
      !mongoose.isValidObjectId(from) ||
      String(from) !== String(req.auth.userId) ||
      !mongoose.isValidObjectId(to)
    ) {
      return res.status(400).json({ msg: "Both user IDs are required." });
    }
    const userId = String(req.auth.userId);
    const messages = await Messages.find({
      $or: [
        { sender: userId, reciever: to, groupId: { $exists: false } },
        { sender: to, reciever: userId, groupId: { $exists: false } },
      ],
    }).sort({ createdAt: 1 });

    const projectedMessages = messages.map((message) => ({
      _id: message._id,
      fromSelf: message.sender.toString() === userId,
      message: message.isDeleted ? DELETED_MESSAGE_TEXT : message.message.text,
      attachment: message.isDeleted ? null : message.message.attachment || null,
      createdAt: message.createdAt,
      isRead: message.isRead,
      isDeleted: message.isDeleted,
    }));
    return res.json(projectedMessages);
  } catch (error) {
    next(error);
  }
};

const addMessage = async (req, res, next) => {
  try {
    const { from, to, message } = req.body || {};
    if (
      !mongoose.isValidObjectId(from) ||
      String(from) !== String(req.auth.userId) ||
      !mongoose.isValidObjectId(to) ||
      String(to) === String(req.auth.userId) ||
      typeof message !== "string" ||
      !message.trim() ||
      message.trim().length > MAX_MESSAGE_LENGTH
    ) {
      return res.status(400).json({ msg: "A sender, recipient, and message are required." });
    }
    if (!(await User.exists({ _id: to }))) {
      return res.status(404).json({ msg: "Recipient not found." });
    }

    const data = await Messages.create({
      message: { text: message.trim() },
      sender: req.auth.userId,
      reciever: to,
    });

    req.app.get("io").to(userRoom(to)).emit("msg-recieve", {
      _id: data._id,
      from: String(req.auth.userId),
      to: String(to),
      message: data.message.text,
      attachment: null,
      createdAt: data.createdAt,
      isRead: false,
    });

    return res.status(201).json({
      _id: data._id,
      createdAt: data.createdAt,
    });
  } catch (error) {
    next(error);
  }
};

const uploadMessageAttachment = async (req, res, next) => {
  try {
    const from = req.headers["x-chat-from"];
    const to = req.headers["x-chat-to"];
    const groupId = req.headers["x-chat-group-id"];
    const type = req.headers["x-chat-type"];
    const mimeType = req.headers["x-file-mime"];
    const encodedName = req.headers["x-file-name"];
    let name;

    try {
      name = decodeURIComponent(encodedName || "");
    } catch (error) {
      return res.status(400).json({ msg: "The file name is invalid." });
    }

    if (
      !mongoose.isValidObjectId(from) ||
      String(from) !== String(req.auth.userId) ||
      (groupId
        ? !mongoose.isValidObjectId(groupId)
        : !mongoose.isValidObjectId(to) || String(to) === String(req.auth.userId)) ||
      !["image", "file"].includes(type) ||
      !Buffer.isBuffer(req.body) ||
      req.body.length === 0 ||
      !name ||
      name.length > 255
    ) {
      return res.status(400).json({ msg: "A valid file, sender, and recipient are required." });
    }
    const group = groupId
      ? await findGroupForMember(groupId, req.auth.userId)
      : null;
    if (groupId && !group) {
      return res.status(404).json({ msg: "Group not found." });
    }
    if (!groupId && !(await User.exists({ _id: to }))) {
      return res.status(404).json({ msg: "Recipient not found." });
    }

    const extension = name.slice(name.lastIndexOf(".")).toLowerCase();
    const allowedMimeTypes = ALLOWED_MIME_TYPES[type][extension];
    if (!allowedMimeTypes || !allowedMimeTypes.includes(mimeType)) {
      return res.status(400).json({ msg: "This file type is not allowed." });
    }

    const maxSize = type === "image" ? MAX_IMAGE_SIZE : MAX_FILE_SIZE;
    if (req.body.length > maxSize) {
      return res.status(400).json({
        msg: type === "image" ? "Images must be 5 MB or smaller." : "Files must be 10 MB or smaller.",
      });
    }

    const supabaseUrl = process.env.SUPABASE_URL;
    const supabaseKey = process.env.SUPABASE_KEY;
    const bucket = process.env.SUPABASE_BUCKET_NAME;
    const missingStorageConfig = [
      ["SUPABASE_URL", supabaseUrl],
      ["SUPABASE_KEY", supabaseKey],
      ["SUPABASE_BUCKET_NAME", bucket],
    ]
      .filter(([, value]) => !value || !value.trim())
      .map(([name]) => name);

    if (missingStorageConfig.length > 0) {
      console.error("File uploads are not configured. Missing environment variables:", missingStorageConfig.join(", "));
      return res.status(500).json({ msg: "File uploads are not configured on the server." });
    }

    const folder = type === "image" ? "chatimages" : "chatfiles";
    const storageName = `${randomUUID()}${extension}`;
    const storageUrl = `${supabaseUrl.replace(/\/$/, "")}/storage/v1/object/${encodeURIComponent(bucket)}/${folder}/${storageName}`;
    let storageResponse;
    try {
      storageResponse = await fetch(storageUrl, {
        method: "POST",
        headers: {
          apikey: supabaseKey,
          Authorization: `Bearer ${supabaseKey}`,
          "Content-Type": mimeType,
          "x-upsert": "false",
        },
        body: req.body,
      });
    } catch (error) {
      console.error(
        "Supabase storage request could not connect:",
        error.cause?.code || error.message
      );
      return res.status(502).json({
        msg: "Could not connect to file storage. Check the server's Supabase URL and outbound network access.",
      });
    }

    if (!storageResponse.ok) {
      console.error("Supabase storage upload failed with status:", storageResponse.status);
      return res.status(502).json({ msg: "The file could not be uploaded. Please try again." });
    }

    const publicUrl = `${supabaseUrl.replace(/\/$/, "")}/storage/v1/object/public/${encodeURIComponent(bucket)}/${folder}/${storageName}`;
    const attachment = { type, url: publicUrl, name, mimeType };
    const sender = await User.findById(req.auth.userId).select("username");
    if (!sender) {
      return res.status(401).json({ msg: "Your account is no longer available. Please sign in again." });
    }
    const data = await Messages.create({
      message: { text: "", attachment },
      sender: req.auth.userId,
      ...(groupId ? { groupId } : { reciever: to }),
    });
    const event = {
      _id: data._id,
      ...(groupId && { groupId: String(groupId) }),
      from: String(req.auth.userId),
      senderName: sender.username,
      message: "",
      attachment,
      createdAt: data.createdAt,
      isRead: false,
    };
    if (groupId) {
      req.app.get("io").to(groupRoom(groupId)).emit("group-message", event);
    } else {
      req.app.get("io").to(userRoom(to)).emit("msg-recieve", {
        ...event,
        to: String(to),
      });
    }

    return res.status(201).json({
      _id: data._id,
      ...(groupId && { groupId: String(groupId) }),
      message: "",
      attachment,
      createdAt: data.createdAt,
    });
  } catch (error) {
    next(error);
  }
};

const editMessage = async (req, res, next) => {
  try {
    const { from, to, messageId, message } = req.body || {};
    if (
      !mongoose.isValidObjectId(from) ||
      String(from) !== String(req.auth.userId) ||
      !mongoose.isValidObjectId(to) ||
      !mongoose.isValidObjectId(messageId) ||
      typeof message !== "string" ||
      !message.trim()
    ) {
      return res.status(400).json({ msg: "A valid message, sender, and recipient are required." });
    }

    const updatedMessage = await Messages.findOneAndUpdate(
      {
        _id: messageId,
        sender: req.auth.userId,
        reciever: to,
        groupId: { $exists: false },
        isDeleted: { $ne: true },
      },
      { $set: { "message.text": message.trim() } },
      { new: true, runValidators: true }
    );

    if (!updatedMessage) {
      return res.status(404).json({ msg: "Message not found or cannot be edited." });
    }

    req.app.get("io")
      .to(userRoom(req.auth.userId))
      .to(userRoom(to))
      .emit("message-updated", {
        _id: updatedMessage._id,
        message: updatedMessage.message.text,
        updatedAt: updatedMessage.updatedAt,
      });

    return res.json({
      _id: updatedMessage._id,
      message: updatedMessage.message.text,
      updatedAt: updatedMessage.updatedAt,
    });
  } catch (error) {
    next(error);
  }
};

const deleteMessages = async (req, res, next) => {
  try {
    const { from, to, messageIds } = req.body || {};
    if (
      !mongoose.isValidObjectId(from) ||
      String(from) !== String(req.auth.userId) ||
      !mongoose.isValidObjectId(to) ||
      !Array.isArray(messageIds) ||
      messageIds.length === 0 ||
      messageIds.some((messageId) => !mongoose.isValidObjectId(messageId))
    ) {
      return res.status(400).json({ msg: "Valid sender, recipient, and message IDs are required." });
    }

    const uniqueMessageIds = [...new Set(messageIds.map(String))];
    const matchingMessages = await Messages.find({
      _id: { $in: uniqueMessageIds },
      sender: req.auth.userId,
      reciever: to,
      groupId: { $exists: false },
      isDeleted: { $ne: true },
    }).select("_id");

    if (matchingMessages.length !== uniqueMessageIds.length) {
      return res.status(404).json({ msg: "One or more messages were not found or cannot be deleted." });
    }

    await Messages.updateMany(
      {
        _id: { $in: uniqueMessageIds },
        sender: req.auth.userId,
        reciever: to,
        groupId: { $exists: false },
        isDeleted: { $ne: true },
      },
      { $set: { isDeleted: true } }
    );

    req.app.get("io")
      .to(userRoom(req.auth.userId))
      .to(userRoom(to))
      .emit("messages-deleted", { messageIds: uniqueMessageIds });

    return res.json({ messageIds: uniqueMessageIds });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getUnreadSenders,
  markMessagesRead,
  getMessages,
  addMessage,
  uploadMessageAttachment,
  editMessage,
  deleteMessages,
};





