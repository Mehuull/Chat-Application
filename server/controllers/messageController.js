const Messages = require("../models/messageModel");
const mongoose = require("mongoose");

const DELETED_MESSAGE_TEXT = "This message has been deleted.";

const getUnreadSenders = async (req, res, next) => {
  try {
    const { userId } = req.params;
    if (!userId) {
      return res.status(400).json({ msg: "A user ID is required." });
    }

    const unreadSenders = await Messages.distinct("sender", {
      reciever: userId,
      isRead: { $ne: true },
    });

    return res.json(unreadSenders);
  } catch (error) {
    next(error);
  }
};

const markMessagesRead = async (req, res, next) => {
  try {
    const { from, to } = req.body;
    if (!from || !to) {
      return res.status(400).json({ msg: "Both user IDs are required." });
    }

    const unreadMessages = await Messages.find(
      { sender: to, reciever: from, isRead: { $ne: true } },
    ).select("_id");

    if (unreadMessages.length > 0) {
      const messageIds = unreadMessages.map((message) => message._id);
      await Messages.updateMany(
        { _id: { $in: messageIds } },
        { $set: { isRead: true } }
      );

      const io = req.app.get("io");
      io.to(String(to)).emit("messages-read", {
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
    const { from, to } = req.body;
    if (!from || !to) {
      return res.status(400).json({ msg: "Both user IDs are required." });
    }
    const messages = await Messages.find({
      $or: [
        { sender: from, reciever: to },
        { sender: to, reciever: from },
      ],
    }).sort({ createdAt: 1 });

    const projectedMessages = messages.map((message) => ({
      _id: message._id,
      fromSelf: message.sender.toString() === from,
      message: message.isDeleted ? DELETED_MESSAGE_TEXT : message.message.text,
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
    const { from, to, message } = req.body;
    if (!from || !to || typeof message !== "string" || !message.trim()) {
      return res.status(400).json({ msg: "A sender, recipient, and message are required." });
    }

    const data = await Messages.create({
      message: { text: message.trim() },
      sender: from,
      reciever: to,
    });

    return res.status(201).json({
      _id: data._id,
      createdAt: data.createdAt,
    });
  } catch (error) {
    next(error);
  }
};

const editMessage = async (req, res, next) => {
  try {
    const { from, to, messageId, message } = req.body;
    if (
      !mongoose.isValidObjectId(from) ||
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
        sender: from,
        reciever: to,
        isDeleted: { $ne: true },
      },
      { $set: { "message.text": message.trim() } },
      { new: true, runValidators: true }
    );

    if (!updatedMessage) {
      return res.status(404).json({ msg: "Message not found or cannot be edited." });
    }

    req.app.get("io")
      .to(String(from))
      .to(String(to))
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
    const { from, to, messageIds } = req.body;
    if (
      !mongoose.isValidObjectId(from) ||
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
      sender: from,
      reciever: to,
      isDeleted: { $ne: true },
    }).select("_id");

    if (matchingMessages.length !== uniqueMessageIds.length) {
      return res.status(404).json({ msg: "One or more messages were not found or cannot be deleted." });
    }

    await Messages.updateMany(
      {
        _id: { $in: uniqueMessageIds },
        sender: from,
        reciever: to,
        isDeleted: { $ne: true },
      },
      { $set: { isDeleted: true } }
    );

    req.app.get("io")
      .to(String(from))
      .to(String(to))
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
  editMessage,
  deleteMessages,
};





