const {
  addMessage,
  deleteMessages,
  editMessage,
  getMessages,
  getUnreadSenders,
  markMessagesRead,
} = require("../controllers/messageController");
const router = require("express").Router();

router.post("/addmessage/", addMessage);
router.post("/getmessage/", getMessages);
router.patch("/edit", editMessage);
router.patch("/delete", deleteMessages);
router.get("/unread/:userId", getUnreadSenders);
router.post("/read", markMessagesRead);

module.exports = router;