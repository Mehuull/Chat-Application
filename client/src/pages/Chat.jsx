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
  unreadSendersRoute,
} from "../utils/APIroute";

function Chat() {
  const socket = useRef(null);
  const navigate = useNavigate();
  const [contacts, setContacts] = useState([]);
  const [currentUser, setCurrentUser] = useState(null);
  const [currentChat, setCurrentChat] = useState(null);
  const currentChatRef = useRef(currentChat);
  const [isLoading, setIsLoading] = useState(true);
  const [unreadUsers, setUnreadUsers] = useState([]);
  currentChatRef.current = currentChat;

  useEffect(() => {
    const savedUser = localStorage.getItem("chat-app-user");
    if (!savedUser) {
      navigate("/login", { replace: true });
      return;
    }

    try {
      const user = JSON.parse(savedUser);
      if (!user._id || !user.username) {
        throw new Error("Saved user is incomplete.");
      }
      setCurrentUser(user);
    } catch {
      localStorage.removeItem("chat-app-user");
      navigate("/login", { replace: true });
    }
  }, [navigate]);

  useEffect(() => {
    if (!currentUser) {
      return undefined;
    }

    const chatSocket = io(APP_HOST);
    socket.current = chatSocket;
    chatSocket.emit("add-user", currentUser._id);

    chatSocket.on("msg-recieve", (data) => {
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
    });

    return () => {
      chatSocket.disconnect();
      socket.current = null;
    };
  }, [currentUser]);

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

  const handleBackToContacts = () => setCurrentChat(null);

  return (
    <main className="chat-page">
      <h5>Chat Application</h5>
      <div className={`chat-layout${currentChat ? " chat-layout--conversation" : ""}`}>
        
        {currentUser ? (
          <Contacts
            contacts={contacts}
            currentUser={currentUser}
            changeChat={handleChatChange}
            selectedContactId={currentChat?._id}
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
