import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Authenticator } from "@aws-amplify/ui-react";
import "@aws-amplify/ui-react/styles.css";
import "./amplify";
import { Notes } from "./Notes";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Authenticator variation="modal">{({ signOut, user }) => <Notes email={user?.signInDetails?.loginId} onSignOut={() => signOut?.()} />}</Authenticator>
  </StrictMode>,
);
