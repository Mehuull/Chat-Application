import React, { useEffect, useRef, useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { googleConfigRoute, googleLoginRoute } from "../utils/APIroute";

const googleIdentityScript = "https://accounts.google.com/gsi/client";

const loadGoogleIdentityServices = () => {
  if (window.google?.accounts?.oauth2) {
    return Promise.resolve();
  }

  return new Promise((resolve, reject) => {
    let script = document.querySelector(`script[src="${googleIdentityScript}"]`);
    if (!script) {
      script = document.createElement("script");
      script.src = googleIdentityScript;
      script.async = true;
      script.defer = true;
      document.head.appendChild(script);
    }

    if (window.google?.accounts?.oauth2) {
      resolve();
      return;
    }
    script.addEventListener("load", resolve, { once: true });
    script.addEventListener("error", reject, { once: true });
  });
};

export default function GoogleSignInButton() {
  const navigate = useNavigate();
  const googleCodeClientRef = useRef(null);
  const [googleSignInError, setGoogleSignInError] = useState("");
  const [googleSignInReady, setGoogleSignInReady] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const setupGoogleSignIn = async () => {
      try {
        const { data } = await axios.get(googleConfigRoute);
        await loadGoogleIdentityServices();
        if (cancelled) {
          return;
        }

        googleCodeClientRef.current = window.google.accounts.oauth2.initCodeClient({
          client_id: data.clientId,
          scope: "openid email profile",
          prompt: "select_account",
          ux_mode: "popup",
          callback: async ({ code, error: authorizationError }) => {
            if (!code) {
              if (authorizationError !== "popup_closed_by_user") {
                toast.error("Google authorization failed. Please try again.");
              }
              return;
            }

            try {
              const { data: loginData } = await axios.post(
                googleLoginRoute,
                { code },
                { headers: { "X-Requested-With": "XmlHttpRequest" } }
              );
              if (
                !loginData.status ||
                !loginData.user?._id ||
                !loginData.user?.username ||
                typeof loginData.token !== "string" ||
                !loginData.token
              ) {
                toast.error(loginData.msg || "Unable to sign in with Google.");
                return;
              }
              localStorage.setItem("chat-app-user", JSON.stringify(loginData.user));
              localStorage.setItem("chat-app-token", loginData.token);
              navigate("/", { replace: true });
            } catch (error) {
              toast.error(
                error.response?.data?.msg ||
                "Unable to sign in with Google. Please try again."
              );
            }
          },
        });
        setGoogleSignInReady(true);
      } catch (error) {
        if (!cancelled) {
          console.error("Google sign-in could not be initialized:", error);
          setGoogleSignInError(
            error.response?.status === 404
              ? "Google sign-in is unavailable. Restart the server to load the new sign-in routes."
              : error.response?.data?.msg ||
                "Unable to connect to Google sign-in. Please check the server and try again."
          );
        }
      }
    };

    setupGoogleSignIn();
    return () => {
      cancelled = true;
      googleCodeClientRef.current = null;
    };
  }, [navigate]);

  return (
    <div className="auth-social-login">
      <div className="auth-divider" aria-hidden="true">or</div>
      <button
        className="google-signin"
        type="button"
        disabled={!googleSignInReady}
        onClick={() => googleCodeClientRef.current?.requestCode()}
      >
        <svg
          className="google-mark"
          aria-hidden="true"
          viewBox="0 0 48 48"
          focusable="false"
        >
          <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z" />
          <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.74 7.18l7.3 5.66c4.26-3.93 7.48-9.74 7.48-17.31Z" />
          <path fill="#FBBC05" d="M10.53 28.59a14.4 14.4 0 0 1 0-9.18l-7.98-6.19a23.9 23.9 0 0 0 0 21.56l7.98-6.19Z" />
          <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.9-6.14l-7.3-5.66c-2.03 1.36-4.63 2.17-8.6 2.17-6.26 0-11.57-4.22-13.46-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48Z" />
        </svg>
        Continue with Google
      </button>
      {googleSignInError && <p className="error" role="alert">{googleSignInError}</p>}
    </div>
  );
}
