import { buildMexicoRuleDocument } from "../../../lib/machine-rules";

export const prerender = true;

export function GET() {
  return new Response(JSON.stringify(buildMexicoRuleDocument(), null, 2), {
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
}
