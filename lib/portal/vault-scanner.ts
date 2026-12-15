import { createConnection, type Socket } from "node:net";
import { connect as connectTls } from "node:tls";

export type ScannerEndpoint =
  | { socketPath: string }
  | {
      host: string;
      port: number;
      ca: string;
      cert: string;
      key: string;
    };

export function scannerEndpoint(
  env: NodeJS.ProcessEnv,
): ScannerEndpoint | undefined {
  if (env.PORTAL_CLAMD_SOCKET?.startsWith("/"))
    return { socketPath: env.PORTAL_CLAMD_SOCKET };
  const host = env.PORTAL_CLAMD_TLS_HOST;
  const ca = env.PORTAL_CLAMD_TLS_CA,
    cert = env.PORTAL_CLAMD_TLS_CERT,
    key = env.PORTAL_CLAMD_TLS_KEY;
  const port = Number(env.PORTAL_CLAMD_TLS_PORT || 3311);
  if (
    !host ||
    !ca ||
    !cert ||
    !key ||
    !Number.isInteger(port) ||
    port < 1 ||
    port > 65535
  )
    return undefined;
  return { host, port, ca, cert, key };
}

export type ScanVerdict = "clean" | "infected" | "unavailable";

export function parseClamdReply(reply: Buffer): ScanVerdict {
  const text = reply.toString("utf8");
  if (text === "stream: OK\0") return "clean";
  if (/^stream: [^\0\r\n]+ FOUND\0$/.test(text)) return "infected";
  return "unavailable";
}

/** The scanner runs inside the isolated environment and never receives a filename. */
export async function scanFixture(
  bytes: Buffer,
  endpoint: ScannerEndpoint | undefined,
): Promise<ScanVerdict> {
  if (!endpoint) return "unavailable";
  return new Promise((resolve) => {
    let socket: Socket;
    try {
      socket =
        "socketPath" in endpoint
          ? createConnection({ path: endpoint.socketPath })
          : connectTls({
              ...endpoint,
              servername: endpoint.host,
              rejectUnauthorized: true,
              minVersion: "TLSv1.2",
            });
    } catch {
      resolve("unavailable");
      return;
    }
    let reply = Buffer.alloc(0);
    let settled = false;
    function finish(verdict: ScanVerdict) {
      if (settled) return;
      settled = true;
      clearTimeout(deadline);
      socket.destroy();
      resolve(verdict);
    }
    const deadline = setTimeout(() => finish("unavailable"), 20_000);
    socket.once("socketPath" in endpoint ? "connect" : "secureConnect", () => {
      const size = Buffer.alloc(4);
      size.writeUInt32BE(bytes.length);
      socket.write(Buffer.from("zINSTREAM\0"));
      socket.write(size);
      socket.write(bytes);
      socket.write(Buffer.alloc(4));
    });
    socket.on("data", (data: Buffer) => {
      if (reply.length + data.length > 4096) return finish("unavailable");
      reply = Buffer.concat([reply, data]);
      if (reply.includes(0)) finish(parseClamdReply(reply));
    });
    socket.once("error", () => finish("unavailable"));
    socket.once("close", () => finish("unavailable"));
  });
}
