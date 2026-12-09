import React from "react";
import { useNavigate } from "react-router-dom";
import { GoSignOut } from "react-icons/go";
import "./Logout.css";

export default function Logout() {
    const navigate = useNavigate();

    const handleClick = () => {
        localStorage.removeItem("chat-app-user");
        navigate("/login", { replace: true });
    };
    
    return (
        <button
            className="logout-button"
            type="button"
            onClick={handleClick}
            aria-label="Log out"
            title="Log out"
        >
            <GoSignOut/>
        </button>
    );
}