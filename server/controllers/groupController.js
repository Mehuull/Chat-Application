const mongoose = require("mongoose");
const Group = require("../models/groupModel");
const Messages = require("../models/messageModel");
const User = require("../models/userModel");
const { groupRoom, userRoom } = require("../utils/socketRooms");

const DELETED_MESSAGE_TEXT = "This message has been deleted.";
const MAX_MEMBERS = 100;
const MAX_MESSAGE_LENGTH = 5000;

const serializeGroup = (group) => ({
  _id: String(group._id),
  name: group.name,
  createdBy: String(group.createdBy?._id || group.createdBy),
  members: group.members.map((member) => ({
    _id: String(member._id || member),
    username: member.username || "",
  })),
  createdAt: group.createdAt,
});

const findGroupForMember = (groupId, userId) => {
  if (!mongoose.isValidObjectId(groupId)) {
    return null;
  }
  return Group.findOne({ _id: groupId, members: userId });
};

const listGroups = async (req, res, next) => {
  try {
    const groups = await Group.find({ members: req.auth.userId })
      .populate("members", "username")
      .sort({ createdAt: -1 });
    return res.json(groups.map(serializeGroup));
  } catch (error) {
    return next(error);
  }
};

const createGroup = async (req, res, next) => {
  try {
    const { name, memberIds } = req.body || {};
    const cleanName = typeof name === "string" ? name.trim() : "";
    if (!cleanName || cleanName.length > 60) {
      return res.status(400).json({ msg: "Group names must be between 1 and 60 characters." });
    }
    if (
      !Array.isArray(memberIds) ||
      memberIds.length < 1 ||
      memberIds.length >= MAX_MEMBERS ||
      memberIds.some((id) => typeof id !== "string" || !mongoose.isValidObjectId(id))
    ) {
      return res.status(400).json({ msg: `Choose between 1 and ${MAX_MEMBERS - 1} other members.` });
    }

    const userId = String(req.auth.userId);
    if (!(await User.exists({ _id: userId }))) {
      return res.status(401).json({ msg: "Your account is no longer available. Please sign in again." });
    }
    const uniqueMemberIds = [...new Set(memberIds)];
    if (uniqueMemberIds.length !== memberIds.length || uniqueMemberIds.includes(userId)) {
      return res.status(400).json({ msg: "Choose each other member only once." });
    }
    const existingUsers = await User.find({ _id: { $in: uniqueMemberIds } }).select("_id");
    if (existingUsers.length !== uniqueMemberIds.length) {
      return res.status(400).json({ msg: "One or more selected users could not be found." });
    }

    const group = await Group.create({
      name: cleanName,
      createdBy: userId,
      members: [userId, ...uniqueMemberIds],
    });
    const populatedGroup = await Group.findById(group._id).populate("members", "username");
    const result = serializeGroup(populatedGroup);
    const io = req.app.get("io");

    result.members.forEach((member) => {
      io.in(userRoom(member._id)).socketsJoin(groupRoom(group._id));
      io.to(userRoom(member._id)).emit("group-created", result);
    });
    return res.status(201).json(result);
  } catch (error) {
    return next(error);
  }
};

const getGroupMessages = async (req, res, next) => {
  try {
    const group = await findGroupForMember(req.params.groupId, req.auth.userId);
    if (!group) {
      return res.status(404).json({ msg: "Group not found." });
    }
    const messages = await Messages.find({ groupId: group._id })
      .populate("sender", "username")
      .sort({ createdAt: 1 });
    return res.json(messages.map((message) => {
      const senderId = String(message.sender?._id || message.sender);
      return {
        _id: message._id,
        groupId: String(group._id),
        fromSelf: senderId === String(req.auth.userId),
        from: senderId,
        senderName: message.sender?.username || "Former member",
        message: message.isDeleted ? DELETED_MESSAGE_TEXT : message.message.text,
        attachment: message.isDeleted ? null : message.message.attachment || null,
        createdAt: message.createdAt,
        isRead: false,
        isDeleted: message.isDeleted,
      };
    }));
  } catch (error) {
    return next(error);
  }
};

const addGroupMessage = async (req, res, next) => {
  try {
    const { message } = req.body || {};
    if (
      typeof message !== "string" ||
      !message.trim() ||
      message.trim().length > MAX_MESSAGE_LENGTH
    ) {
      return res.status(400).json({ msg: `Messages must be between 1 and ${MAX_MESSAGE_LENGTH} characters.` });
    }
    const group = await findGroupForMember(req.params.groupId, req.auth.userId);
    if (!group) {
      return res.status(404).json({ msg: "Group not found." });
    }
    const sender = await User.findById(req.auth.userId).select("username");
    if (!sender) {
      return res.status(401).json({ msg: "Your account is no longer available. Please sign in again." });
    }

    const savedMessage = await Messages.create({
      message: { text: message.trim() },
      sender: sender._id,
      groupId: group._id,
    });
    const response = {
      _id: savedMessage._id,
      groupId: String(group._id),
      fromSelf: true,
      from: String(sender._id),
      senderName: sender.username,
      message: savedMessage.message.text,
      attachment: null,
      createdAt: savedMessage.createdAt,
      isRead: false,
      isDeleted: false,
    };
    req.app.get("io").to(groupRoom(group._id)).emit("group-message", response);
    return res.status(201).json(response);
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  addGroupMessage,
  createGroup,
  findGroupForMember,
  getGroupMessages,
  listGroups,
};
