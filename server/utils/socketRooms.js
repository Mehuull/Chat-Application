const userRoom = (userId) => `user:${String(userId)}`;
const groupRoom = (groupId) => `group:${String(groupId)}`;

module.exports = { groupRoom, userRoom };
