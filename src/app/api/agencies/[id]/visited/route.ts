import { NextResponse } from "next/server";

import { setAgencyState } from "@/lib/visited-agencies";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id: agencyId } = await params;

  if (!agencyId) {
    return NextResponse.json({ error: "Missing agency id." }, { status: 400 });
  }

  try {
    const body = (await request.json()) as { state?: number };
    // Default to toggling? but we expect explicit state.
    const state = typeof body.state === "number" && body.state >= 0 && body.state <= 2 ? body.state : 0;

    await setAgencyState(agencyId, state);

    return NextResponse.json({ agencyId, state }, { status: 200 });
  } catch (error) {
    console.error(`[POST /api/agencies/${agencyId}/visited] failed:`, error);
    return NextResponse.json({ error: "Could not update agency state." }, { status: 500 });
  }
}