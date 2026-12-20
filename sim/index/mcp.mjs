#!/usr/bin/env node
/**
 * The other door to query.mjs (#355): a local MCP server over standard input and output, one JSON-RPC message a line, with nothing to
 * install. It reads the index once and answers as the command does.
 *
 *   claude mcp add simulator -- node <this repository>/sim/index/mcp.mjs
 */
import readline from "node:readline";
import url from "node:url";
import { answer, COMMANDS } from "./query.mjs";

const PROTOCOL = "2025-06-18";

/** One message's reply, or null for a notification, which has none. */
export async function handle(message, index = null) {
    const { id, method, params = {} } = message ?? {};
    if (id === undefined) return null;
    const ok = (result) => ({ jsonrpc: "2.0", id, result });
    switch (method) {
        case "initialize": return ok({ protocolVersion: params.protocolVersion ?? PROTOCOL, capabilities: { tools: {} }, serverInfo: { name: "simulator", version: "1.0.0" }, instructions: "Read Docs/agents/designing-with-the-simulator.md first. Never quote a figure without its margin." });
        case "ping": return ok({});
        case "tools/list": return ok({ tools: Object.entries(COMMANDS).map(([name, c]) => ({ name, description: c.says, inputSchema: { type: "object", properties: c.takes, required: c.needs, additionalProperties: false } })) });
        case "tools/call": {
            const out = await answer(params.name, params.arguments ?? {}, index);
            return ok({ content: [{ type: "text", text: JSON.stringify(out, null, 1) }], isError: !!out.error });
        }
        default: return { jsonrpc: "2.0", id, error: { code: -32601, message: `No method "${method}"` } };
    }
}

if (process.argv[1] && import.meta.url === url.pathToFileURL(process.argv[1]).href) {
    for await (const line of readline.createInterface({ input: process.stdin })) {
        if (!line.trim()) continue;
        let reply;
        try { reply = await handle(JSON.parse(line)); } catch (err) { reply = { jsonrpc: "2.0", id: null, error: { code: -32700, message: err.message } }; }
        if (reply) process.stdout.write(`${JSON.stringify(reply)}\n`);
    }
}
