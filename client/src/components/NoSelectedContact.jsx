import React from "react";
import "./NoSelectedContact.css";

function NoSelectedContact({ username }) {
    return (
        <section className="no-selected-contact">
            <h1>Welcome, {username}!</h1>
            <p>Select a chat to start messaging.</p>
        </section>
    )
}

export default NoSelectedContact