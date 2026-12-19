import fs from "node:fs";
import path from "node:path";

export const dynamic = "force-dynamic";

export async function GET() {
  const tunnelFile = path.join(process.cwd(), "data", "tunnel-url.json");
  let tunnelUrl: string | null = process.env.ARCMONO_TUNNEL_URL || null;

  if (!tunnelUrl && fs.existsSync(tunnelFile)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(tunnelFile, "utf8")) as {
        url?: string;
      };
      if (parsed.url) tunnelUrl = parsed.url;
    } catch {
      tunnelUrl = null;
    }
  }

  return Response.json({
    url: tunnelUrl,
  });
}
