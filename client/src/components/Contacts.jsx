import React, { useState } from "react";
import { IoPersonCircle, IoPeople } from "react-icons/io5";
import { MdGroupAdd } from "react-icons/md";
import { toast } from "react-toastify";
import Logout from "./Logout";
import "./Contacts.css";

export default function Contacts({
  contacts,
  groups = [],
  currentUser,
  changeChat,
  createGroup,
  selectedContactId,
  selectedIsGroup = false,
  unreadUsers = [],
}) {
  const [isGroupDialogOpen, setIsGroupDialogOpen] = useState(false);
  const [groupName, setGroupName] = useState("");
  const [selectedMemberIds, setSelectedMemberIds] = useState([]);
  const [isCreatingGroup, setIsCreatingGroup] = useState(false);

  const handleCreateGroup = async (event) => {
    event.preventDefault();
    const name = groupName.trim();
    if (!name || name.length > 60) {
      toast.error("Enter a group name of up to 60 characters.");
      return;
    }
    if (selectedMemberIds.length === 0) {
      toast.error("Choose at least one other member.");
      return;
    }

    setIsCreatingGroup(true);
    try {
      if (await createGroup({ name, memberIds: selectedMemberIds })) {
        setGroupName("");
        setSelectedMemberIds([]);
        setIsGroupDialogOpen(false);
      }
    } finally {
      setIsCreatingGroup(false);
    }
  };

  const toggleMember = (memberId) => {
    setSelectedMemberIds((previous) =>
      previous.includes(memberId)
        ? previous.filter((id) => id !== memberId)
        : [...previous, memberId]
    );
  };

  return (
    <aside className="contacts-panel">
      <div className="contact-header">
        <div className="current-user">
          <IoPersonCircle />
          <h2>{currentUser.username} (You)</h2>
        </div>
        <Logout />
      </div>
      <div className="contacts-toolbar">
        <h2>Chats</h2>
        <button
          type="button"
          onClick={() => setIsGroupDialogOpen(true)}
          aria-label="Create group"
        >
          <MdGroupAdd aria-hidden="true" />
          Create group
        </button>
      </div>
      <div className="contacts-list">
        {groups.length > 0 && (
          <section aria-label="Group chats">
            <h3 className="contact-section-title">Groups</h3>
            {groups.map((group) => {
              const isUnread = unreadUsers.includes(String(group._id));
              return (
                <button
                  type="button"
                  key={`group-${group._id}`}
                  className={`contact ${selectedIsGroup && String(group._id) === String(selectedContactId) ? "selected" : ""} ${isUnread ? "unread" : ""}`}
                  onClick={() =>
                    changeChat({ ...group, username: group.name, isGroup: true })
                  }
                >
                  <IoPeople />
                  <span>{group.name}</span>
                  {isUnread && <span className="unread-dot" />}
                </button>
              );
            })}
          </section>
        )}
        {contacts.length === 0 ? (
          <p className="empty-list">No other users have signed up yet.</p>
        ) : (
          <section aria-label="Individual chats">
            <h3 className="contact-section-title">People</h3>
            {contacts.map((contact) => {
              const isUnread = unreadUsers.includes(String(contact._id));
              return (
                <button
                  type="button"
                  key={contact._id}
                  className={`contact ${!selectedIsGroup && String(contact._id) === String(selectedContactId) ? "selected" : ""} ${isUnread ? "unread" : ""}`}
                  onClick={() => changeChat(contact)}
                >
                  <IoPersonCircle />
                  <span>{contact.username}</span>
                  {isUnread && <span className="unread-dot" />}
                </button>
              );
            })}
          </section>
        )}
      </div>

      {isGroupDialogOpen && (
        <div className="group-dialog-backdrop">
          <form
            className="group-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-group-title"
            onSubmit={handleCreateGroup}
          >
            <h2 id="create-group-title">Create a group</h2>
            <label htmlFor="group-name">Group name</label>
            <input
              id="group-name"
              type="text"
              maxLength={60}
              value={groupName}
              onChange={(event) => setGroupName(event.target.value)}
              autoFocus
            />
            <fieldset>
              <legend>Add members</legend>
              {contacts.length === 0 ? (
                <p>No other users are available to add.</p>
              ) : (
                <div className="group-member-list">
                  {contacts.map((contact) => (
                    <label key={contact._id} className="group-member-option">
                      <input
                        type="checkbox"
                        checked={selectedMemberIds.includes(String(contact._id))}
                        onChange={() => toggleMember(String(contact._id))}
                      />
                      <span>{contact.username}</span>
                    </label>
                  ))}
                </div>
              )}
            </fieldset>
            <div className="group-dialog-actions">
              <button
                type="button"
                disabled={isCreatingGroup}
                onClick={() => setIsGroupDialogOpen(false)}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isCreatingGroup || contacts.length === 0}
              >
                {isCreatingGroup ? "Creating..." : "Create group"}
              </button>
            </div>
          </form>
        </div>
      )}
    </aside>
  );
}
