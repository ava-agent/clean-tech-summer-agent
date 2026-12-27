import { serve } from "./static-server.mjs";
import { verify } from "./http-checks.mjs";

const site = await serve();
try {
  await verify(site.url, false);
} finally {
  await site.stop();
}
