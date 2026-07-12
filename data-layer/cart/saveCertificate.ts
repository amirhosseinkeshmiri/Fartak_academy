"use server";

import { db } from "@/utils/db";
import { requireAuth } from "@/utils/authGuard";

type SaveCertificateParams = {
  course_id: string;
  user_id: string;
};

export async function saveCertificate({
  course_id,
  user_id,
}: SaveCertificateParams): Promise<string> {
  // Guard 1: caller must be authenticated.
  const session = await requireAuth();

  // Guard 2: caller can only create a certificate for themselves.
  // Prevents cross-user certificate forgery even when called directly.
  if (session.user_id !== user_id) {
    throw new Error("Forbidden: cannot create a certificate for another user");
  }

  // Guard 3: verify enrollment inside the action, not only in the calling page.
  // This closes the bypass path where a caller invokes the action endpoint directly.
  const enrollment = await db.query(
    `SELECT 1 FROM enrollments WHERE user_id = $1 AND course_id = $2 LIMIT 1`,
    [user_id, course_id]
  );

  if (enrollment.rows.length === 0) {
    throw new Error("Forbidden: not enrolled in this course");
  }

  // certificates.user_id FK references users_info.id (PK), not users.id.
  const userInfoRow = await db.query(
    `SELECT id FROM users_info WHERE user_id = $1 LIMIT 1`,
    [user_id]
  );

  if (userInfoRow.rows.length === 0) {
    throw new Error("User profile not found");
  }

  const userInfoId: string = userInfoRow.rows[0].id;

  const existing = await db.query(
    `
    SELECT certificate_id
    FROM certificates
    WHERE course_id = $1 AND user_id = $2
    LIMIT 1
    `,
    [course_id, userInfoId]
  );

  if (existing.rows.length > 0) {
    return existing.rows[0].certificate_id;
  }

  const inserted = await db.query(
    `
    INSERT INTO certificates (course_id, user_id)
    VALUES ($1, $2)
    RETURNING certificate_id
    `,
    [course_id, userInfoId]
  );

  return inserted.rows[0].certificate_id;
}
