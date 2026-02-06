import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { CloudflareClient } from "../cloudflare-client.js";
import { CloudflareApiError } from "../cloudflare-client.js";
import type { DnssecStatus } from "../types.js";

export function registerDnssecTools(
  server: McpServer,
  client: CloudflareClient,
): void {
  server.registerTool(
    "get_dnssec_status",
    {
      title: "Get DNSSEC Status",
      description:
        "Get the DNSSEC configuration and status for a zone. Returns DS record details needed for registrar configuration.",
      inputSchema: {
        zone_id: z.string().describe("The zone ID"),
      },
      annotations: {
        readOnlyHint: true,
      },
    },
    async ({ zone_id }) => {
      try {
        const response = await client.get<DnssecStatus>(
          `/zones/${zone_id}/dnssec`,
        );
        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify(response.result, null, 2),
            },
          ],
        };
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "update_dnssec_status",
    {
      title: "Update DNSSEC Status",
      description:
        "Enable or disable DNSSEC for a zone. When enabling, Cloudflare generates the required keys and provides the DS record for your registrar.",
      inputSchema: {
        zone_id: z.string().describe("The zone ID"),
        status: z
          .enum(["active", "disabled"])
          .describe("Set to 'active' to enable or 'disabled' to disable DNSSEC"),
      },
      annotations: {
        readOnlyHint: false,
      },
    },
    async ({ zone_id, status }) => {
      try {
        const response = await client.patch<DnssecStatus>(
          `/zones/${zone_id}/dnssec`,
          { status },
        );
        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify(response.result, null, 2),
            },
          ],
        };
      } catch (error) {
        return errorResult(error);
      }
    },
  );
}

function errorResult(error: unknown) {
  const message =
    error instanceof CloudflareApiError
      ? error.message
      : `Unexpected error: ${String(error)}`;
  return {
    content: [{ type: "text" as const, text: message }],
    isError: true,
  };
}
