import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { CloudflareClient } from "../cloudflare-client.js";
import { CloudflareApiError } from "../cloudflare-client.js";
import type { DnsAnalyticsReport } from "../types.js";

const metricsEnum = z.enum([
  "queryCount",
  "uncachedCount",
  "staleCount",
  "responseTimeAvg",
  "responseTimeMedian",
  "responseTime90th",
  "responseTime99th",
]);

const dimensionsEnum = z.enum([
  "queryName",
  "queryType",
  "responseCode",
  "responseCached",
  "coloName",
  "origin",
]);

export function registerAnalyticsTools(
  server: McpServer,
  client: CloudflareClient,
): void {
  server.registerTool(
    "get_dns_analytics",
    {
      title: "Get DNS Analytics",
      description:
        "Get DNS query analytics summary for a zone. Returns aggregate metrics like query count, response times, and cache performance over a time period.",
      inputSchema: {
        zone_id: z.string().describe("The zone ID"),
        metrics: z
          .array(metricsEnum)
          .optional()
          .describe("Metrics to return (default: all). Options: queryCount, uncachedCount, staleCount, responseTimeAvg, responseTimeMedian, responseTime90th, responseTime99th"),
        dimensions: z
          .array(dimensionsEnum)
          .optional()
          .describe("Dimensions to group by. Options: queryName, queryType, responseCode, responseCached, coloName, origin"),
        since: z
          .string()
          .optional()
          .describe("Start time in ISO 8601 format (e.g., 2024-01-01T00:00:00Z)"),
        until: z
          .string()
          .optional()
          .describe("End time in ISO 8601 format"),
        filters: z
          .string()
          .optional()
          .describe("Filters in Cloudflare analytics filter format (e.g., queryType==A)"),
        sort: z
          .string()
          .optional()
          .describe("Sort metrics (prefix with - for descending, e.g., -queryCount)"),
        limit: z
          .number()
          .int()
          .optional()
          .describe("Maximum number of rows to return"),
      },
      annotations: {
        readOnlyHint: true,
      },
    },
    async ({ zone_id, metrics, dimensions, since, until, filters, sort, limit }) => {
      try {
        const response = await client.get<DnsAnalyticsReport>(
          `/zones/${zone_id}/dns_analytics/report`,
          {
            metrics: metrics?.join(","),
            dimensions: dimensions?.join(","),
            since,
            until,
            filters,
            sort,
            limit: limit?.toString(),
          },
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
    "get_dns_analytics_by_time",
    {
      title: "Get DNS Analytics by Time",
      description:
        "Get DNS analytics broken down by time intervals. Returns time-series data for DNS metrics. Useful for monitoring trends and identifying patterns.",
      inputSchema: {
        zone_id: z.string().describe("The zone ID"),
        metrics: z.array(metricsEnum).optional().describe("Metrics to return (default: all)"),
        dimensions: z.array(dimensionsEnum).optional().describe("Dimensions to group by"),
        since: z.string().optional().describe("Start time in ISO 8601 format"),
        until: z.string().optional().describe("End time in ISO 8601 format"),
        time_delta: z
          .enum(["all", "auto", "year", "quarter", "month", "week", "day", "hour", "dekaminute", "minute"])
          .optional()
          .describe("Time interval for grouping data (default: auto)"),
        filters: z.string().optional().describe("Filters in Cloudflare analytics filter format"),
        sort: z.string().optional().describe("Sort metrics"),
        limit: z.number().int().optional().describe("Maximum rows to return"),
      },
      annotations: {
        readOnlyHint: true,
      },
    },
    async ({ zone_id, metrics, dimensions, since, until, time_delta, filters, sort, limit }) => {
      try {
        const response = await client.get<DnsAnalyticsReport>(
          `/zones/${zone_id}/dns_analytics/report/bytime`,
          {
            metrics: metrics?.join(","),
            dimensions: dimensions?.join(","),
            since,
            until,
            time_delta,
            filters,
            sort,
            limit: limit?.toString(),
          },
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
