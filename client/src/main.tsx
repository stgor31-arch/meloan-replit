import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";
import { registerServiceWorkerLifecycle } from "./lib/service-worker-updates";

createRoot(document.getElementById("root")!).render(<App />);

if (import.meta.env.PROD) {
  registerServiceWorkerLifecycle().catch((error) => console.error("Service worker registration failed", error));
}
