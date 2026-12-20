import {
    ShadowJudgeTracker,
    isShadowJudgeLesson,
    waitsForJudge,
    judgeTimeoutMs,
    verdictCounts,
    DEFAULT_JUDGE_TIMEOUT_MS,
} from "./shadowJudge.js";

function deferred() {
    let resolve, reject;
    const promise = new Promise((res, rej) => {
        resolve = res;
        reject = rej;
    });
    return { promise, resolve, reject };
}

const flush = () => new Promise((r) => setTimeout(r, 0));

describe("lesson flags", () => {
    test("off by default", () => {
        expect(isShadowJudgeLesson({})).toBe(false);
        expect(waitsForJudge({ waitForJudgeOnSubmit: true })).toBe(false);
        expect(judgeTimeoutMs({})).toBe(DEFAULT_JUDGE_TIMEOUT_MS);
    });
    test("on", () => {
        const l = { shadowJudge: true, waitForJudgeOnSubmit: true, judgeTimeoutMs: 500 };
        expect(isShadowJudgeLesson(l)).toBe(true);
        expect(waitsForJudge(l)).toBe(true);
        expect(judgeTimeoutMs(l)).toBe(500);
    });
    test("verdict counts only in AnswerReveal", () => {
        expect(verdictCounts({ chat_penalty_mode: "AnswerReveal" })).toBe(true);
        expect(verdictCounts({ chat_penalty_mode: "OnOpen" })).toBe(false);
        expect(verdictCounts({ chat_penalty_mode: "Never" })).toBe(false);
        expect(verdictCounts({})).toBe(false);
    });
});

describe("stop rule (G2-Q3)", () => {
    test("no judging after the first attempt", () => {
        const t = new ShadowJudgeTracker();
        expect(t.canJudge(0)).toBe(true);
        t.markFirstAttempt(0);
        expect(t.canJudge(0)).toBe(false);
        expect(t.canJudge(1)).toBe(true);
    });

    test("no judging after a revealed verdict", async () => {
        const t = new ShadowJudgeTracker();
        await t.track(0, Promise.resolve({ answerRevealed: true }));
        expect(t.canJudge(0)).toBe(false);
        await t.track(1, Promise.resolve({ answerRevealed: false }));
        expect(t.canJudge(1)).toBe(true);
    });

    test("reset forgets steps; late verdicts of the old problem are stale", async () => {
        const records = [];
        const t = new ShadowJudgeTracker({ counts: () => true, onVerdict: (r) => records.push(r) });
        const d = deferred();
        const p = t.track(0, d.promise);
        t.markFirstAttempt(0);
        t.reset();
        expect(t.canJudge(0)).toBe(true);
        d.resolve({ answerRevealed: true });
        await p;
        expect(records[0].staleProblem).toBe(true);
        expect(records[0].penaltyApplied).toBe(false);
        expect(t.canJudge(0)).toBe(true);
    });
});

describe("records", () => {
    test("arm 0/1: logged, never applied", async () => {
        const records = [];
        const t = new ShadowJudgeTracker({ counts: () => false, onVerdict: (r) => records.push(r) });
        await t.track(0, Promise.resolve({ answerRevealed: true, reason: "x" }), { stepId: "s" });
        expect(records).toHaveLength(1);
        expect(records[0]).toMatchObject({
            stepId: "s",
            outcome: "revealed",
            counts: false,
            penaltyApplied: false,
            firstAttemptMadeAtVerdict: false,
        });
    });

    test("arm J: revealed is applied", async () => {
        const records = [];
        const t = new ShadowJudgeTracker({ counts: () => true, onVerdict: (r) => records.push(r) });
        await t.track(0, Promise.resolve({ answerRevealed: true }));
        expect(records[0].penaltyApplied).toBe(true);
    });

    test("judge error = no penalty, logged", async () => {
        const records = [];
        const t = new ShadowJudgeTracker({ counts: () => true, onVerdict: (r) => records.push(r) });
        await t.track(0, Promise.reject(new Error("HTTP 500")));
        expect(records[0]).toMatchObject({ outcome: "error", penaltyApplied: false });
        expect(t.hasPending(0)).toBe(false);
    });
});

describe("waitForStep (G2-Q4)", () => {
    test("nothing pending: no wait", async () => {
        const t = new ShadowJudgeTracker();
        expect(await t.waitForStep(0)).toMatchObject({ waited: false, revealed: false });
    });

    test("waits for a pending revealed verdict", async () => {
        const t = new ShadowJudgeTracker({ counts: () => true, timeoutMs: 1000 });
        const d = deferred();
        t.track(0, d.promise);
        const w = t.waitForStep(0);
        d.resolve({ answerRevealed: true });
        expect(await w).toMatchObject({ waited: true, timedOut: false, revealed: true });
    });

    test("timeout: no penalty; the late verdict is logged as expired", async () => {
        const records = [];
        const t = new ShadowJudgeTracker({
            counts: () => true,
            timeoutMs: 20,
            onVerdict: (r) => records.push(r),
        });
        const d = deferred();
        t.track(0, d.promise);
        const w = await t.waitForStep(0);
        expect(w).toMatchObject({ waited: true, timedOut: true, revealed: false });
        d.resolve({ answerRevealed: true });
        await flush();
        expect(records[0]).toMatchObject({ expired: true, penaltyApplied: false });
    });
});
