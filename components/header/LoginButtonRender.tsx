"use client";
import React, { useEffect, useState } from "react";
import LoginDialog from "./Buttons/LoginDialog";
import DashboardButton from "./Buttons/DashboardButton";
import { getSession } from "@/data-layer/user/getSession";

function LoginButtonRender() {
  const [loggedIn, setLoggedIn] = useState(false);

  useEffect(() => {
    getSession().then((session) => setLoggedIn(!!session));
  }, []);

  return <div>{loggedIn ? <DashboardButton /> : <LoginDialog />}</div>;
}

export default LoginButtonRender;
