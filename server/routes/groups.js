const express = require("express");
const {
  addGroupMessage,
  createGroup,
  getGroupMessages,
  listGroups,
} = require("../controllers/groupController");
const { authenticate } = require("../middleware/authenticate");

const router = express.Router();
router.use(authenticate);
router.get("/", listGroups);
router.post("/", createGroup);
router.get("/:groupId/messages", getGroupMessages);
router.post("/:groupId/messages", addGroupMessage);

module.exports = router;
