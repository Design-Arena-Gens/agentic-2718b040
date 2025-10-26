import { NextRequest, NextResponse } from "next/server";
import { fetchInbox } from "@/lib/gmail";
import { MissingConfigError } from "@/lib/env";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = request.nextUrl;
    const query = searchParams.get("query") ?? undefined;
    const label = searchParams.get("label") ?? undefined;
    const maxResultsParam = searchParams.get("maxResults");
    const maxResults = maxResultsParam ? Number.parseInt(maxResultsParam, 10) : undefined;

    const labelIds = label ? [label] : undefined;

    const payload = await fetchInbox({
      query,
      labelIds,
      maxResults,
    });

    return NextResponse.json({
      ...payload,
      refreshedAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Failed to fetch inbox", error);

    if (error instanceof MissingConfigError) {
      return NextResponse.json(
        {
          error: error.message,
          code: error.code,
        },
        {
          status: 500,
        },
      );
    }

    return NextResponse.json(
      {
        error: "Failed to summarize inbox. Please try again.",
      },
      { status: 500 },
    );
  }
}
