import "@fontsource-variable/anek-devanagari/wght.css";
import "@fontsource-variable/anek-bangla/wght.css";
import "@fontsource-variable/anek-gurmukhi/wght.css";
import "@fontsource-variable/anek-kannada/wght.css";
import "@fontsource-variable/anek-tamil/wght.css";
import "@fontsource-variable/anek-telugu/wght.css";
import "./index.css";
import { createRoot } from "react-dom/client";
import App from "./App";

createRoot(document.getElementById("root")!).render(<App />);

if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("/sw.js").catch((error) => console.warn("Offline use unavailable", error)));
}
