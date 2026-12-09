import React from 'react'
import {BrowserRouter, Navigate, Route, Routes} from "react-router-dom";
import { ToastContainer } from "react-toastify";

import Register from './pages/Register';
import Login from './pages/Login';
import Chat from './pages/Chat';
import "react-toastify/dist/ReactToastify.css";

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/register" element={<Register/>}/>
        <Route path="/login" element={<Login/>}/>
        <Route path="/" element={<Chat/>}/>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <ToastContainer position="bottom-right" theme="dark" />
    </BrowserRouter>
  )
}

export default App