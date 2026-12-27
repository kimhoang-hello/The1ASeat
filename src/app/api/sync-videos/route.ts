import { NextRequest, NextResponse } from "next/server";
import { jobAuthResponse } from "@/lib/job-auth";
import { runSyncVideos } from "@/lib/sync-videos";

export async function POST(request: NextRequest) {
  const denied = jobAuthResponse(request, process.env.SYNC_VIDEOS_SECRET, "SYNC_VIDEOS_SECRET");
  if (denied) return denied;
  const spaceId = process.env.CONTENTFUL_SPACE_ID;
  const managementToken = process.env.CONTENTFUL_MANAGEMENT_TOKEN;
  if (!spaceId || !managementToken) return NextResponse.json({ message: "not_configured" }, { status: 501 });
  const result = await runSyncVideos({ spaceId, managementToken });
  return NextResponse.json(result, { status: result.errors.length ? 500 : 200 });
}
