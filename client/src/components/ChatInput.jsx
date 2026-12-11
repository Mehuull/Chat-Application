import React, { useRef, useState } from 'react'
import { MdImage, MdInsertDriveFile, MdOutlineEmojiEmotions } from "react-icons/md";
import { IoMdSend } from "react-icons/io";
import { IoAdd } from "react-icons/io5";
import Picker from "emoji-picker-react"
import { toast } from "react-toastify";
import "./ChatInput.css";

export default function ChatInput(props) {
    const [msg, setMsg] = useState("");
    const [showPicker, setShowPicker] = useState(false);
    const [showAttachmentOptions, setShowAttachmentOptions] = useState(false);
    const [isUploading, setIsUploading] = useState(false);
    const imageInput = useRef(null);
    const fileInput = useRef(null);

    const sendChat = async (e)=>{
        e.preventDefault();
        const message = msg.trim();
        if(message){
            const sent = await props.sendMessage(message);
            if (sent) {
                setMsg("");
            }
        }
    }

    const selectAttachmentType = (type) => {
        setShowAttachmentOptions(false);
        (type === "image" ? imageInput : fileInput).current?.click();
    };

    const handleFileSelected = async (event, type) => {
        const file = event.target.files?.[0];
        event.target.value = "";
        if (!file) {
            return;
        }

        const maxSize = type === "image" ? 5 * 1024 * 1024 : 10 * 1024 * 1024;
        if (file.size > maxSize) {
            toast.error(type === "image" ? "Images must be 5 MB or smaller." : "Files must be 10 MB or smaller.");
            return;
        }

        setIsUploading(true);
        try {
            await props.uploadAttachment(file, type);
        } finally {
            setIsUploading(false);
        }
    };

    return (
      <>
      {
        showPicker && (
          <div className="emoji-container">
            <Picker onEmojiClick={(emojiObject)=> setMsg((prevMsg)=> prevMsg + emojiObject.emoji)}/>
          </div>
        )
      }
      {showAttachmentOptions && (
        <div className="attachment-options-container" role="group" aria-label="Attachment options">
            <button
              className="attachment-option"
              type="button"
              aria-label="Choose image"
              title="Image"
              onClick={() => selectAttachmentType("image")}
            >
              <MdImage />
            </button>
            <button
              className="attachment-option"
              type="button"
              aria-label="Choose file"
              title="File"
              onClick={() => selectAttachmentType("file")}
            >
              <MdInsertDriveFile />
            </button>
        </div>
      )}
      <input
        ref={imageInput}
        className="chat-input__file-picker"
        type="file"
        accept=".jpg,.jpeg,.png,.gif,image/jpeg,image/png,image/gif"
        onChange={(event) => handleFileSelected(event, "image")}
      />
      <input
        ref={fileInput}
        className="chat-input__file-picker"
        type="file"
        accept=".pdf,.doc,.docx,.txt,.csv,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain,text/csv"
        onChange={(event) => handleFileSelected(event, "file")}
      />
        <div className="chat-input">
            <form onSubmit={(e)=>sendChat(e)} className="chat-input__form">
                <button
                    className="chat-input__attachment"
                    type="button"
                    aria-label="Add attachment"
                    disabled={isUploading}
                    onClick={() => {
                        setShowPicker(false);
                        setShowAttachmentOptions((isOpen) => !isOpen);
                    }}
                >
                    <IoAdd />
                </button>
                <div className="chat-input__emoji">
                    <MdOutlineEmojiEmotions onClick={()=>{
                        setShowAttachmentOptions(false);
                        setShowPicker(!showPicker);
                    }}/>
                </div>
                <input
                    className="chat-input__text"
                    type="text"
                    value={msg}
                    onChange={(e) => setMsg(e.target.value)}
                    placeholder="Message"
                />
                <button className="chat-input__send" type="submit" aria-label="Send message" disabled={!msg.trim()}>
                    <IoMdSend/>
                </button>
            </form>
        </div>
        {isUploading && <div className="chat-input__uploading" role="status">Uploading attachment...</div>}
      </>
    )
}
