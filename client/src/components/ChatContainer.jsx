import React, { useEffect, useRef, useState } from "react";
import axios from "axios";
import {
  MdInsertDriveFile,
} from "react-icons/md";
import {
  IoArrowBack,
  IoEllipsisVertical,
  IoPersonCircle,
  IoPeople,
} from "react-icons/io5";
import { toast } from "react-toastify";
import ChatInput from "./ChatInput";
import {
  getMessageRoute,
  markMessagesReadRoute,
  sendMessageRoute,
  uploadMessageAttachmentRoute,
  editMessageRoute,
  deleteMessagesRoute,
  groupsRoute,
} from "../utils/APIroute";
import "./ChatContainer.css";
import { BiCheck, BiCheckDouble } from "react-icons/bi";

const DELETED_MESSAGE_TEXT = "This message has been deleted.";

const formatMessageTime = (createdAt) =>
  new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(createdAt));

const getFileExtension = (name) => name.split(".").pop()?.toUpperCase() || "FILE";

const formatMessageDate = (createdAt) => {
  const date = new Date(createdAt);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);

  if (date.toDateString() === today.toDateString()) {
    return "Today";
  }
  if (date.toDateString() === yesterday.toDateString()) {
    return "Yesterday";
  }

  const options = {
    weekday: "long",
    month: "long",
    day: "numeric",
  };
  if (date.getFullYear() !== today.getFullYear()) {
    options.year = "numeric";
  }
  return new Intl.DateTimeFormat(undefined, options).format(date);
};

