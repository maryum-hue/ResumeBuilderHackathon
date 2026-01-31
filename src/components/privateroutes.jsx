// config/PrivateRoute.jsx
import React from 'react';
import { Navigate } from 'react-router-dom';
import { auth } from '../config/firebase';
import './chat.css'
const PrivateRoute = ({ children }) => {
  const user = auth.currentUser;

  if (!user) {
    // Not logged in → redirect to login page
    return <Navigate to="/" />;
  }

  return children; // user is authenticated → show protected component
};

export default PrivateRoute;
