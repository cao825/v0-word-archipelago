import { spawn } from "node:child_process";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, expect, it } from "vitest";

const IMAGE = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");

let server: Server | undefined;
afterEach(() => new Promise<void>((done) => (server ? server.close(() => done()) : done())));

/** Serve a healthy site with this share image on a local port, and return what the real script said. */
async function liveCheck(image: Buffer): Promise<{ code: number | null; output: string }> {
  const pages: Record<string, string | Buffer> = {
    "/": "Word Isles",
    "/api/leaderboard": '{"data":[]}',
    "/og-image.png": image,
    "/manifest.webmanifest": '{"name":"Word Isles"}',
  };
  const site = createServer((request, response) => {
    const body = pages[new URL(request.url ?? "/", "http://localhost").pathname];
    response.writeHead(body === undefined ? 404 : 200).end(body);
  });
  server = site;
  await new Promise<void>((ready) => site.listen(0, "127.0.0.1", ready));
  const base = `http://127.0.0.1:${(site.address() as AddressInfo).port}`;
  const child = spawn("bash", ["scripts/live-check.sh", base], { env: { ...process.env, LIVE_CHECK_TRIES: "1" } });
  let output = "";
  child.stdout.on("data", (chunk) => (output += chunk));
  const code = await new Promise<number | null>((done) => child.on("close", done));
  return { code, output };
}

it("a healthy site passes the live check", async () => {
  const { code, output } = await liveCheck(IMAGE);
  expect(output).not.toContain("FAILED");
  expect(code).toBe(0);
});

it("a share image that is cut short fails the live check", async () => {
  // It answers 200 with the right first bytes, and the transfer ends cleanly without the image's end marker.
  const { code, output } = await liveCheck(IMAGE.subarray(0, 40));
  expect(output).toContain("FAILED: share image");
  expect(output).toMatch(/wrong content \(.*40 bytes\)/);
  expect(code).toBe(1);
});
