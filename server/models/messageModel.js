const mongoose = require("mongoose");

const AttachmentSchema = mongoose.Schema(
  {
    type: {
      type: String,
      enum: ["image", "file"],
      required: true,
    },
    url: { type: String, required: true },
    name: { type: String, required: true },
    mimeType: { type: String, required: true },
  },
  { _id: false }
);

const MessageSchema = mongoose.Schema(
  {
    message: {
      text: { type: String, default: "" },
      attachment: { type: AttachmentSchema, default: undefined },
    },
    reciever: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Users",
    },
    sender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Users",
      required: true,
    },
    groupId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Groups",
    },
    isRead: {
      type: Boolean,
      default: false,
    },
    isDeleted: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

MessageSchema.index({ groupId: 1, createdAt: 1 });

MessageSchema.pre("validate", function validateConversation(next) {
  if (Boolean(this.reciever) === Boolean(this.groupId)) {
    this.invalidate("groupId", "A message must belong to exactly one conversation.");
  }
  next();
});

module.exports = mongoose.model("Messages", MessageSchema);