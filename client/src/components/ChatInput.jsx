import React, { useState } from 'react'
import { MdOutlineEmojiEmotions } from "react-icons/md";
import { IoMdSend } from "react-icons/io";
import Picker from "emoji-picker-react"
import "./ChatInput.css";

export default function ChatInput(props) {
    const [msg, setMsg] = useState("");
    
    const [showPicker, setShowPicker] = useState(false);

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

    return (
      <>
      {
        showPicker && (
          <div className="emoji-container">
            <Picker onEmojiClick={(emojiObject)=> setMsg((prevMsg)=> prevMsg + emojiObject.emoji)}/>
          </div>
        )
      }
        <div className="chat-input">
            <form onSubmit={(e)=>sendChat(e)} className="chat-input__form">
                <div className="chat-input__emoji">
                    <MdOutlineEmojiEmotions onClick={()=>{setShowPicker(!showPicker)}}/>
                </div>
                <input
                    className="chat-input__text"
                    type="text"
                    value={msg}
                    onChange={(e) => setMsg(e.target.value)}
                    placeholder="Message"
                />
                <button type="submit" aria-label="Send message" disabled={!msg.trim()}>
                    <IoMdSend/>
                </button>
            </form>
        </div>
      </>
    )
}
