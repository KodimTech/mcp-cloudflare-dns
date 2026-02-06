#!/usr/bin/env node

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { CloudflareClient } from "./cloudflare-client.js";
import { registerZoneTools } from "./tools/zones.js";
import { registerRecordTools } from "./tools/records.js";
import { registerBulkRecordTools } from "./tools/records-bulk.js";
import { registerAnalyticsTools } from "./tools/analytics.js";
import { registerDnssecTools } from "./tools/dnssec.js";

const token = process.env.CLOUDFLARE_API_TOKEN;
if (!token) {
  console.error(
    "Error: CLOUDFLARE_API_TOKEN environment variable is required.\n" +
      "Create an API token at https://dash.cloudflare.com/profile/api-tokens\n" +
      "Required permissions: Zone:Read, DNS:Edit, Analytics:Read",
  );
  process.exit(1);
}

const client = new CloudflareClient(token);

const server = new McpServer({
  name: "cloudflare-dns",
  version: "0.1.0",
});

registerZoneTools(server, client);
registerRecordTools(server, client);
registerBulkRecordTools(server, client);
registerAnalyticsTools(server, client);
registerDnssecTools(server, client);

const transport = new StdioServerTransport();
await server.connect(transport);
console.error("Cloudflare DNS MCP server running on stdio");
