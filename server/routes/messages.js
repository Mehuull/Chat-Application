const {
  addMessage,
  deleteMessages,
  editMessage,
  getMessages,
  getUnreadSenders,
  markMessagesRead,
  uploadMessageAttachment,
} = require("../controllers/messageController");
const express = require("express");
const router = express.Router();

router.post("/addmessage/", addMessage);
router.post(
  "/upload",
  express.raw({ type: "application/octet-stream", limit: "10mb" }),
  uploadMessageAttachment
);
router.post("/getmessage/", getMessages);
router.patch("/edit", editMessage);
router.patch("/delete", deleteMessages);
router.get("/unread/:userId", getUnreadSenders);
router.post("/read", markMessagesRead);

module.exports = router;