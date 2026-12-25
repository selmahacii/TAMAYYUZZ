import { Router, type IRouter } from "express";
import { eq, and, count, inArray } from "drizzle-orm";
import { db, enrollmentsTable, coursesTable, usersTable, auditLogsTable } from "@workspace/db";
import { EnrollCourseBody } from "@workspace/api-zod";
import { requireAuth, type AuthenticatedRequest } from "../middlewares/auth";
import { formatCourse } from "./courses";
import { createNotification } from "./notifications";

const router: IRouter = Router();

router.get("/enrollments", requireAuth, async (req: AuthenticatedRequest, res): Promise<void> => {
  if (!req.user) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const userEnrollments = await db
    .select({
      enrollment: enrollmentsTable,
      course: coursesTable,
      coach: usersTable,
    })
    .from(enrollmentsTable)
    .innerJoin(coursesTable, eq(enrollmentsTable.courseId, coursesTable.id))
    .innerJoin(usersTable, eq(coursesTable.coachId, usersTable.id))
    .where(eq(enrollmentsTable.userId, req.user.id));

  const courseIds = userEnrollments.map((e) => e.enrollment.courseId);

  const enrollmentCounts =
    courseIds.length > 0
      ? await db
          .select({ courseId: enrollmentsTable.courseId, cnt: count() })
          .from(enrollmentsTable)
          .where(inArray(enrollmentsTable.courseId, courseIds))
          .groupBy(enrollmentsTable.courseId)
      : [];

  const countMap = new Map(enrollmentCounts.map((r) => [r.courseId, r.cnt]));

  res.json(
    userEnrollments.map(({ enrollment, course, coach }) => ({
      id: enrollment.id,
      courseId: enrollment.courseId,
      userId: enrollment.userId,
      enrolledAt: enrollment.enrolledAt.toISOString(),
      course: formatCourse(course, coach.name, countMap.get(enrollment.courseId) ?? 0),
    }))
  );
});

router.post("/enrollments", requireAuth, async (req: AuthenticatedRequest, res): Promise<void> => {
  if (!req.user) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const parsed = EnrollCourseBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { courseId } = parsed.data;

  const [course] = await db
    .select()
    .from(coursesTable)
    .where(eq(coursesTable.id, courseId));

  if (!course || !course.isPublished) {
    res.status(404).json({ error: "Course not found or not available" });
    return;
  }

  const [enrollment] = await db
    .insert(enrollmentsTable)
    .values({ userId: req.user.id, courseId })
    .onConflictDoNothing()
    .returning();

  // Déjà inscrite (double clic, retour arrière) : on renvoie l'inscription existante.
  if (!enrollment) {
    const [existing] = await db
      .select()
      .from(enrollmentsTable)
      .where(and(eq(enrollmentsTable.userId, req.user.id), eq(enrollmentsTable.courseId, courseId)));
    res.json({ ...existing, enrolledAt: existing.enrolledAt.toISOString() });
    return;
  }

  try {
    await db.insert(auditLogsTable).values({
      userId: req.user.id,
      action: "ENROLL_COURSE",
      entity: "enrollment",
      entityId: enrollment.id,
      details: { courseId, courseTitle: course.title },
      ipAddress: req.ip ?? null,
      userAgent: req.headers["user-agent"] || null,
    });
  } catch (e) {
    console.error("Audit log error on enrollment:", e);
  }

  const [coach] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.id, course.coachId));

  const admins = await db.select({ id: usersTable.id }).from(usersTable).where(eq(usersTable.role, "admin"));
  await Promise.all([
    createNotification({ userId: req.user.id, title: "Inscription confirmée", message: `Vous êtes inscrite à « ${course.title} ».`, type: "success", link: `/student/learn/${courseId}` }),
    createNotification({ userId: course.coachId, title: "Nouvelle inscription", message: `${req.user.name} s'est inscrite à « ${course.title} ».`, link: "/coach/courses" }),
    ...admins.map((a) => createNotification({ userId: a.id, title: "Nouvelle inscription", message: `${req.user!.name} s'est inscrite à « ${course.title} ».`, link: "/admin/dashboard" })),
  ]);

  const [countRow] = await db
    .select({ cnt: count() })
    .from(enrollmentsTable)
    .where(eq(enrollmentsTable.courseId, courseId));

  res.status(201).json({
    id: enrollment.id,
    courseId: enrollment.courseId,
    userId: enrollment.userId,
    enrolledAt: enrollment.enrolledAt.toISOString(),
    course: formatCourse(course, coach.name, countRow?.cnt ?? 1),
  });
});

export default router;
