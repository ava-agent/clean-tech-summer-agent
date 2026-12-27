import { deployment, verify } from "./http-checks.mjs";
await verify(deployment, true);
