const mongoose = require("mongoose");

const groupSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 60,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Users",
      required: true,
    },
    members: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: "Users",
      required: true,
    }],
  },
  { timestamps: true }
);

groupSchema.pre("validate", function validateMembers(next) {
  const memberIds = this.members.map(String);
  if (
    memberIds.length < 2 ||
    memberIds.length > 100 ||
    new Set(memberIds).size !== memberIds.length ||
    !memberIds.includes(String(this.createdBy))
  ) {
    this.invalidate("members", "Groups require unique members and must include their creator.");
  }
  next();
});

groupSchema.index({ members: 1, createdAt: -1 });

module.exports = mongoose.model("Groups", groupSchema);
