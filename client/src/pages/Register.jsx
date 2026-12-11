
import React, { useState } from "react";
import axios from "axios";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import AuthForm from "../components/AuthForm";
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

  const handleChange = (e) => {
    const { name, value } = e.target;

    setValues({ ...values, [name]: value });

    setErrors({ ...errors, [name]: "" });
  };

  // Validate form
  const validateForm = () => {
    const newErrors = {};

    if (!values.username.trim()) {
      newErrors.username = "Username is required.";
    } else if (values.username.trim().length < 3) {
      newErrors.username = "Username must be at least 3 characters.";
    } else if (values.username.trim().length > 20) {
      newErrors.username = "Username cannot exceed 20 characters.";
    }

    if (!values.email.trim()) {
      newErrors.email = "Email is required.";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)) {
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
        toast.error(data.msg);
        return;
      }

      localStorage.setItem("chat-app-user", JSON.stringify(data.user));
      navigate("/", { replace: true });

    } catch (error) {
      toast.error(
        error.response?.data?.msg ||
        "Unable to create your account. Please try again."
      );
    }
  };

  return (
    <AuthForm
      onSubmit={handleSubmit}
      buttonText="Create account"
      footer={
        <>
          Already have an account? <Link to="/login">Log in</Link>
        </>
      }
    >
      <h1>Create an Account</h1>

      <input
        type="text"
        name="username"
        placeholder="Username"
        autoComplete="username"
        value={values.username}
        onChange={handleChange}
      />
      {errors.username && (
        <p className="error">{errors.username}</p>
      )}

      <input
        type="email"
        name="email"
        placeholder="Email"
        autoComplete="email"
        value={values.email}
        onChange={handleChange}
      />
      {errors.email && (
        <p className="error">{errors.email}</p>
      )}

      <input
        type="password"
        name="password"
        placeholder="Password"
        autoComplete="new-password"
        value={values.password}
        onChange={handleChange}
      />
      {errors.password && (
        <p className="error">{errors.password}</p>
      )}

      <input
        type="password"
        name="confirmPassword"
        placeholder="Confirm password"
        autoComplete="new-password"
        value={values.confirmPassword}
        onChange={handleChange}
      />
      {errors.confirmPassword && (
        <p className="error">{errors.confirmPassword}</p>
      )}
    </AuthForm>
  );
}

export default Register;
