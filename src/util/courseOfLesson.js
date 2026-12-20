import { coursePlans, findLessonById } from "../config/config.js";

/**
 * The course a lesson or meta-lesson id belongs to, or null.
 * Lessons are matched by id or metaId (findLessonById); meta lessons by id,
 * in course.metaLessons or as lessons of type meta_lesson.
 */
export function findCourseOfLesson(lessonId) {
    if (lessonId == null) return null;
    const name = findLessonById(lessonId)?.courseName;
    if (name) {
        return coursePlans.find((c) => c.courseName === name) || null;
    }
    return (
        coursePlans.find(
            (c) =>
                (c.metaLessons || []).some((m) => m.id === lessonId) ||
                (c.lessons || []).some((l) => l.type === "meta_lesson" && l.id === lessonId)
        ) || null
    );
}

/** The lesson id in a #/lessons/<id> or #/lessons/<id>/problems hash, else null. */
export function lessonIdFromHash(hash) {
    const match = /^#\/lessons\/([^/?#]+)/.exec(hash || "");
    return match ? decodeURIComponent(match[1]) : null;
}
