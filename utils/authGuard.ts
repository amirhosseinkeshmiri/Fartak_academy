import { getSession, SessionPayload } from "@/data-layer/user/getSession";

// Throws if the caller is not authenticated. Returns the verified session.
export async function requireAuth(): Promise<SessionPayload> {
  const session = await getSession();
  if (!session) {
    throw new Error("Unauthorized: authentication required");
  }
  return session;
}

// Throws if the caller is not an admin. Returns the verified session.
export async function requireAdmin(): Promise<SessionPayload> {
  const session = await getSession();
  if (!session) {
    throw new Error("Unauthorized: authentication required");
  }
  if (session.role !== "admin") {
    throw new Error("Forbidden: admin role required");
  }
  return session;
}

// Throws if the caller does not have the teacher role.
export async function requireTeacher(): Promise<SessionPayload> {
  const session = await getSession();
  if (!session) {
    throw new Error("Unauthorized: authentication required");
  }
  if (session.role !== "teacher" && session.role !== "admin") {
    throw new Error("Forbidden: teacher role required");
  }
  return session;
}

// Throws if the caller does not have the mentor role.
export async function requireMentor(): Promise<SessionPayload> {
  const session = await getSession();
  if (!session) {
    throw new Error("Unauthorized: authentication required");
  }
  if (session.role !== "mentor" && session.role !== "admin") {
    throw new Error("Forbidden: mentor role required");
  }
  return session;
}

// Throws if the caller is not admin, teacher, or mentor (any privileged role).
export async function requirePrivileged(): Promise<SessionPayload> {
  const session = await getSession();
  if (!session) {
    throw new Error("Unauthorized: authentication required");
  }
  const privileged = ["admin", "teacher", "mentor"];
  if (!privileged.includes(session.role)) {
    throw new Error("Forbidden: insufficient privileges");
  }
  return session;
}
