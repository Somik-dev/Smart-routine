import { GridFSBucket, ObjectId } from "mongodb";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function GET(_request: NextRequest, context: { params: Promise<unknown> }) {
  const { id } = await context.params as { id: string };
  if (!ObjectId.isValid(id)) return new NextResponse(null, { status: 404 });
  const bucket = new GridFSBucket(db, { bucketName: "site_images" });
  const file = await bucket.find({ _id: new ObjectId(id) }).next();
  if (!file) return new NextResponse(null, { status: 404 });
  const chunks: Buffer[] = [];
  for await (const chunk of bucket.openDownloadStream(file._id)) chunks.push(Buffer.from(chunk));
  return new NextResponse(new Uint8Array(Buffer.concat(chunks)), {
    headers: {
      "Content-Type": typeof file.metadata?.contentType === "string" ? file.metadata.contentType : "application/octet-stream",
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
