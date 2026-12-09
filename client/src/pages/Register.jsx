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

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (values.password !== values.confirmPassword) {
      toast.error("Passwords do not match.");
      return;
    }

    try {
      const { data } = await axios.post(registerRoute, {
        username: values.username,
        email: values.email,
        password: values.password,
      });

      if (!data.status) {
        toast.error(data.msg);
        return;
      }

      localStorage.setItem("chat-app-user", JSON.stringify(data.user));
      navigate("/", { replace: true });
    } catch (error) {
      toast.error(error.response?.data?.msg || "Unable to create your account. Please try again.");
    }
  };

  return (
    <AuthForm
      onSubmit={handleSubmit}
      buttonText="Create account"
      footer={<>Already have an account? <Link to="/login">Log in</Link></>}
    >
      <input
        type="text"
        name="username"
        placeholder="Username"
        autoComplete="username"
        minLength={3}
        maxLength={20}
        required
        value={values.username}
        onChange={(event) => setValues({ ...values, username: event.target.value })}
      />
      <input
        type="email"
        name="email"
        placeholder="Email"
        autoComplete="email"
        required
        value={values.email}
        onChange={(event) => setValues({ ...values, email: event.target.value })}
      />
      <input
        type="password"
        name="password"
        placeholder="Password"
        autoComplete="new-password"
        minLength={8}
        required
        value={values.password}
        onChange={(event) => setValues({ ...values, password: event.target.value })}
      />
      <input
        type="password"
        name="confirmPassword"
        placeholder="Confirm password"
        autoComplete="new-password"
        required
        value={values.confirmPassword}
        onChange={(event) => setValues({ ...values, confirmPassword: event.target.value })}
      />
    </AuthForm>
  );
}
export default Register