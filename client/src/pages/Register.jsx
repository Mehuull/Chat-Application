
import React, { useState } from "react";
import axios from "axios";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { FiEye, FiEyeOff } from "react-icons/fi";
import AuthForm from "../components/AuthForm";
import GoogleSignInButton from "../components/GoogleSignInButton";
import { registerRoute } from "../utils/APIroute";

function Register() {
  const navigate = useNavigate();

  const [values, setValues] = useState({
    username: "",
    email: "",
    password: "",
    confirmPassword: "",
  });

  const [errors, setErrors] = useState({});
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;

    setValues({ ...values, [name]: value });

    setErrors({ ...errors, [name]: "" });
  };

  const validateForm = () => {
    const newErrors = {};
    const username = values.username.trim();
    const email = values.email.trim();

    if (!username) {
      newErrors.username = "Username is required.";
    } else if (username.length < 3 || username.length > 20) {
      newErrors.username = "Username must be between 3 and 20 characters.";
    } else if (!/^(?=.*[A-Za-z])[A-Za-z0-9._ -]+$/.test(username)) {
      newErrors.username =
        "Use letters and spaces, or combine them with numbers, periods, underscores, or hyphens. Include at least one letter.";
    }

    if (!email) {
      newErrors.email = "Email is required.";
    } else if (email.length > 50) {
      newErrors.email = "Email cannot exceed 50 characters.";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      newErrors.email = "Please enter a valid email address.";
    }

    if (!values.password) {
      newErrors.password = "Password is required.";
    } else if (values.password.length < 8) {
      newErrors.password = "Password must be at least 8 characters.";
    }

    if (!values.confirmPassword) {
      newErrors.confirmPassword = "Please confirm your password.";
    } else if (values.password !== values.confirmPassword) {
      newErrors.confirmPassword = "Passwords do not match.";
    }

    setErrors(newErrors);

    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    try {
      const { data } = await axios.post(registerRoute, {
        username: values.username.trim(),
        email: values.email.trim(),
        password: values.password,
      });

      if (!data.status) {
        if (data.field === "username") {
          setErrors((previousErrors) => ({
            ...previousErrors,
            username: data.msg || "Username already in use.",
          }));
        } else {
          toast.error(data.msg);
        }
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
      const response = error.response?.data;
      if (
        error.response?.status === 409 &&
        (
          response?.field === "username" ||
          /^username already in use/i.test(response?.msg || "")
        )
      ) {
        setErrors((previousErrors) => ({
          ...previousErrors,
          username: response?.msg || "Username already in use.",
        }));
        return;
      }

      toast.error(
        response?.msg ||
        "Unable to create your account. Please try again."
      );
    }
  };

  return (
    <AuthForm
      onSubmit={handleSubmit}
      buttonText="Create account"
      socialLogin={<GoogleSignInButton />}
      footer={
        <>
          Already have an account? <Link to="/login">Log in</Link>
        </>
      }
    >
      <h1>Create an Account</h1>

      <input
        id="register-username"
        type="text"
        name="username"
        placeholder="Username"
        autoComplete="username"
        minLength={3}
        maxLength={20}
        value={values.username}
        onChange={handleChange}
        aria-invalid={Boolean(errors.username)}
        aria-describedby={errors.username ? "register-username-error" : undefined}
      />
      {errors.username && (
        <p className="error" id="register-username-error">{errors.username}</p>
      )}

      <input
        id="register-email"
        type="email"
        name="email"
        placeholder="Email"
        autoComplete="email"
        maxLength={50}
        value={values.email}
        onChange={handleChange}
        aria-invalid={Boolean(errors.email)}
        aria-describedby={errors.email ? "register-email-error" : undefined}
      />
      {errors.email && (
        <p className="error" id="register-email-error">{errors.email}</p>
      )}

      <div className="password-field">
        <input
          id="register-password"
          type={showPassword ? "text" : "password"}
          name="password"
          placeholder="Password"
          autoComplete="new-password"
          value={values.password}
          onChange={handleChange}
          aria-invalid={Boolean(errors.password)}
          aria-describedby={errors.password ? "register-password-error" : undefined}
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
        <p className="error" id="register-password-error">{errors.password}</p>
      )}

      <div className="password-field">
        <input
          id="register-confirm-password"
          type={showConfirmPassword ? "text" : "password"}
          name="confirmPassword"
          placeholder="Confirm password"
          autoComplete="new-password"
          value={values.confirmPassword}
          onChange={handleChange}
          aria-invalid={Boolean(errors.confirmPassword)}
          aria-describedby={errors.confirmPassword ? "register-confirm-password-error" : undefined}
        />
        <button
          className="password-visibility"
          type="button"
          onClick={() => setShowConfirmPassword((visible) => !visible)}
          aria-label={showConfirmPassword ? "Hide password" : "Show password"}
          aria-pressed={showConfirmPassword}
        >
          {showConfirmPassword ? <FiEyeOff aria-hidden="true" /> : <FiEye aria-hidden="true" />}
        </button>
      </div>
      {errors.confirmPassword && (
        <p className="error" id="register-confirm-password-error">{errors.confirmPassword}</p>
      )}
    </AuthForm>
  );
}

export default Register;
