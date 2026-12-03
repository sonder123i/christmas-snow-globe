import { env } from "cloudflare:workers";

const MAX_BUNDLE_BYTES = 2 * 1024 * 1024; // 2 MiB encrypted bundle ceiling
const MIN_BUNDLE_BYTES = 48; // 6B magic + 1B flags + 16B salt + 12B iv + >=13B cipher/tag
const DEFAULT_TTL_DAYS = 30;
const ALLOWED_ORIGINS = new Set([
	"https://sonder123i.github.io",
	"http://127.0.0.1:4173",
	"http://localhost:4173",
	"http://127.0.0.1:5173",
	"http://localhost:5173",
]);

const MAGIC_BYTES = [0x43, 0x54, 0x45, 0x4e, 0x43, 0x31]; // "CTENC1"
const BUNDLE_ID_RE = /^[A-Za-z0-9_-]{16,32}$/;

function corsHeaders(request: Request): Record<string, string> {
	const origin = request.headers.get("Origin") ?? "";
	const allowed = ALLOWED_ORIGINS.has(origin) ? origin : "https://sonder123i.github.io";
	return {
		"Access-Control-Allow-Origin": allowed,
		"Access-Control-Allow-Methods": "GET, POST, OPTIONS",
		"Access-Control-Allow-Headers": "Content-Type",
		"Access-Control-Max-Age": "86400",
		Vary: "Origin",
	};
}

function jsonResponse(
	data: Record<string, unknown>,
	status: number,
	request: Request
): Response {
	return new Response(JSON.stringify(data), {
		status,
		headers: {
			"Content-Type": "application/json; charset=utf-8",
			...corsHeaders(request),
		},
	});
}

function generateBundleId(): string {
	const bytes = new Uint8Array(16);
	crypto.getRandomValues(bytes);
	let bin = "";
	for (const b of bytes) bin += String.fromCharCode(b);
	return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function hasMagicHeader(bytes: Uint8Array): boolean {
	if (bytes.byteLength < MIN_BUNDLE_BYTES) return false;
	for (let i = 0; i < MAGIC_BYTES.length; i += 1) {
		if (bytes[i] !== MAGIC_BYTES[i]) return false;
	}
	return true;
}

export default {
	async fetch(request: Request): Promise<Response> {
		if (request.method === "OPTIONS") {
			return new Response(null, { status: 204, headers: corsHeaders(request) });
		}

		const url = new URL(request.url);

		if (request.method === "GET" && url.pathname === "/health") {
			return jsonResponse({ ok: true }, 200, request);
		}

		if (request.method === "POST" && url.pathname === "/api/bundle") {
			const lenHeader = request.headers.get("Content-Length");
			if (lenHeader && Number(lenHeader) > MAX_BUNDLE_BYTES) {
				return jsonResponse({ error: "Bundle exceeds 2 MiB limit" }, 413, request);
			}

			const buf = await request.arrayBuffer();
			if (buf.byteLength > MAX_BUNDLE_BYTES) {
				return jsonResponse({ error: "Bundle exceeds 2 MiB limit" }, 413, request);
			}

			const view = new Uint8Array(buf);
			if (!hasMagicHeader(view)) {
				return jsonResponse({ error: "Invalid encrypted bundle format" }, 400, request);
			}

			const ttlParam = Number(url.searchParams.get("ttl"));
			const ttlDays = ttlParam === 7 ? 7 : DEFAULT_TTL_DAYS;
			const expirationTtl = ttlDays * 86_400;

			const id = generateBundleId();
			await env.PHOTO_BUNDLES.put(id, buf, { expirationTtl });

			console.log(
				JSON.stringify({
					event: "bundle_stored",
					id,
					bytes: buf.byteLength,
					ttlDays,
				})
			);

			return jsonResponse({ id, ttlDays }, 201, request);
		}

		const match = url.pathname.match(/^\/api\/bundle\/([^/]+)$/);
		if (request.method === "GET" && match) {
			const id = match[1];
			if (!BUNDLE_ID_RE.test(id)) {
				return jsonResponse({ error: "Invalid bundle id" }, 400, request);
			}

			const data = await env.PHOTO_BUNDLES.get(id, "arrayBuffer");
			if (!data) {
				return jsonResponse({ error: "Bundle not found or expired" }, 404, request);
			}

			return new Response(data, {
				status: 200,
				headers: {
					"Content-Type": "application/octet-stream",
					"Cache-Control": "private, max-age=3600",
					...corsHeaders(request),
				},
			});
		}

		return jsonResponse({ error: "Not found" }, 404, request);
	},
} satisfies ExportedHandler;
