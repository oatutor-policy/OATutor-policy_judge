import { findCourseOfLesson, lessonIdFromHash } from "./courseOfLesson";
import { coursePlans } from "../config/config.js";

describe("lessonIdFromHash", () => {
    test("lesson and problems routes", () => {
        expect(lessonIdFromHash("#/lessons/study")).toBe("study");
        expect(lessonIdFromHash("#/lessons/abc/problems")).toBe("abc");
        expect(lessonIdFromHash("#/lessons/study?x=1")).toBe("study");
    });
    test("other routes", () => {
        expect(lessonIdFromHash("")).toBeNull();
        expect(lessonIdFromHash("#/")).toBeNull();
        expect(lessonIdFromHash("#/debug/x")).toBeNull();
        expect(lessonIdFromHash(undefined)).toBeNull();
    });
});

describe("findCourseOfLesson", () => {
    const study = coursePlans.find((c) => c.requireConsent === true);

    test("the built study course carries the flags", () => {
        expect(study).toBeDefined();
        expect(study.hideNavigation).toBe(true);
    });
    test("root meta lesson, branch and sub-lesson resolve to the study", () => {
        expect(findCourseOfLesson("study")).toBe(study);
        expect(findCourseOfLesson(study.metaLessons[1].id)).toBe(study);
        expect(findCourseOfLesson(study.lessons[0].id)).toBe(study);
    });
    test("unknown or missing id", () => {
        expect(findCourseOfLesson("no-such-lesson")).toBeNull();
        expect(findCourseOfLesson(null)).toBeNull();
    });
});
