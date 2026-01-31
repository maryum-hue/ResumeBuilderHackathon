// config/router.jsx
import React from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Login from '../pages/loginsignup';
import Chat from '../components/chat'; // your future chat page
import PrivateRoute from '../components/privateroutes';

const Router = () => {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public route */}
        <Route path="/" element={<Login />} />

        {/* Protected chat route */}
        <Route
          path="/chat"
          element={
              <Chat />
          }
        />

        {/* Protected dashboard route if needed */}
        <Route
          path="/dashboard"
          element={
            <PrivateRoute>
              <Login /> {/* Or separate MainPage component */}
            </PrivateRoute>
          }
        />
      </Routes>
    </BrowserRouter>
  );
};

export default Router;
