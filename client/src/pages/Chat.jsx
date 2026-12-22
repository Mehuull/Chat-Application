import React, { useEffect, useRef, useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import { io } from "socket.io-client";
import { toast } from "react-toastify";
import "./Chat.css";
import APP_HOST from "../configs/envVariables";
import Contacts from "../components/Contacts";
import NoSelectedContact from "../components/NoSelectedContact";
import ChatContainer from "../components/ChatContainer";
import {
  allUsersRoute,
  groupsRoute,
  unreadSendersRoute,
} from "../utils/APIroute";

function Chat() {
  const socket = useRef(null);
  const navigate = useNavigate();
  const [contacts, setContacts] = useState([]);
  const [groups, setGroups] = useState([]);
  const [currentUser, setCurrentUser] = useState(null);
  const [currentChat, setCurrentChat] = useState(null);
  const currentChatRef = useRef(currentChat);
  const contactsRef = useRef(contacts);
  const groupsRef = useRef(groups);
  const [isLoading, setIsLoading] = useState(true);
  const [unreadUsers, setUnreadUsers] = useState([]);
  const [isNotificationPromptVisible, setIsNotificationPromptVisible] =
    useState(true);
  const [notificationPermission, setNotificationPermission] = useState(() =>
    typeof window !== "undefined" && "Notification" in window
      ? Notification.permission
      : "unsupported"
  );
  currentChatRef.current = currentChat;
  contactsRef.current = contacts;
  groupsRef.current = groups;

  useEffect(() => {
    const savedUser = localStorage.getItem("chat-app-user");
    const token = localStorage.getItem("chat-app-token");
    if (!savedUser || !token) {
      localStorage.removeItem("chat-app-user");
      localStorage.removeItem("chat-app-token");
      navigate("/login", { replace: true });
      return;
    }

    try {
      const user = JSON.parse(savedUser);
      if (!user._id || !user.username) {
        throw new Error("Saved user is incomplete.");
      }
      axios.defaults.headers.common.Authorization = `Bearer ${token}`;
      setCurrentUser(user);
    } catch {
      localStorage.removeItem("chat-app-user");
      localStorage.removeItem("chat-app-token");
      navigate("/login", { replace: true });
    }
  }, [navigate]);

  useEffect(() => {
    const interceptorId = axios.interceptors.response.use(
      (response) => response,
      (error) => {
        if (error.response?.status === 401 && localStorage.getItem("chat-app-token")) {
          localStorage.removeItem("chat-app-user");
          localStorage.removeItem("chat-app-token");
          delete axios.defaults.headers.common.Authorization;
          navigate("/login", { replace: true });
        }
        return Promise.reject(error);
      }
    );
    return () => axios.interceptors.response.eject(interceptorId);
  }, [navigate]);

  useEffect(() => {
    if (!currentUser) {
      return undefined;
    }

    const token = localStorage.getItem("chat-app-token");
    if (!token) {
      navigate("/login", { replace: true });
      return undefined;
    }

    const chatSocket = io(APP_HOST, { auth: { token } });
    socket.current = chatSocket;

    const receiveDirectMessage = (data) => {
      const senderId = String(data.from || "");

      if (!senderId) {
        return;
      }

      if (senderId === String(currentChatRef.current?._id || "")) {
        return;
      }

      setUnreadUsers((prev) =>
        prev.includes(senderId) ? prev : [...prev, senderId]
      );

      if ("Notification" in window && Notification.permission === "granted") {
        const sender = contactsRef.current.find(
          (contact) => String(contact._id) === senderId
        );
        try {
          const notification = new Notification(
            sender?.username || "New message",
            {
              body:
                typeof data.message === "string"
                  ? data.message
                  : "You have a new message.",
            }
          );
          notification.onclick = () => window.focus();
        } catch {
          toast.error("Could not show a browser notification.");
        }
      }
    };

    const receiveGroupMessage = (data) => {
      const groupId = String(data.groupId || "");
      if (!groupId || String(data.from) === String(currentUser._id)) {
        return;
      }
      if (groupId !== String(currentChatRef.current?._id || "")) {
        setUnreadUsers((previous) =>
          previous.includes(groupId) ? previous : [...previous, groupId]
        );
      }
      if ("Notification" in window && Notification.permission === "granted") {
        const group = groupsRef.current.find(
          (item) => String(item._id) === groupId
        );
        try {
          const notification = new Notification(group?.name || "Group message", {
            body: data.message || "You received a new message.",
          });
          notification.onclick = () => window.focus();
        } catch {
          toast.error("Could not show a browser notification.");
        }
      }
    };

    const receiveGroupCreated = (group) => {
      setGroups((previous) =>
        previous.some((item) => String(item._id) === String(group._id))
          ? previous
          : [group, ...previous]
      );
    };

    chatSocket.on("msg-recieve", receiveDirectMessage);
    chatSocket.on("group-message", receiveGroupMessage);
    chatSocket.on("group-created", receiveGroupCreated);
    return () => {
      chatSocket.off("msg-recieve", receiveDirectMessage);
      chatSocket.off("group-message", receiveGroupMessage);
      chatSocket.off("group-created", receiveGroupCreated);
      chatSocket.disconnect();
      socket.current = null;
    };
  }, [currentUser, navigate]);

  useEffect(() => {
    if (!currentUser) {
      return undefined;
    }

    axios
      .get(`${unreadSendersRoute}/${currentUser._id}`)
      .then(({ data }) => {
        const selectedId = String(currentChatRef.current?._id || "");
        const unreadIds = data
          .map((id) => String(id))
          .filter((id) => id !== selectedId);

        setUnreadUsers((previous) =>
          Array.from(new Set([...previous, ...unreadIds]))
        );
      })
      .catch((error) => {
        toast.error(error.response?.data?.msg || "Could not load unread messages.");
      });

    return undefined;
  }, [currentUser]);

  useEffect(() => {
    if (!currentUser) {
      return undefined;
    }
    axios
      .get(groupsRoute)
      .then(({ data }) => setGroups(data))
      .catch((error) => {
        toast.error(error.response?.data?.msg || "Could not load groups.");
      });
    return undefined;
  }, [currentUser]);

  useEffect(() => {
    if (!currentUser) {
      return undefined;
    }

    setIsLoading(true);
    axios
      .get(`${allUsersRoute}/${currentUser._id}`)
      .then(({ data }) => setContacts(data))
      .catch((error) => {
        toast.error(error.response?.data?.msg || "Could not load users.");
      })
      .finally(() => setIsLoading(false));


  }, [currentUser]);

  const handleChatChange = (chat) => {
    setCurrentChat(chat);
    setUnreadUsers((prev) => prev.filter((id) => id !== String(chat._id)));
  };

  const handleCreateGroup = async ({ name, memberIds }) => {
    try {
      const { data } = await axios.post(groupsRoute, { name, memberIds });
      setGroups((previous) =>
        previous.some((group) => String(group._id) === String(data._id))
          ? previous
          : [data, ...previous]
      );
      handleChatChange({ ...data, username: data.name, isGroup: true });
      return true;
    } catch (error) {
      toast.error(error.response?.data?.msg || "Could not create the group.");
      return false;
    }
  };

  const handleBackToContacts = () => setCurrentChat(null);

  const handleEnableNotifications = async () => {
    if (!("Notification" in window)) {
      setNotificationPermission("unsupported");
      return;
    }

    if (Notification.permission === "granted") {
      setNotificationPermission("granted");
      setIsNotificationPromptVisible(false);
      return;
    }

    if (Notification.permission === "denied") {
      setNotificationPermission("denied");
      return;
    }

    try {
      const permission = await Notification.requestPermission();
      setNotificationPermission(permission);
      if (permission === "granted") {
        setIsNotificationPromptVisible(false);
      }
    } catch {
      toast.error("Could not request browser notification permission.");
    }
  };

  return (
    <main className="chat-page">
      <h5>Chat Application</h5>
      {currentUser && isNotificationPromptVisible && (
        <aside
          className="notification-prompt"
          aria-labelledby="notification-prompt-title"
          role="dialog"
        >
          <div>
            <h2 id="notification-prompt-title">Message notifications</h2>
            <p>
              {notificationPermission === "denied"
                ? "Notifications are blocked. Change this site's notification permission in your browser settings to enable them."
                : notificationPermission === "unsupported"
                  ? "This browser does not support desktop notifications."
                  : notificationPermission === "granted"
                    ? "Notifications are allowed. Continue to receive alerts for unread messages."
                    : "Allow browser notifications to get alerts for unread messages."}
            </p>
          </div>
          <div className="notification-prompt-actions">
            {notificationPermission !== "denied" &&
              notificationPermission !== "unsupported" && (
                <button type="button" onClick={handleEnableNotifications}>
                  {notificationPermission === "granted"
                    ? "Continue"
                    : "Enable notifications"}
                </button>
              )}
            <button
              className="notification-prompt-dismiss"
              type="button"
              onClick={() => setIsNotificationPromptVisible(false)}
            >
              {notificationPermission === "denied" ||
              notificationPermission === "unsupported"
                ? "Got it"
                : "Not now"}
            </button>
          </div>
        </aside>
      )}
      <div className={`chat-layout${currentChat ? " chat-layout--conversation" : ""}`}>
        
        {currentUser ? (
          <Contacts
            contacts={contacts}
            groups={groups}
            currentUser={currentUser}
            changeChat={handleChatChange}
            createGroup={handleCreateGroup}
            selectedContactId={currentChat?._id}
            selectedIsGroup={Boolean(currentChat?.isGroup)}
            unreadUsers={unreadUsers}
          />
        ) : (
          <div className="loading">Loading your account...</div>
        )}
        {currentChat && currentUser ? (
          <ChatContainer
            currentChat={currentChat}
            currentUser={currentUser}
            socket={socket}
            onBack={handleBackToContacts}
          />
        ) : (
          <NoSelectedContact username={currentUser?.username || ""} />
        )}
        {isLoading && currentUser && <div className="loading-status">Loading users...</div>}
      </div>
    </main>
  );
}

export default Chat;
