
import React, { useEffect, useState } from "react";
import axios from "axios";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { FiEye, FiEyeOff } from "react-icons/fi";
import AuthForm from "../components/AuthForm";
import GoogleSignInButton from "../components/GoogleSignInButton";
import { loginRoute } from "../utils/APIroute";

function Login() {
  const navigate = useNavigate();

  const [values, setValues] = useState({
    email: "",
    password: "",
  });

  const [errors, setErrors] = useState({});
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    if (localStorage.getItem("chat-app-user") && localStorage.getItem("chat-app-token")) {
      navigate("/", { replace: true });
    } else {
      localStorage.removeItem("chat-app-user");
      localStorage.removeItem("chat-app-token");
    }
  }, [navigate]);

  const handleChange = (event) => {
    const { name, value } = event.target;

    setValues({ ...values, [name]: value });

    setErrors({ ...errors, [name]: "" });
  };

  const validateForm = () => {
    const newErrors = {};

    if (!values.email.trim()) {
      newErrors.email = "Email is required.";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) {
      newErrors.email = "Please enter a valid email address.";
    }

    if (!values.password) {
      newErrors.password = "Password is required.";
    } else if (values.password.length < 8) {
      newErrors.password = "Password must be at least 8 characters.";
    }

    setErrors(newErrors);

    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!validateForm()) {
      return;
    }

    try {
      const { data } = await axios.post(loginRoute, {
        email: values.email.trim(),
        password: values.password,
      });

      if (!data.status) {
        toast.error(data.msg);
        return;
      }
      if (
        typeof data.token !== "string" ||
        !data.token ||
        !data.user?._id ||
        !data.user?.username
      ) {
        toast.error("The server did not return a valid sign-in session.");
        return;
      }

      localStorage.setItem("chat-app-user", JSON.stringify(data.user));
      localStorage.setItem("chat-app-token", data.token);
      navigate("/", { replace: true });

    } catch (error) {
      toast.error(
        error.response?.data?.msg ||
        "Unable to log in. Please try again."
      );
    }
  };

  return (
    <AuthForm
      onSubmit={handleSubmit}
      buttonText="Log in"
      socialLogin={<GoogleSignInButton />}
      footer={
        <>
          Don&apos;t have an account? <Link to="/register">Create one</Link>
        </>
      }
    >
      <h1>Welcome to the Chat App</h1>

      <input
        id="login-email"
        type="email"
        name="email"
        placeholder="Email"
        autoComplete="email"
        maxLength={50}
        value={values.email}
        onChange={handleChange}
        aria-invalid={Boolean(errors.email)}
        aria-describedby={errors.email ? "login-email-error" : undefined}
      />
      {errors.email && (
        <p className="error" id="login-email-error">{errors.email}</p>
      )}

      <div className="password-field">
        <input
          id="login-password"
          type={showPassword ? "text" : "password"}
          name="password"
          placeholder="Password"
          autoComplete="current-password"
          value={values.password}
          onChange={handleChange}
          aria-invalid={Boolean(errors.password)}
          aria-describedby={errors.password ? "login-password-error" : undefined}
        />
        <button
          className="password-visibility"
          type="button"
          onClick={() => setShowPassword((visible) => !visible)}
          aria-label={showPassword ? "Hide password" : "Show password"}
          aria-pressed={showPassword}
        >
          {showPassword ? <FiEyeOff aria-hidden="true" /> : <FiEye aria-hidden="true" />}
        </button>
      </div>
      {errors.password && (
        <p className="error" id="login-password-error">{errors.password}</p>
      )}
    </AuthForm>
  );
}

export default Login;
