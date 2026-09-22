import { buildMexicoRuleVersionRegistry } from "../../../lib/machine-rules";

export const prerender = true;

export function GET() {
  return new Response(JSON.stringify(buildMexicoRuleVersionRegistry(), null, 2), {
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
}