export default function ChatContainer({ currentChat, currentUser, socket, onBack }) {
  const bottomOfMessages = useRef(null);
  const [messages, setMessages] = useState([]);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isSelectingMessages, setIsSelectingMessages] = useState(false);
  const [selectedMessageIds, setSelectedMessageIds] = useState([]);
  const [editingMessageId, setEditingMessageId] = useState(null);
  const [editDraft, setEditDraft] = useState("");
  const [isMutating, setIsMutating] = useState(false);
  const [previewImage, setPreviewImage] = useState(null);
  const [areGroupMembersOpen, setAreGroupMembersOpen] = useState(false);
  const selectedMessages = messages.filter((message) =>
    selectedMessageIds.includes(String(message._id))
  );
  const canEditSelected =
    selectedMessages.length === 1 &&
    selectedMessages[0].fromSelf &&
    !selectedMessages[0].attachment &&
    !selectedMessages[0].isDeleted &&
    !isMutating;
  const canDeleteSelected =
    selectedMessages.length > 0 &&
    selectedMessages.every((message) => message.fromSelf && !message.isDeleted) &&
    !isMutating;

  useEffect(() => {
    setIsMenuOpen(false);
    setIsSelectingMessages(false);
    setSelectedMessageIds([]);
    setEditingMessageId(null);
    setEditDraft("");
    setPreviewImage(null);
    setAreGroupMembersOpen(false);
  }, [currentChat._id, currentChat.isGroup]);

  useEffect(() => {
    let isCurrentChat = true;
    setMessages([]);
    const loadMessages = async () => {
      try {
        const { data } = currentChat.isGroup
          ? await axios.get(`${groupsRoute}/${currentChat._id}/messages`)
          : await axios.post(getMessageRoute, {
              from: currentUser._id,
              to: currentChat._id,
            });

        if (!isCurrentChat) {
          return;
        }
        setMessages(data.map((message) => ({
          ...message,
          isRead: message.isRead || false,
        })));

        if (!currentChat.isGroup) {
          try {
            await axios.post(markMessagesReadRoute, {
              from: currentUser._id,
              to: currentChat._id,
            });
          } catch (error) {
            toast.error(error.response?.data?.msg || "Could not mark messages as read.");
          }
        }
      } catch (error) {
        toast.error(error.response?.data?.msg || "Could not load messages.");
      }
    };

    loadMessages();

    return () => {
      isCurrentChat = false;
    };
  }, [currentChat._id, currentChat.isGroup, currentUser._id]);

  useEffect(() => {
    const activeSocket = socket.current;
    if (!activeSocket) {
      return undefined;
    }
          
    const receiveMessage = async (data) => {
      if (currentChat.isGroup || String(data.from) !== String(currentChat._id)) {
        return;
      }

      setMessages((previousMessages) =>
        previousMessages.some((message) => String(message._id) === String(data._id))
          ? previousMessages
          : [
              ...previousMessages,
              {
                _id: data._id,
                fromSelf: false,
                message: data.message,
                attachment: data.attachment || null,
                createdAt: data.createdAt,
                isRead: false,
              },
            ]
      );
      try {
        await axios.post(markMessagesReadRoute, {
          from: currentUser._id,
          to: currentChat._id,
        });
      } catch (error) {
        toast.error(error.response?.data?.msg || "Could not mark messages as read.");
      }
    };

    const receiveGroupMessage = (data) => {
      if (!currentChat.isGroup || String(data.groupId) !== String(currentChat._id)) {
        return;
      }
      setMessages((previousMessages) =>
        previousMessages.some((message) => String(message._id) === String(data._id))
          ? previousMessages
          : [...previousMessages, { ...data, fromSelf: String(data.from) === String(currentUser._id) }]
      );
    };

    const updateMessage = ({ _id, message, updatedAt }) => {
      setMessages((previousMessages) =>
        previousMessages.map((item) =>
          String(item._id) === String(_id)
            ? { ...item, message, updatedAt }
            : item
        )
      );
    };

    const deleteMessages = ({ messageIds }) => {
      const deletedIds = new Set(messageIds.map(String));
      setMessages((previousMessages) =>
        previousMessages.map((item) =>
          deletedIds.has(String(item._id))
            ? { ...item, message: DELETED_MESSAGE_TEXT, isDeleted: true }
            : item
        )
      );
    };

    activeSocket.on("msg-recieve", receiveMessage);
    activeSocket.on("group-message", receiveGroupMessage);
    activeSocket.on("message-updated", updateMessage);
    activeSocket.on("messages-deleted", deleteMessages);
    return () => {
      activeSocket.off("msg-recieve", receiveMessage);
      activeSocket.off("group-message", receiveGroupMessage);
      activeSocket.off("message-updated", updateMessage);
      activeSocket.off("messages-deleted", deleteMessages);
    };
  }, [currentChat._id, currentChat.isGroup, currentUser._id, socket]);

  useEffect(() => {
    const activeSocket = socket.current;
    if (!activeSocket) {
      return undefined;
    }

    const updateReadMessages = ({ messageIds }) => {
      const readIds = new Set(messageIds.map(String));
      setMessages((previousMessages) =>
        previousMessages.map((message) =>
          readIds.has(String(message._id))
            ? { ...message, isRead: true }
            : message
        )
      );
    };

    activeSocket.on("messages-read", updateReadMessages);
    return () => activeSocket.off("messages-read", updateReadMessages);
  }, [socket]);

  useEffect(() => {
    bottomOfMessages.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSend = async (message) => {
    try {
      const { data } = currentChat.isGroup
        ? await axios.post(`${groupsRoute}/${currentChat._id}/messages`, { message })
        : await axios.post(sendMessageRoute, {
            from: currentUser._id,
            to: currentChat._id,
            message,
          });

      setMessages((previousMessages) =>
        previousMessages.some((item) => String(item._id) === String(data._id))
          ? previousMessages
          : [
              ...previousMessages,
              {
                _id: data._id,
                groupId: data.groupId,
                fromSelf: true,
                from: currentUser._id,
                senderName: currentUser.username,
                message,
                attachment: null,
                createdAt: data.createdAt,
                isRead: false,
              },
            ]
      );

      return true;
    } catch (error) {
      toast.error(error.response?.data?.msg || "Your message could not be sent.");
      return false;
    }
  };

  const handleUploadAttachment = async (file, type) => {
    try {
      const { data } = await axios.post(uploadMessageAttachmentRoute, file, {
        headers: {
          "Content-Type": "application/octet-stream",
          "x-chat-from": currentUser._id,
          "x-chat-to": currentChat.isGroup ? "" : currentChat._id,
          ...(currentChat.isGroup && { "x-chat-group-id": currentChat._id }),
          "x-chat-type": type,
          "x-file-name": encodeURIComponent(file.name),
          "x-file-mime": file.type,
        },
      });

      const newMessage = {
        _id: data._id,
        groupId: data.groupId,
        fromSelf: true,
        from: currentUser._id,
        senderName: currentUser.username,
        message: data.message,
        attachment: data.attachment,
        createdAt: data.createdAt,
        isRead: false,
      };
      setMessages((previousMessages) =>
        previousMessages.some((item) => String(item._id) === String(data._id))
          ? previousMessages
          : [...previousMessages, newMessage]
      );
      return true;
    } catch (error) {
      toast.error(error.response?.data?.msg || "Your attachment could not be sent.");
      return false;
    }
  };

  const toggleSelectionMode = () => {
    if (isSelectingMessages) {
      setIsSelectingMessages(false);
      setSelectedMessageIds([]);
    } else {
      setIsSelectingMessages(true);
    }
  };

  const toggleMessageSelection = (messageId) => {
    setSelectedMessageIds((selectedIds) =>
      selectedIds.includes(messageId)
        ? selectedIds.filter((id) => id !== messageId)
        : [...selectedIds, messageId]
    );
  };

  const handleStartEdit = () => {
    if (!canEditSelected) {
      return;
    }

    const message = selectedMessages[0];
    setEditingMessageId(String(message._id));
    setEditDraft(message.message);
    setIsMenuOpen(false);
  };

  const clearSelection = () => {
    setIsSelectingMessages(false);
    setSelectedMessageIds([]);
    setEditingMessageId(null);
    setEditDraft("");
  };

  const handleSaveEdit = async () => {
    const message = selectedMessages[0];
    if (!canEditSelected || !message || !editDraft.trim()) {
      return;
    }

    setIsMutating(true);
    try {
      const { data } = await axios.patch(editMessageRoute, {
        from: currentUser._id,
        to: currentChat._id,
        messageId: message._id,
        message: editDraft,
      });
      setMessages((previousMessages) =>
        previousMessages.map((item) =>
          String(item._id) === String(data._id)
            ? { ...item, message: data.message, updatedAt: data.updatedAt }
            : item
        )
      );
      clearSelection();
    } catch (error) {
      toast.error(error.response?.data?.msg || "Your message could not be edited.");
    } finally {
      setIsMutating(false);
    }
  };

  const handleDeleteSelected = async () => {
    if (!canDeleteSelected) {
      return;
    }

    setIsMutating(true);
    try {
      const { data } = await axios.patch(deleteMessagesRoute, {
        from: currentUser._id,
        to: currentChat._id,
        messageIds: selectedMessages.map((message) => message._id),
      });
      const deletedIds = new Set(data.messageIds.map(String));
      setMessages((previousMessages) =>
        previousMessages.map((message) =>
          deletedIds.has(String(message._id))
            ? { ...message, message: DELETED_MESSAGE_TEXT, isDeleted: true }
            : message
        )
      );
      clearSelection();
      setIsMenuOpen(false);
    } catch (error) {
      toast.error(error.response?.data?.msg || "Selected messages could not be deleted.");
    } finally {
      setIsMutating(false);
    }
  };

  return (
    <section className="chat-container">
      <div className="chat-header">
        <button className="chat-back" type="button" onClick={onBack} aria-label="Back to contacts">
          <IoArrowBack />
        </button>
        {currentChat.isGroup ? <IoPeople /> : <IoPersonCircle />}
        <h2>{currentChat.username}</h2>
        <div className="chat-actions">
          {currentChat.isGroup ? (
            <div className="chat-members">
              <button
                className="chat-members-trigger"
                type="button"
                aria-expanded={areGroupMembersOpen}
                aria-controls="chat-members-list"
                onClick={() => setAreGroupMembersOpen((isOpen) => !isOpen)}
              >
                Members ({currentChat.members?.length || 0})
              </button>
              {areGroupMembersOpen && (
                <div
                  className="chat-members-list"
                  id="chat-members-list"
                  role="dialog"
                  aria-label={`${currentChat.username} group members`}
                >
                  <h3>Group members</h3>
                  {currentChat.members?.map((member) => (
                    <div className="chat-member" key={member._id}>
                      <IoPersonCircle aria-hidden="true" />
                      <span>{member.username || "Unknown member"}</span>
                      {String(member._id) === String(currentChat.createdBy) && (
                        <small>Creator</small>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <button
              className="chat-menu-trigger"
              type="button"
              aria-expanded={isMenuOpen}
              onClick={() => setIsMenuOpen((isOpen) => !isOpen)}
            >
              <IoEllipsisVertical />
            </button>
          )}
          {!currentChat.isGroup && isMenuOpen && (
            <div className="chat-menu" role="menu">
              <button type="button" role="menuitem" onClick={toggleSelectionMode}>
                {isSelectingMessages ? "Cancel selection" : "Select messages"}
              </button>
              <button
                type="button"
                role="menuitem"
                disabled={!canEditSelected}
                onClick={handleStartEdit}
              >
                Edit
              </button>
              <button
                type="button"
                role="menuitem"
                disabled={!canDeleteSelected}
                onClick={handleDeleteSelected}
              >
                Delete
              </button>
            </div>
          )}
        </div>
      </div>
      <div className="chat-messages">
        {messages.map((message, index) => {
          const previousMessage = messages[index - 1];
          const startsNewDay =
            !previousMessage ||
            new Date(previousMessage.createdAt).toDateString() !==
              new Date(message.createdAt).toDateString();

          return (
            <React.Fragment key={message._id}>
              {startsNewDay && (
                <div className="date-divider">
                  <span>{formatMessageDate(message.createdAt)}</span>
                </div>
              )}
              <div className={`message-row ${message.fromSelf ? "sent" : "received"}`}>
                {isSelectingMessages && message.fromSelf && !message.isDeleted && (
                  <input
                    className="message-select"
                    type="checkbox"
                    aria-label="Select message"
                    checked={selectedMessageIds.includes(String(message._id))}
                    onChange={() => toggleMessageSelection(String(message._id))}
                  />
                )}
                <div
                  className={`message ${message.fromSelf ? "sent" : "received"} ${
                    message.isDeleted ? "deleted" : ""
                  } ${message.attachment ? `${message.attachment.type}-message` : ""} ${
                    currentChat.isGroup ? "group-message" : ""
                  }`}
                >
                  {editingMessageId === String(message._id) ? (
                    <div className="message-edit">
                      <textarea
                        aria-label="Edit message"
                        value={editDraft}
                        onChange={(event) => setEditDraft(event.target.value)}
                        autoFocus
                      />
                      <div className="message-edit-actions">
                        <button
                          type="button"
                          disabled={isMutating || !editDraft.trim()}
                          onClick={handleSaveEdit}
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          disabled={isMutating}
                          onClick={clearSelection}
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      {currentChat.isGroup && !message.fromSelf && (
                        <strong className="message-sender">{message.senderName}</strong>
                      )}
                      {(message.isDeleted || message.message) && (
                        <p>{message.isDeleted ? DELETED_MESSAGE_TEXT : message.message}</p>
                      )}
                      {!message.isDeleted && message.attachment?.type === "image" && (
                        <button
                          className="message-image-trigger"
                          type="button"
                          onClick={() => setPreviewImage(message.attachment)}
                          aria-label={`View image ${message.attachment.name}`}
                        >
                          <img src={message.attachment.url} alt={message.attachment.name} />
                        </button>
                      )}
                      {!message.isDeleted && message.attachment?.type === "file" && (
                        <a
                          className="message-file-link"
                          href={`${message.attachment.url}?download=${encodeURIComponent(message.attachment.name)}`}
                          download={message.attachment.name}
                          title={message.attachment.name}
                        >
                          <span className="message-file-icon" aria-hidden="true">
                            <MdInsertDriveFile />
                            <span>{getFileExtension(message.attachment.name)}</span>
                          </span>
                          <span className="message-file-details">
                            <span className="message-file-name">{message.attachment.name}</span>
                            <span className="message-file-description">
                              {getFileExtension(message.attachment.name)} file
                            </span>
                          </span>
                        </a>
                      )}
                    </>
                  )}
                  <div className="message-meta">
                    <time dateTime={message.createdAt}>
                      {formatMessageTime(message.createdAt)}
                    </time>
                    {message.fromSelf && !message.isDeleted && !currentChat.isGroup && (
                      <span
                        className={`message-status ${message.isRead ? "read" : ""}`}
                        aria-label={message.isRead ? "Seen" : "Sent"}
                        title={message.isRead ? "Seen" : "Sent"}
                      >
                        {message.isRead ? <BiCheckDouble /> : <BiCheck />}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </React.Fragment>
          );
        })}
        <div ref={bottomOfMessages} />
      </div>
      <ChatInput
        key={currentChat._id}
        sendMessage={handleSend}
        uploadAttachment={handleUploadAttachment}
      />
      {previewImage && (
        <div
          className="image-preview-backdrop"
          role="presentation"
          onClick={() => setPreviewImage(null)}
        >
          <div
            className="image-preview"
            role="dialog"
            aria-modal="true"
            aria-label={previewImage.name}
            onClick={(event) => event.stopPropagation()}
          >
            <button
              className="image-preview__close"
              type="button"
              aria-label="Close image"
              onClick={() => setPreviewImage(null)}
            >
              ×
            </button>
            <img src={previewImage.url} alt={previewImage.name} />
          </div>
        </div>
      )}
    </section>
  );
}
