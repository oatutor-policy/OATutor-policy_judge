import { heuristic } from "./defaultHeuristic.js";

// fixedLength (Platform._nextProblem) relies on these properties of the
// upstream heuristic when it passes a threshold of Infinity.
const problems = (masteries) => masteries.map((m, i) => ({ id: `p${i}`, probMastery: m }));

describe("defaultHeuristic under fixedLength (threshold Infinity)", () => {
    test("upstream threshold skips mastered problems", () => {
        expect(heuristic(problems([0.99, 0.99]), new Set(), 0.95)).toBeUndefined();
    });

    test("Infinity picks mastered problems too", () => {
        expect(heuristic(problems([0.99, 0.99]), new Set(), Infinity)).toBeDefined();
    });

    test("every problem once, then nothing", () => {
        const pool = problems([0.99, 0.99, 0.99, 0.99, 0.99]);
        const done = new Set();
        for (let i = 0; i < 5; i++) {
            const p = heuristic(pool, done, Infinity);
            expect(done.has(p.id)).toBe(false);
            done.add(p.id);
        }
        expect(heuristic(pool, done, Infinity)).toBeUndefined();
    });

    test("ties (one shared KC) break at random", () => {
        const pool = problems([0.5, 0.5, 0.5, 0.5, 0.5]);
        const firsts = new Set();
        for (let i = 0; i < 200; i++) firsts.add(heuristic(pool, new Set(), Infinity).id);
        expect(firsts.size).toBe(5);
    });

    test("irrelevant problems (probMastery null) stay excluded", () => {
        expect(heuristic([{ id: "x", probMastery: null }], new Set(), Infinity)).toBeUndefined();
    });
});
