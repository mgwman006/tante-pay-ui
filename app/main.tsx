import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { finishWalletSignIn } from "./services/walletAuth";

finishWalletSignIn();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
