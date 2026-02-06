import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { CloudflareClient } from "../cloudflare-client.js";
import { CloudflareApiError } from "../cloudflare-client.js";
import { DNS_RECORD_TYPES } from "../types.js";

const recordTypeEnum = z.enum(DNS_RECORD_TYPES);

const batchDeleteItem = z.object({
  id: z.string().describe("Record ID to delete"),
});

const batchRecordBase = z.object({
  type: recordTypeEnum,
  name: z.string(),
  content: z.string(),
  ttl: z.number().int().optional(),
  proxied: z.boolean().optional(),
  comment: z.string().optional(),
  tags: z.array(z.string()).optional(),
  priority: z.number().int().optional(),
});

const batchPatchItem = z.object({
  id: z.string().describe("Record ID to update"),
}).merge(batchRecordBase.partial().omit({}));

const batchPostItem = batchRecordBase;

export function registerBulkRecordTools(
  server: McpServer,
  client: CloudflareClient,
): void {
  server.registerTool(
    "batch_dns_records",
    {
      title: "Batch DNS Records",
      description:
        "Execute multiple DNS record operations (create, update, delete) in a single API call. Operations execute in order: deletes first, then patches, then posts.",
      inputSchema: {
        zone_id: z.string().describe("The zone ID"),
        deletes: z.array(batchDeleteItem).optional().describe("Records to delete"),
        patches: z.array(batchPatchItem).optional().describe("Records to partially update"),
        posts: z.array(batchPostItem).optional().describe("New records to create"),
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: true,
      },
    },
    async ({ zone_id, deletes, patches, posts }) => {
      try {
        const body: Record<string, unknown> = {};
        if (deletes) body.deletes = deletes;
        if (patches) body.patches = patches;
        if (posts) body.posts = posts;

        const response = await client.post(
          `/zones/${zone_id}/dns_records/batch`,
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
    "export_dns_records",
    {
      title: "Export DNS Records",
      description:
        "Export all DNS records for a zone in BIND format. Useful for backups or migrating to another DNS provider.",
      inputSchema: {
        zone_id: z.string().describe("The zone ID"),
      },
      annotations: {
        readOnlyHint: true,
      },
    },
    async ({ zone_id }) => {
      try {
        const text = await client.getText(
          `/zones/${zone_id}/dns_records/export`,
        );
        return {
          content: [{ type: "text" as const, text }],
        };
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "import_dns_records",
    {
      title: "Import DNS Records",
      description:
        "Import DNS records from BIND-formatted zone file content. Creates new records from the provided content.",
      inputSchema: {
        zone_id: z.string().describe("The zone ID"),
        bind_content: z.string().describe("BIND zone file content to import"),
        proxied: z
          .boolean()
          .optional()
          .describe("Whether imported records should be proxied through Cloudflare"),
      },
      annotations: {
        readOnlyHint: false,
      },
    },
    async ({ zone_id, bind_content, proxied }) => {
      try {
        const formData = new FormData();
        const blob = new Blob([bind_content], { type: "application/octet-stream" });
        formData.append("file", blob, "records.bind");
        if (proxied !== undefined) {
          formData.append("proxied", String(proxied));
        }

        const response = await client.postForm(
          `/zones/${zone_id}/dns_records/import`,
          formData,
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
