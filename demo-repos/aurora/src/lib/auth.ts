import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getSession, verifySession } from "@/lib/session";
import { findUserById } from "@/lib/db";

export type SessionUser = {
  id: string;
  name: string;
  email: string;
  workspaceId: string;
};

export async function requireUser(): Promise<SessionUser> {
  const store = await cookies();
  const token = store.get("aurora_session")?.value;

  if (!token || !verifySession(token)) {
    redirect("/login");
  }

  const session = getSession(token);
  const user = await findUserById(session.userId);

  if (!user) {
    redirect("/login");
  }

  return user;
}
