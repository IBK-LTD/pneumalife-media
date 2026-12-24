import { NextResponse } from "next/server";

export async function POST(req: Request) {
  const { passcode, storedPasscode } = await req.json();

  const validPasscode =
    storedPasscode && typeof storedPasscode === "string" && storedPasscode.length > 0
      ? storedPasscode
      : process.env.ADMIN_PASSCODE;

  if (!passcode || passcode !== validPasscode) {
    return NextResponse.json({ error: "Invalid passcode" }, { status: 401 });
  }

  const res = NextResponse.json({ ok: true });
  res.cookies.set("admin_session", "1", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
  });
  return res;
}