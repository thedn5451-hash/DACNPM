import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App.jsx";
import AppErrorBoundary from "./components/common/AppErrorBoundary.jsx";

createRoot(document.getElementById("root")).render(
  <BrowserRouter>
    <AppErrorBoundary><App /></AppErrorBoundary>
  </BrowserRouter>
);
