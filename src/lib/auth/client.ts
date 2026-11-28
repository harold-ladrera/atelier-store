import { inferAdditionalFields } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";
import type { auth } from "./index";

// Same-origin by default; set baseURL only if the auth server lives elsewhere.
export const authClient = createAuthClient({
  plugins: [inferAdditionalFields<typeof auth>()],
});
