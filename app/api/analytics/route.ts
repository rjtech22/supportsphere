import { allowIngress, decisionSchema, grantHash, noContent, parseAnalyticsEvent, readAnalyticsBody,
  registry, validGrant } from "@/lib/analytics-server";
import { captureStagingEvent, stagingCaptureEnabled, stagingCheckpoint, stagingEvent, stagingRun } from "@/lib/analytics-staging-transport";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const run = stagingRun(request);
  if (!run || !stagingCaptureEnabled()) return new Response(null, { status: 404 });
  const grant = request.headers.get("x-analytics-grant") ?? "";
  if (!validGrant(grant)) return new Response(null, { status: 401 });

  const ingress = await allowIngress(request, false);
  if (ingress !== true) return new Response(null, { status: ingress === false ? 429 : 503 });
  const body = await readAnalyticsBody(request);
  if ("status" in body) return new Response(null, { status: body.status });
  const event = parseAnalyticsEvent(body.value, run.origin);
  const sample = event && stagingEvent(event, run.origin);
  if (!event || !sample) return new Response(null, { status: 400 });
  const hash = grantHash(grant);
  if (!await stagingCheckpoint(request, run, "before_authorization", hash)) return new Response(null, { status: 503 });
  const decision = decisionSchema.safeParse(await registry(request, "analytics_authorize_event", {
    p_hash: hash, p_event_id: event.id
  }));
  if (!decision.success || request.signal.aborted) return new Response(null, { status: 503 });
  switch (decision.data.status) {
    case "disabled": return new Response(null, { status: 503 });
    case "limited": return new Response(null, { status: 429 });
    case "expired": return new Response(null, { status: 410 });
    case "replay": return new Response(null, { status: 409 });
  }

  if (!await stagingCheckpoint(request, run, "before_capture", hash) || request.signal.aborted) {
    return new Response(null, { status: 503 });
  }
  const captured = await captureStagingEvent(request, run, hash, event.id, sample);
  return captured === true ? noContent() : new Response(null, { status: 503 });
}
