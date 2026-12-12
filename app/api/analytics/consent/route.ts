import { randomBytes } from "node:crypto";
import { allowIngress, consentInput, grantHash, noContent, readAnalyticsBody, registry, validGrant } from "@/lib/analytics-server";
import { stagingCaptureEnabled, stagingGrantContext, stagingRun } from "@/lib/analytics-staging-transport";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const run = stagingRun(request);
  if (!run) return new Response(null, { status: 404 });
  const body = await readAnalyticsBody(request);
  if ("status" in body) return new Response(null, { status: body.status });
  const input = consentInput.safeParse(body.value);
  if (!input.success) return new Response(null, { status: 400 });

  const runParams = { p_run: run.runId, p_case: run.fixture };
  if (input.data.action === "revoke") {
    const grant = request.headers.get("x-analytics-grant") ?? "";
    if (!validGrant(grant)) return new Response(null, { status: 400 });
    const revoked = await registry<boolean>(request, "analytics_staging_revoke", { ...runParams, p_hash: grantHash(grant) });
    return revoked === true ? noContent() : new Response(null, { status: revoked === false ? 404 : 503 });
  }

  if (!stagingCaptureEnabled()) return new Response(null, { status: 404 });
  const context = stagingGrantContext(input.data, run);
  if (!context) return new Response(null, { status: 400 });
  const ingress = await allowIngress(request, true);
  if (ingress !== true) return new Response(null, { status: ingress === false ? 429 : 503 });
  const grant = randomBytes(32).toString("hex");
  const issued = await registry<boolean>(request, "analytics_staging_issue", {
    ...runParams, p_hash: grantHash(grant), p_landing: context.landing, p_source: context.source, p_medium: context.medium
  });
  if (issued !== true || request.signal.aborted) return new Response(null, { status: issued === false ? 404 : 503 });
  return Response.json({ grant }, { headers: { "Cache-Control": "no-store" } });
}
