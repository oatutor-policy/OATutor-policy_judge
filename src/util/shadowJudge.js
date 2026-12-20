/**
 * Shadow judge (policy study, DECISIONS #9 / #10, grill Q6, G2-Q3, G2-Q4).
 *
 * With the lesson flag `shadowJudge`, the answer-reveal judge runs on chatbot
 * replies in EVERY arm, not only in AnswerReveal. Its verdict feeds the help
 * penalty only when chat_penalty_mode is AnswerReveal (arm J); in the other
 * arms it is logged and nothing else.
 *
 * Stop rule per step (G2-Q3): no new judge call for a step once a verdict for
 * it came back "revealed", or once the first attempt on it was submitted. A
 * reply that finishes after the submit is therefore not judged.
 *
 * Waiting (G2-Q4, flag `waitForJudgeOnSubmit`): the first-attempt BKT update
 * of a step waits until the judge calls still running for that step are
 * settled, or until `timeoutMs` passes. Calls cut off by the timeout count as
 * "no penalty"; their late verdict is still logged, marked `expired`.
 *
 * Plain class, no React, so it can be unit-tested.
 */

import { HELP_PENALTY_MODES, getChatPenaltyMode } from "./helpPenaltyMode.js";

export const DEFAULT_JUDGE_TIMEOUT_MS = 10000;

export function isShadowJudgeLesson(lesson) {
    return lesson?.shadowJudge === true;
}

export function waitsForJudge(lesson) {
    return isShadowJudgeLesson(lesson) && lesson?.waitForJudgeOnSubmit === true;
}

export function judgeTimeoutMs(lesson) {
    const ms = Number(lesson?.judgeTimeoutMs);
    return Number.isFinite(ms) && ms > 0 ? ms : DEFAULT_JUDGE_TIMEOUT_MS;
}

/** Does a "revealed" verdict count for mastery in this lesson? Only in arm J. */
export function verdictCounts(lesson) {
    return getChatPenaltyMode(lesson) === HELP_PENALTY_MODES.ANSWER_REVEAL;
}

export class ShadowJudgeTracker {
    /**
     * @param {object} opts
     * @param {number} [opts.timeoutMs]
     * @param {(record: object) => void} [opts.onVerdict] called once per judge
     *   call when it settles (log it; apply the penalty if record.counts).
     * @param {() => boolean} [opts.counts] whether verdicts count (arm J)
     * @param {() => number} [opts.now]
     */
    constructor({
        timeoutMs = DEFAULT_JUDGE_TIMEOUT_MS,
        onVerdict = () => {},
        counts = () => false,
        now = () => Date.now(),
    } = {}) {
        this.timeoutMs = timeoutMs;
        this.onVerdict = onVerdict;
        this.counts = counts;
        this.now = now;
        this.reset();
    }

    /** Forget all steps (new problem). Calls still running are orphaned. */
    reset() {
        this.generation = (this.generation || 0) + 1;
        this.revealed = new Set();
        this.attempted = new Set();
        this.pending = new Map(); // stepIndex -> Set<entry>
    }

    canJudge(stepIndex) {
        return (
            Number.isInteger(stepIndex) &&
            !this.revealed.has(stepIndex) &&
            !this.attempted.has(stepIndex)
        );
    }

    hasPending(stepIndex) {
        return (this.pending.get(stepIndex)?.size || 0) > 0;
    }

    markFirstAttempt(stepIndex) {
        this.attempted.add(stepIndex);
    }

    /**
     * Track one judge call. `judgePromise` resolves to { answerRevealed, reason }
     * or rejects. Returns a promise of the verdict record (never rejects).
     */
    track(stepIndex, judgePromise, meta = {}) {
        const generation = this.generation;
        const entry = {
            stepIndex,
            requestedAtMs: this.now(),
            expired: false,
            revealedCounting: false,
        };
        if (!this.pending.has(stepIndex)) this.pending.set(stepIndex, new Set());
        this.pending.get(stepIndex).add(entry);

        entry.done = Promise.resolve(judgePromise).then(
            (res) => ({
                outcome: res?.answerRevealed ? "revealed" : "not_revealed",
                answerRevealed: Boolean(res?.answerRevealed),
                reason: res?.reason || "",
            }),
            (err) => ({
                outcome: "error",
                answerRevealed: false,
                reason: String(err?.message || err),
            })
        ).then((v) => {
            const stale = generation !== this.generation;
            if (!stale) {
                this.pending.get(stepIndex)?.delete(entry);
                if (v.answerRevealed) this.revealed.add(stepIndex);
            }
            const counts = Boolean(this.counts());
            const applied = v.answerRevealed && counts && !entry.expired && !stale;
            entry.revealedCounting = applied;
            const record = {
                ...meta,
                stepIndex,
                outcome: v.outcome,
                answerRevealed: v.answerRevealed,
                reason: v.reason,
                requestedAtMs: entry.requestedAtMs,
                verdictAtMs: this.now(),
                latencyMs: this.now() - entry.requestedAtMs,
                firstAttemptMadeAtVerdict: stale ? null : this.attempted.has(stepIndex),
                expired: entry.expired,
                staleProblem: stale,
                counts,
                penaltyApplied: applied,
            };
            try {
                this.onVerdict(record);
            } catch (e) {
                console.warn("[shadowJudge] onVerdict failed", e);
            }
            return record;
        });
        return entry.done;
    }

    /**
     * Wait for the judge calls still running for this step, at most timeoutMs.
     * Resolves { waited, timedOut, revealed, waitMs }; `revealed` = a counting
     * "revealed" verdict arrived in time.
     */
    async waitForStep(stepIndex) {
        const entries = Array.from(this.pending.get(stepIndex) || []);
        const start = this.now();
        if (!entries.length) {
            return { waited: false, timedOut: false, revealed: false, waitMs: 0 };
        }
        let timer;
        const timedOut = await Promise.race([
            Promise.all(entries.map((e) => e.done)).then(() => false),
            new Promise((resolve) => {
                timer = setTimeout(() => resolve(true), this.timeoutMs);
            }),
        ]);
        clearTimeout(timer);
        if (timedOut) {
            for (const e of entries) {
                if (!e.revealedCounting) e.expired = true;
            }
        }
        return {
            waited: true,
            timedOut,
            revealed: entries.some((e) => e.revealedCounting),
            waitMs: this.now() - start,
        };
    }
}
