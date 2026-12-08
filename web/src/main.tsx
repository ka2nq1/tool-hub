import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { Tooltip } from "./components/Tooltip";
import "./lib/theme";
import "./styles.css";

createRoot(document.getElementById("root")!).render(<StrictMode><App /><Tooltip /></StrictMode>);
