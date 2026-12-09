import React from "react";
import { IoPersonCircle } from "react-icons/io5";
import Logout from './Logout';
import "./Contacts.css";

export default function Contacts({
  contacts,
  currentUser,
  changeChat,
  selectedContactId,
  unreadUsers = [],
})


 {
  const handleSelectContact = (contact) => {
    changeChat(contact);
  };
  return (
    <aside className="contacts-panel">
      <div className="contact-header">
        <div className="current-user">
          <IoPersonCircle />
          <h2>{currentUser.username} (You) </h2>
        </div>
        <Logout />
      </div>
      <div className="contacts-list">
        {contacts.length === 0 ? (
          <p className="empty-list">No other users have signed up yet.</p>
        ) : (
          contacts.map((contact) => {
            const isUnread = unreadUsers.includes(String(contact._id));

            return (
              <button
                type="button"
                key={contact._id}
                className={`contact ${contact._id === selectedContactId ? "selected" : ""} ${isUnread ? "unread" : ""}`}
                onClick={() => handleSelectContact(contact)}
              >
                <IoPersonCircle />
                <span>{contact.username}</span>
                {isUnread && <span className="unread-dot" />}
              </button>
            );
          })
        )}
      </div>
    </aside>
  );
}


