#!/usr/bin/env node

const VERSION = "2024-11-05";
const TOOLS = [
  {
    name: "check_contrast",
    description: "Calculate WCAG 2.1 contrast ratio and AA/AAA results for foreground and background colors.",
    inputSchema: {
      type: "object",
      properties: {
        foreground: { type: "string", description: "Foreground color: hex, rgb(), rgba(), hsl(), or hsla()." },
        background: { type: "string", description: "Background color: hex, rgb(), rgba(), hsl(), or hsla()." },
      },
      required: ["foreground", "background"],
      additionalProperties: false,
    },
  },
];

const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));

function parseColor(input) {
  const value = input.trim().toLowerCase();
  let channels;
  if (value.startsWith("#")) {
    const hex = value.slice(1);
    const expanded = hex.length === 3 || hex.length === 4 ? [...hex].map((c) => c + c).join("") : hex;
    if (!/^[\da-f]{6,8}$/.test(expanded)) throw new Error(`Invalid hex color: ${input}`);
    channels = [0, 2, 4].map((i) => parseInt(expanded.slice(i, i + 2), 16) / 255);
    if (expanded.length === 8) channels.push(parseInt(expanded.slice(6, 8), 16) / 255);
  } else if (value.startsWith("rgb")) {
    const parts = value.match(/rgba?\(([^)]+)\)/)?.[1]?.split(/\s*,\s*|\s*\/\s*/);
    if (!parts || parts.length < 3) throw new Error(`Invalid rgb color: ${input}`);
    channels = parts.slice(0, 3).map((part) => part.endsWith("%") ? parseFloat(part) / 100 : parseFloat(part) / 255);
    if (parts[3]) channels.push(parts[3].endsWith("%") ? parseFloat(parts[3]) / 100 : parseFloat(parts[3]));
  } else if (value.startsWith("hsl")) {
    const parts = value.match(/hsla?\(([^)]+)\)/)?.[1]?.split(/\s*,\s*|\s*\/\s*/);
    if (!parts || parts.length < 3) throw new Error(`Invalid hsl color: ${input}`);
    const h = ((parseFloat(parts[0]) % 360) + 360) % 360 / 360;
    const s = clamp(parseFloat(parts[1]) / 100);
    const l = clamp(parseFloat(parts[2]) / 100);
    const hue = (n) => (n + h) % 1;
    const f = (n) => l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(hue(n) * 6 - 3, 1, 3 - hue(n) * 6));
    channels = [f(0), f(1 / 3), f(2 / 3)];
    if (parts[3]) channels.push(parts[3].endsWith("%") ? parseFloat(parts[3]) / 100 : parseFloat(parts[3]));
  } else {
    throw new Error(`Unsupported color format: ${input}`);
  }
  if (channels.some((channel) => !Number.isFinite(channel))) throw new Error(`Invalid color: ${input}`);
  return channels;
}

function luminance(color) {
  const [r, g, b] = parseColor(color).map((channel) => channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function resultFor(foreground, background) {
  const ratio = (Math.max(luminance(foreground), luminance(background)) + 0.05) / (Math.min(luminance(foreground), luminance(background)) + 0.05);
  return {
    foreground,
    background,
    ratio: Number(ratio.toFixed(2)),
    normalText: { AA: ratio >= 4.5, AAA: ratio >= 7 },
    largeText: { AA: ratio >= 3, AAA: ratio >= 4.5 },
    graphicsAndUi: ratio >= 3,
  };
}

function reply(id, result, error) {
  process.stdout.write(`${JSON.stringify({ jsonrpc: "2.0", id, ...(error ? { error } : { result }) })}\n`);
}

function handle(request) {
  if (request.method === "initialize") return reply(request.id, { protocolVersion: VERSION, capabilities: { tools: {} }, serverInfo: { name: "contrast-checker", version: "1.0.0" } });
  if (request.method === "notifications/initialized") return;
  if (request.method === "tools/list") return reply(request.id, { tools: TOOLS });
  if (request.method === "tools/call" && request.params?.name === "check_contrast") {
    try {
      const { foreground, background } = request.params.arguments ?? {};
      if (typeof foreground !== "string" || typeof background !== "string") throw new Error("foreground and background are required strings");
      const data = resultFor(foreground, background);
      return reply(request.id, { content: [{ type: "text", text: JSON.stringify(data, null, 2) }], structuredContent: data });
    } catch (error) {
      return reply(request.id, { content: [{ type: "text", text: error.message }], isError: true });
    }
  }
  if (request.id !== undefined) reply(request.id, null, { code: -32601, message: `Method not found: ${request.method}` });
}

let buffer = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk) => {
  buffer += chunk;
  for (let end = buffer.indexOf("\n"); end >= 0; end = buffer.indexOf("\n")) {
    const line = buffer.slice(0, end).trim();
    buffer = buffer.slice(end + 1);
    if (!line) continue;
    try { handle(JSON.parse(line)); } catch (error) { reply(null, null, { code: -32700, message: error.message }); }
  }
});
