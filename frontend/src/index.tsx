import React from "react";
import ReactDOM from "react-dom/client";
import "./index.css";
import App from "./App";
import { startAnalytics } from "./services/analytics";

const Stats = React.lazy(() => import("./components/Stats"));
const Apps = React.lazy(() => import("./components/Apps"));
const path = window.location.pathname.replace(/\/+$/, "");
const isStats = path === "/stats";

const root = ReactDOM.createRoot(
  document.getElementById("root") as HTMLElement,
);
root.render(
  <React.StrictMode>
    {isStats ? (
      <React.Suspense fallback={null}>
        <Stats />
      </React.Suspense>
    ) : path === "/apps" ? (
      <App>
        <React.Suspense fallback={<div className="page-loading" />}>
          <Apps />
        </React.Suspense>
      </App>
    ) : (
      <App />
    )}
  </React.StrictMode>,
);

if (!isStats) startAnalytics();
