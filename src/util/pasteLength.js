/**
 * Paste logging (DECISIONS #15, G2-Q10): how much text was pasted where,
 * never the text. Study only, behind the lesson flag logPasteLength (off
 * until the consent text covers it).
 *
 * Tab switches are NOT logged here: upstream's TabFocusTracker already
 * writes window focus/blur (with PID, arm, client time) to focusStatus on
 * every lesson route; time away and the problem/step follow in the analysis
 * from those timestamps.
 */

export function logsPasteLength(lesson) {
    return lesson?.logPasteLength === true;
}

/** Marks the AI tutor's DOM subtree, so pastes into the chat are told apart. */
export const CHAT_REGION_ATTR = "data-oats-region";
export const CHAT_REGION_VALUE = "chat";

function isEditable(el) {
    if (!el) return false;
    const tag = (el.tagName || "").toLowerCase();
    return tag === "input" || tag === "textarea" || el.isContentEditable === true;
}

/** "chat" (AI tutor input), "answer" (any other editable field), "other". */
export function pasteRegion(target) {
    const el = target && target.nodeType === 1 ? target : target?.parentElement;
    if (!el) return "other";
    if (el.closest && el.closest(`[${CHAT_REGION_ATTR}="${CHAT_REGION_VALUE}"]`)) return "chat";
    return isEditable(el) ? "answer" : "other";
}

/** Length of the pasted plain text; the text itself is never kept. */
export function pastedLength(event) {
    try {
        const text = event?.clipboardData?.getData("text") || "";
        return text.length;
    } catch (err) {
        return null;
    }
}
