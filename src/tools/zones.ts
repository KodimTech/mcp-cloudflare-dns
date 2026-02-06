import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { CloudflareClient } from "../cloudflare-client.js";
import { CloudflareApiError } from "../cloudflare-client.js";
import type { Zone } from "../types.js";

export function registerZoneTools(
  server: McpServer,
  client: CloudflareClient,
): void {
  server.registerTool(
    "list_zones",
    {
      title: "List Zones",
      description:
        "List all DNS zones in the Cloudflare account. Optionally filter by domain name or status. Returns zone IDs needed for other operations.",
      inputSchema: {
        name: z.string().optional().describe("Filter by domain name (e.g., example.com)"),
        status: z
          .enum(["active", "pending", "initializing", "moved", "deleted", "deactivated"])
          .optional()
          .describe("Filter by zone status"),
        page: z.number().int().min(1).optional().describe("Page number (default: 1)"),
        per_page: z
          .number()
          .int()
          .min(1)
          .max(50)
          .optional()
          .describe("Results per page (default: 20, max: 50)"),
      },
      annotations: {
        readOnlyHint: true,
      },
    },
    async ({ name, status, page, per_page }) => {
      try {
        const response = await client.get<Zone[]>("/zones", {
          name,
          status,
          page: page?.toString(),
          per_page: (per_page ?? 20).toString(),
        });
        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify(
                {
                  zones: response.result,
                  pagination: response.result_info,
                },
                null,
                2,
              ),
            },
          ],
        };
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "get_zone",
    {
      title: "Get Zone Details",
      description:
        "Get full details for a specific DNS zone by its zone ID. Returns zone configuration including name servers, status, and account info.",
      inputSchema: {
        zone_id: z.string().describe("The zone ID"),
      },
      annotations: {
        readOnlyHint: true,
      },
    },
    async ({ zone_id }) => {
      try {
        const response = await client.get<Zone>(`/zones/${zone_id}`);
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
