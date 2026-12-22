import React, { useRef, useState } from 'react'
import { MdImage, MdInsertDriveFile, MdOutlineEmojiEmotions } from "react-icons/md";
import { IoMdSend } from "react-icons/io";
import { IoAdd } from "react-icons/io5";
import Picker from "emoji-picker-react"
import { toast } from "react-toastify";
import "./ChatInput.css";

export default function ChatInput(props) {
    const allowAttachments = props.allowAttachments !== false;
    const [msg, setMsg] = useState("");
    const [showPicker, setShowPicker] = useState(false);
    const [showAttachmentOptions, setShowAttachmentOptions] = useState(false);
    const [isUploading, setIsUploading] = useState(false);
    const [isSending, setIsSending] = useState(false);
    const sendInProgress = useRef(false);
    const [pendingAttachment, setPendingAttachment] = useState(null);
    const imageInput = useRef(null);
    const fileInput = useRef(null);
    const pendingAttachmentRef = useRef(null);

    React.useEffect(() => () => {
        const previewUrl = pendingAttachmentRef.current?.previewUrl;
        if (previewUrl) {
            URL.revokeObjectURL(previewUrl);
        }
    }, []);

    const sendChat = async (e)=>{
        e.preventDefault();
        const message = msg.trim();
        if (message && !sendInProgress.current) {
            sendInProgress.current = true;
            setIsSending(true);
            try {
                const sent = await props.sendMessage(message);
                if (sent) {
                    setMsg((previous) => previous === message ? "" : previous);
                }
            } finally {
                sendInProgress.current = false;
                setIsSending(false);
            }
        }
    }

    const clearPendingAttachment = () => {
        if (pendingAttachmentRef.current?.previewUrl) {
            URL.revokeObjectURL(pendingAttachmentRef.current.previewUrl);
        }
        pendingAttachmentRef.current = null;
        setPendingAttachment(null);
    };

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

        const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
        const previewUrl = type === "image" || isPdf ? URL.createObjectURL(file) : null;
        const attachment = { file, type, previewUrl, isPdf };
        pendingAttachmentRef.current = attachment;
        setPendingAttachment(attachment);
    };

    const sendAttachment = async () => {
        if (!pendingAttachment || isUploading) {
            return;
        }

        setIsUploading(true);
        try {
            const sent = await props.uploadAttachment(pendingAttachment.file, pendingAttachment.type);
            if (sent) {
                clearPendingAttachment();
            }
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
      {allowAttachments && showAttachmentOptions && (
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
      {allowAttachments && pendingAttachment && (
        <div className="attachment-preview-backdrop">
          <section
            className="attachment-preview"
            role="dialog"
            aria-modal="true"
            aria-labelledby="attachment-preview-title"
          >
            <h2 id="attachment-preview-title">Review attachment</h2>
            {pendingAttachment.type === "image" && (
              <img
                className="attachment-preview__image"
                src={pendingAttachment.previewUrl}
                alt={`Preview of ${pendingAttachment.file.name}`}
              />
            )}
            {pendingAttachment.isPdf && (
              <iframe
                className="attachment-preview__document"
                src={pendingAttachment.previewUrl}
                title={`Preview of ${pendingAttachment.file.name}`}
              />
            )}
            {pendingAttachment.type === "file" && !pendingAttachment.isPdf && (
              <div className="attachment-preview__file">
                <MdInsertDriveFile aria-hidden="true" />
                <span>{pendingAttachment.file.name}</span>
              </div>
            )}
            <p className="attachment-preview__details">
              {pendingAttachment.file.name} · {(pendingAttachment.file.size / (1024 * 1024)).toFixed(2)} MB
            </p>
            <div className="attachment-preview__actions">
              <button
                type="button"
                className="attachment-preview__cancel"
                disabled={isUploading}
                onClick={clearPendingAttachment}
              >
                Cancel
              </button>
              <button
                type="button"
                className="attachment-preview__send"
                disabled={isUploading}
                onClick={sendAttachment}
              >
                {isUploading ? "Sending..." : "Send"}
              </button>
            </div>
          </section>
        </div>
      )}
      {allowAttachments && (
        <>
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
        </>
      )}
        <div className="chat-input">
            <form onSubmit={(e)=>sendChat(e)} className="chat-input__form">
                {allowAttachments && (
                  <button
                      className="chat-input__attachment"
                      type="button"
                      aria-label="Add attachment"
                      disabled={isUploading || Boolean(pendingAttachment)}
                      onClick={() => {
                          setShowPicker(false);
                          setShowAttachmentOptions((isOpen) => !isOpen);
                      }}
                  >
                      <IoAdd />
                  </button>
                )}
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
                <button className="chat-input__send" type="submit" aria-label="Send message" disabled={!msg.trim() || isSending}>
                    <IoMdSend/>
                </button>
            </form>
        </div>
        {allowAttachments && isUploading && <div className="chat-input__uploading" role="status">Uploading attachment...</div>}
      </>
    )
}
