import { logsPasteLength, pastedLength, pasteRegion } from "./pasteLength";

test("flag is off unless exactly true", () => {
    expect(logsPasteLength(undefined)).toBe(false);
    expect(logsPasteLength({})).toBe(false);
    expect(logsPasteLength({ logPasteLength: "true" })).toBe(false);
    expect(logsPasteLength({ logPasteLength: true })).toBe(true);
});

test("paste length only", () => {
    const ev = { clipboardData: { getData: () => "0.25" } };
    expect(pastedLength(ev)).toBe(4);
    expect(pastedLength({})).toBe(0);
    expect(pastedLength({ clipboardData: { getData: () => { throw new Error("x"); } } })).toBeNull();
});

test("paste region", () => {
    document.body.innerHTML = `
        <div data-oats-region="chat"><textarea id="c"></textarea></div>
        <input id="a" />
        <p id="o">text</p>`;
    expect(pasteRegion(document.getElementById("c"))).toBe("chat");
    expect(pasteRegion(document.getElementById("a"))).toBe("answer");
    expect(pasteRegion(document.getElementById("o"))).toBe("other");
    expect(pasteRegion(document.getElementById("o").firstChild)).toBe("other");
    expect(pasteRegion(null)).toBe("other");
});
