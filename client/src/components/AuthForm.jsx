import React from "react";
import "./AuthForm.css";

export default function AuthForm({ children, footer, onSubmit, buttonText, socialLogin }) {
  return (
    <main className="auth-page">
      <form onSubmit={onSubmit} noValidate>
        {/* <h1>Chat</h1> */}
        {children}
        <button type="submit">{buttonText}</button>
        {socialLogin}
        <p className="auth-link">{footer}</p>
      </form>
    </main>
  );
}
