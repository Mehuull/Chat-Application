import React, { useEffect, useState } from "react";
import axios from "axios";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import AuthForm from "../components/AuthForm";
import { loginRoute } from "../utils/APIroute";

function Login() {
  const navigate = useNavigate();
  const [values, setValues] = useState({ email: "", password: "" });

  useEffect(() => {
    if (localStorage.getItem("chat-app-user")) {
      navigate("/", { replace: true });
    }
  }, [navigate]);

  const handleSubmit = async (event) => {
    event.preventDefault();

    try {
      const { data } = await axios.post(loginRoute, values);
      if (!data.status) {
        toast.error(data.msg);
        return;
      }

      localStorage.setItem("chat-app-user", JSON.stringify(data.user));
      navigate("/", { replace: true });
    } catch (error) {
      toast.error(error.response?.data?.msg || "Unable to log in. Please try again.");
    }
  };

  return (
    <AuthForm
      onSubmit={handleSubmit}
      buttonText="Log in"
      footer={<>Don&apos;t have an account? <Link to="/register">Create one</Link></>}
    >
      <input
        type="email"
        name="email"
        placeholder="email"
        autoComplete="email"
        required
        value={values.email}
        onChange={(event) => setValues({ ...values, email: event.target.value })}
      />
      <input
        type="password"
        name="password"
        placeholder="Password"
        autoComplete="current-password"
        required
        value={values.password}
        onChange={(event) => setValues({ ...values, password: event.target.value })}
      />
    </AuthForm>
  );
}
export default Login