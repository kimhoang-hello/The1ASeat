import { NextRequest, NextResponse } from "next/server";
import { jobAuthResponse } from "@/lib/job-auth";
import { runExpireOffers } from "@/lib/expire-offers";

export async function POST(request: NextRequest) {
  const denied = jobAuthResponse(request, process.env.EXPIRE_OFFERS_SECRET, "EXPIRE_OFFERS_SECRET");
  if (denied) return denied;
  const spaceId = process.env.CONTENTFUL_SPACE_ID;
  const managementToken = process.env.CONTENTFUL_MANAGEMENT_TOKEN;
  if (!spaceId || !managementToken) return NextResponse.json({ message: "not_configured" }, { status: 501 });
  const result = await runExpireOffers({ spaceId, managementToken });
  return NextResponse.json(result, { status: result.errors.length ? 500 : 200 });
}
