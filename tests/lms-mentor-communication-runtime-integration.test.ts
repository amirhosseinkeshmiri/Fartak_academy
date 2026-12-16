import assert from "node:assert/strict";
import test from "node:test";
import pg from "pg";

const databaseUrl = process.env.DATABASE_URL?.trim();
const confirmation = process.env.ADMIN_INTEGRATION_TEST_CONFIRM;

test(
  "mentor assignment, idempotent sessions, replacement, and historical policy",
  { skip: databaseUrl ? false : "DATABASE_URL unavailable; mentor communication integration skipped." },
  async (context) => {
    assert.ok(databaseUrl);
    assert.equal(confirmation, "I_UNDERSTAND_NON_PRODUCTION");
    const target = new URL(databaseUrl);
    const identity = `${target.hostname}/${target.pathname}`.toLowerCase();
    assert.equal(
      ["prod", "production", "runflare", "fartakacademy.com"].some((word) =>
        identity.includes(word),
      ),
      false,
    );

    const client = new pg.Client({ connectionString: databaseUrl });
    await client.connect();
    await client.query("BEGIN");
    try {
      const fixture = await client.query<{
        student_id: string;
        course_id: string;
        mentor_one: string;
        mentor_two: string;
        admin_id: string;
      }>(
        `SELECT enrollment.user_id AS student_id, enrollment.course_id,
                mentors.ids[1] AS mentor_one, mentors.ids[2] AS mentor_two,
                admin.id AS admin_id
           FROM lms_enrollments enrollment
           CROSS JOIN LATERAL (
             SELECT ARRAY_AGG(candidate.id ORDER BY candidate.id) AS ids
               FROM (SELECT id FROM users WHERE role = 'mentor' LIMIT 2) candidate
           ) mentors
           CROSS JOIN LATERAL (
             SELECT id FROM users WHERE role = 'admin' LIMIT 1
           ) admin
          WHERE CARDINALITY(mentors.ids) = 2
          LIMIT 1`,
      );
      if (!fixture.rows[0]) {
        context.skip("Fixture needs one enrollment, two mentors, and one admin.");
        return;
      }
      const row = fixture.rows[0];
      const assign = async (mentorId: string) => {
        await client.query(
          `INSERT INTO lms_mentor_student_assignments
             (mentor_id, student_id, course_id, assigned_by)
           VALUES ($1, $2, $3, $4)
           ON CONFLICT (student_id, course_id)
           DO UPDATE SET mentor_id = EXCLUDED.mentor_id,
                         assigned_by = EXCLUDED.assigned_by`,
          [mentorId, row.student_id, row.course_id, row.admin_id],
        );
        return client.query<{ id: string }>(
          `INSERT INTO lms_chat_sessions
             (mentor_id, student_id, teacher_id, course_id, conversation_type)
           VALUES ($1, $2, NULL, $3, 'mentor_student')
           ON CONFLICT (mentor_id, student_id, course_id)
           DO UPDATE SET mentor_id = EXCLUDED.mentor_id
           RETURNING id`,
          [mentorId, row.student_id, row.course_id],
        );
      };

      const first = await assign(row.mentor_one);
      const repeated = await assign(row.mentor_one);
      assert.equal(repeated.rows[0].id, first.rows[0].id);

      const replacement = await assign(row.mentor_two);
      assert.notEqual(replacement.rows[0].id, first.rows[0].id);
      const access = await client.query<{ mentor_id: string }>(
        `SELECT session.mentor_id
           FROM lms_chat_sessions session
           JOIN lms_mentor_student_assignments assignment
             ON assignment.mentor_id = session.mentor_id
            AND assignment.student_id = session.student_id
            AND assignment.course_id = session.course_id
          WHERE session.student_id = $1 AND session.course_id = $2`,
        [row.student_id, row.course_id],
      );
      assert.deepEqual(access.rows.map((item) => item.mentor_id), [row.mentor_two]);

      const history = await client.query(
        `SELECT id FROM lms_chat_sessions
          WHERE student_id = $1 AND course_id = $2
            AND conversation_type = 'mentor_student'`,
        [row.student_id, row.course_id],
      );
      assert.ok((history.rowCount ?? 0) >= 2);
    } finally {
      await client.query("ROLLBACK").catch(() => undefined);
      await client.end();
    }
  },
);
