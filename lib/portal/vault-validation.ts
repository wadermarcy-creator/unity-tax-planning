import { createHash } from "node:crypto";

export function validateFile(bytes: Buffer, name: string, mime: string) {
  if (bytes.length === 0 || bytes.length > 3 * 1024 * 1024) return false;
  if (!/^[\p{L}\p{N}][\p{L}\p{N} ._()-]{0,154}$/u.test(name)) return false;
  const extension = name.split(".").pop()?.toLowerCase();
  switch (mime) {
    case "application/pdf":
      return (
        extension === "pdf" &&
        bytes.subarray(0, 5).toString() === "%PDF-" &&
        bytes.subarray(-1024).toString("latin1").trimEnd().endsWith("%%EOF")
      );
    case "image/png":
      return (
        extension === "png" &&
        bytes.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex")) &&
        bytes
          .subarray(-12)
          .equals(Buffer.from("0000000049454e44ae426082", "hex"))
      );
    case "image/jpeg":
      return (
        (extension === "jpeg" || extension === "jpg") &&
        bytes.subarray(0, 3).equals(Buffer.from("ffd8ff", "hex")) &&
        bytes.subarray(-2).equals(Buffer.from("ffd9", "hex"))
      );
    default:
      return false;
  }
}

export function approvedDigest(digest: string, approved: string | undefined) {
  return (
    /^[a-f0-9]{64}$/.test(digest) &&
    approved
      ?.split(",")
      .map((value) => value.trim())
      .includes(digest) === true
  );
}

export function permittedFixture(bytes: Buffer, approved: string | undefined) {
  return approvedDigest(
    createHash("sha256").update(bytes).digest("hex"),
    approved,
  );
}

export async function readLimited(
  request: Request,
  maximum: number,
): Promise<Buffer | null> {
  if (!request.body || Number(request.headers.get("content-length")) > maximum)
    return null;
  const reader = request.body.getReader();
  let total = 0;
  const chunks: Uint8Array[] = [];
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maximum) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  return Buffer.concat(chunks, total);
}
