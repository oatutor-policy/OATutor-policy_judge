/**
 * Consent text for the policy study -- PLACEHOLDER.
 *
 * The protocol is not settled (Pardos). The old Prolific-Study text is the
 * protocol of another study (CPHS #2026-02-19319) and must NOT be reused here.
 * Replace every section below with the approved wording before launch, and
 * set CONSENT_DOC_URL / CONSENT_CPHS to the approved form.
 *
 * The approved text must cover at least these data points (TODO):
 *   1. Chat messages are sent to OpenAI (tutor model and the leak judge).
 *   2. The Prolific ID (plus study and session id) is stored with every record.
 *   3. Paste length and where it went (never the text), if logPasteLength is on.
 *   4. Automated verdicts on whether the tutor revealed an answer.
 *   5. Window focus/blur (= tab switches): upstream's TabFocusTracker logs it to
 *      focusStatus on every lesson, ALWAYS (no flag).
 *   (+ check: the lab database makes chatSessions publicly readable.)
 *
 * Bump CONSENT_VERSION whenever the wording changes materially -- the gate
 * stores the version it was accepted under and asks again under a newer one.
 */

const CONSENT_VERSION = "policy-placeholder-2026-12-20";

// Empty until there is an approved form: the gate then shows no link to it.
const CONSENT_DOC_URL = "";

const CONSENT_INSTITUTION = "University of California at Berkeley";
const CONSENT_TITLE = "Consent to Participate in Research";
const CONSENT_SUBTITLE = "PLACEHOLDER -- study title";
const CONSENT_CPHS = "PLACEHOLDER -- protocol number";

const CONSENT_SECTIONS = [
    {
        heading: "PLACEHOLDER -- not the approved consent text",
        paragraphs: [
            "This page is a placeholder. The approved consent text replaces it before the study launches.",
        ],
    },
    {
        heading: "Data collected (TODO: approved wording)",
        bullets: [
            "TODO: your messages to the AI tutor are sent to OpenAI.",
            "TODO: your Prolific ID is stored with your answers.",
            "TODO: the length of pasted text, never the text itself (only if enabled).",
            "TODO: when the study window gains or loses focus, e.g. switching tabs (always recorded).",
            "TODO: automated ratings of whether the tutor revealed an answer.",
        ],
    },
];

const CONSENT_CLOSING =
    'If you agree to take part in the research, please print a copy of this page to keep for future reference, then click on the "Accept" button below.';

const CONSENT_ACCEPT_LABEL = "Accept";
const CONSENT_DECLINE_LABEL = "I do not agree";
const CONSENT_PRINT_LABEL = "Print a copy";

const PROLIFIC_HOME_URL = "https://app.prolific.com/";

const CONSENT_DECLINE_HEADING = "You have not consented to take part.";
const CONSENT_DECLINE_BODY =
    "Nothing further will be recorded. Please return your submission on Prolific so that the place can be offered to someone else. Thank you for your time.";

export {
    CONSENT_VERSION,
    CONSENT_DOC_URL,
    CONSENT_INSTITUTION,
    CONSENT_TITLE,
    CONSENT_SUBTITLE,
    CONSENT_CPHS,
    CONSENT_SECTIONS,
    CONSENT_CLOSING,
    CONSENT_ACCEPT_LABEL,
    CONSENT_DECLINE_LABEL,
    CONSENT_PRINT_LABEL,
    CONSENT_DECLINE_HEADING,
    CONSENT_DECLINE_BODY,
    PROLIFIC_HOME_URL,
};
