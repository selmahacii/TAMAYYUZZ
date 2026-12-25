import type { Request } from "express";
import { and, eq } from "drizzle-orm";
import { db, enrollmentsTable, type lessonsTable } from "@workspace/db";
import { optionalUser } from "../middlewares/auth";

/** Qui regarde ce cours : l'équipe (formatrice du cours ou admin), une inscrite, ou une visiteuse. */
export async function courseAccess(req: Request, course: { id: number; coachId: number }) {
  const user = await optionalUser(req);
  if (!user) return { isStaff: false, isEnrolled: false };
  const [enrollment] = await db
    .select({ id: enrollmentsTable.id })
    .from(enrollmentsTable)
    .where(and(eq(enrollmentsTable.userId, user.id), eq(enrollmentsTable.courseId, course.id)));
  return { isStaff: user.role === "admin" || user.id === course.coachId, isEnrolled: !!enrollment };
}

/** Sans inscription, on montre le programme mais pas le contenu des leçons. */
export function hideContent<T extends Pick<typeof lessonsTable.$inferSelect, "videoUrl" | "pdfUrl" | "quizData">>(lesson: T): T {
  return { ...lesson, videoUrl: null, pdfUrl: null, quizData: null };
}
