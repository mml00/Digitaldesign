import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";

import "./styles/styles.css";
import "./styles/process.css";
import "./styles/motion.css";

// vanilla controllers — self-boot once React has mounted the DOM
import "./lib/motion.js";
import "./lib/wave.js";

createRoot(document.getElementById("root")).render(<App />);
