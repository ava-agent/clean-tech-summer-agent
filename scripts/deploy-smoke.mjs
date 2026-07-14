import { createStaticServer } from "./static-server.mjs";

const { server, url } = await createStaticServer({ port: 0 });

const checks = [
  { path: "", type: "text/html", contains: "data-budget-limit" },
  { path: "styles.css", type: "text/css", contains: ".app-shell" },
  { path: "script.js", type: "text/javascript", contains: "evaluateProduct" },
  { path: "decision-core.js", type: "text/javascript", contains: "calculateBudgetPlan" },
  { path: "_routes.json", type: "application/json", contains: "/api/*" },
  { path: "assets/optimized/silver-running-shoe-820.jpg", type: "image/jpeg" },
  { path: "assets/optimized/summer-tryon-contact-sheet-1100.jpg", type: "image/jpeg" },
  { path: "assets/optimized/agent-plan-workflow.png", type: "image/png" },
  { path: "assets/optimized/clean-tech-summer-agent-promo-720.mp4", type: "video/mp4" },
  { path: "_headers", type: "application/octet-stream", contains: "X-Content-Type-Options" },
];

const results = [];
try {
  for (const check of checks) {
    const response = await fetch(new URL(check.path, url));
    const contentType = response.headers.get("content-type") || "";
    const result = {
      path: `/${check.path}`,
      status: response.status,
      contentType,
      cacheControl: response.headers.get("cache-control") || "",
    };

    if (!response.ok) throw new Error(`${result.path} returned ${response.status}`);
    if (check.type && !contentType.includes(check.type)) {
      throw new Error(`${result.path} content-type ${contentType} did not include ${check.type}`);
    }
    if (check.contains) {
      const body = await response.text();
      if (!body.includes(check.contains)) throw new Error(`${result.path} did not include ${check.contains}`);
    }

    results.push(result);
  }

  console.log(JSON.stringify({ ok: true, url, results }, null, 2));
} finally {
  await new Promise((resolve) => server.close(resolve));
}
