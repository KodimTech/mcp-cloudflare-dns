import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { CloudflareClient } from "../cloudflare-client.js";
import { CloudflareApiError } from "../cloudflare-client.js";
import type { DnsRecord } from "../types.js";
import { DNS_RECORD_TYPES } from "../types.js";

const recordTypeEnum = z.enum(DNS_RECORD_TYPES);

export function registerRecordTools(
  server: McpServer,
  client: CloudflareClient,
): void {
  server.registerTool(
    "list_dns_records",
    {
      title: "List DNS Records",
      description:
        "List DNS records for a zone. Filter by record type, name, or content. Use this to find existing records before creating or updating them.",
      inputSchema: {
        zone_id: z.string().describe("The zone ID"),
        type: recordTypeEnum.optional().describe("Filter by record type (A, AAAA, CNAME, MX, TXT, etc.)"),
        name: z.string().optional().describe("Filter by exact record name (e.g., sub.example.com)"),
        content: z.string().optional().describe("Filter by record content/value"),
        proxied: z.boolean().optional().describe("Filter by Cloudflare proxy status"),
        search: z.string().optional().describe("General search across name and content"),
        comment: z.string().optional().describe("Filter by comment text (contains match)"),
        tag: z.string().optional().describe("Filter by tag (exact match, e.g., key:value)"),
        page: z.number().int().min(1).optional().describe("Page number (default: 1)"),
        per_page: z
          .number()
          .int()
          .min(1)
          .max(5000)
          .optional()
          .describe("Results per page (default: 100, max: 5000)"),
        order: z
          .enum(["type", "name", "content", "ttl", "proxied"])
          .optional()
          .describe("Field to order by"),
        direction: z.enum(["asc", "desc"]).optional().describe("Sort direction"),
      },
      annotations: {
        readOnlyHint: true,
      },
    },
    async ({ zone_id, type, name, content, proxied, search, comment, tag, page, per_page, order, direction }) => {
      try {
        const response = await client.get<DnsRecord[]>(
          `/zones/${zone_id}/dns_records`,
          {
            type,
            name,
            content,
            proxied: proxied !== undefined ? String(proxied) : undefined,
            search,
            comment,
            tag,
            page: page?.toString(),
            per_page: (per_page ?? 100).toString(),
            order,
            direction,
          },
        );
        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify(
                {
                  records: response.result,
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
    "get_dns_record",
    {
      title: "Get DNS Record",
      description: "Get full details of a specific DNS record by its record ID.",
      inputSchema: {
        zone_id: z.string().describe("The zone ID"),
        record_id: z.string().describe("The DNS record ID"),
      },
      annotations: {
        readOnlyHint: true,
      },
    },
    async ({ zone_id, record_id }) => {
      try {
        const response = await client.get<DnsRecord>(
          `/zones/${zone_id}/dns_records/${record_id}`,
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
    "create_dns_record",
    {
      title: "Create DNS Record",
      description:
        "Create a new DNS record in a zone. Supports all record types (A, AAAA, CNAME, MX, TXT, SRV, etc.). For proxied records, TTL is automatically set by Cloudflare.",
      inputSchema: {
        zone_id: z.string().describe("The zone ID"),
        type: recordTypeEnum.describe("DNS record type"),
        name: z.string().describe("DNS record name (e.g., 'example.com', 'sub.example.com', or '@' for root)"),
        content: z.string().describe("Record value (e.g., IP for A records, target for CNAME)"),
        ttl: z
          .number()
          .int()
          .min(1)
          .max(86400)
          .optional()
          .describe("TTL in seconds. Use 1 for automatic (default). Range: 60-86400 for non-proxied."),
        proxied: z
          .boolean()
          .optional()
          .describe("Whether to proxy through Cloudflare (orange cloud). Default: false."),
        comment: z.string().optional().describe("Comment for the DNS record"),
        tags: z.array(z.string()).optional().describe("Tags in format 'key:value'"),
        priority: z
          .number()
          .int()
          .optional()
          .describe("Priority for MX and SRV records"),
        data: z
          .record(z.unknown())
          .optional()
          .describe("Additional data for SRV, CAA, SSHFP, and other complex record types"),
      },
      annotations: {
        readOnlyHint: false,
      },
    },
    async ({ zone_id, type, name, content, ttl, proxied, comment, tags, priority, data }) => {
      try {
        const body: Record<string, unknown> = { type, name, content };
        if (ttl !== undefined) body.ttl = ttl;
        if (proxied !== undefined) body.proxied = proxied;
        if (comment !== undefined) body.comment = comment;
        if (tags !== undefined) body.tags = tags;
        if (priority !== undefined) body.priority = priority;
        if (data !== undefined) body.data = data;

        const response = await client.post<DnsRecord>(
          `/zones/${zone_id}/dns_records`,
          body,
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
    "update_dns_record",
    {
      title: "Update DNS Record",
      description:
        "Update an existing DNS record. Only provide the fields you want to change. Use list_dns_records first to find the record ID.",
      inputSchema: {
        zone_id: z.string().describe("The zone ID"),
        record_id: z.string().describe("The DNS record ID to update"),
        type: recordTypeEnum.optional().describe("New record type"),
        name: z.string().optional().describe("New record name"),
        content: z.string().optional().describe("New record content/value"),
        ttl: z.number().int().min(1).max(86400).optional().describe("New TTL in seconds (1 = automatic)"),
        proxied: z.boolean().optional().describe("New Cloudflare proxy status"),
        comment: z.string().optional().describe("New comment for the record"),
        tags: z.array(z.string()).optional().describe("New tags in format 'key:value'"),
      },
      annotations: {
        readOnlyHint: false,
      },
    },
    async ({ zone_id, record_id, type, name, content, ttl, proxied, comment, tags }) => {
      try {
        const body: Record<string, unknown> = {};
        if (type !== undefined) body.type = type;
        if (name !== undefined) body.name = name;
        if (content !== undefined) body.content = content;
        if (ttl !== undefined) body.ttl = ttl;
        if (proxied !== undefined) body.proxied = proxied;
        if (comment !== undefined) body.comment = comment;
        if (tags !== undefined) body.tags = tags;

        const response = await client.patch<DnsRecord>(
          `/zones/${zone_id}/dns_records/${record_id}`,
          body,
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
    "delete_dns_record",
    {
      title: "Delete DNS Record",
      description:
        "Permanently delete a DNS record. This action cannot be undone. Use list_dns_records first to confirm the record ID.",
      inputSchema: {
        zone_id: z.string().describe("The zone ID"),
        record_id: z.string().describe("The DNS record ID to delete"),
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: true,
      },
    },
    async ({ zone_id, record_id }) => {
      try {
        const response = await client.del<{ id: string }>(
          `/zones/${zone_id}/dns_records/${record_id}`,
        );
        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify(
                { deleted: true, id: response.result.id },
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
