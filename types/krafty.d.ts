/* Globals the parts of the extension share.

   Chrome loads each of these as a plain script rather than a module: the
   injected checkers must be standalone files, and the service worker pulls
   checkers.js in with importScripts. Declaring the globals here keeps
   `npm run typecheck` honest at both the definition and every call site.

   This file lives outside code/ so it is not packaged. */

/* js/i18n.js, injected ahead of every checker. */
declare var kraftyMessage: (
  key: string,
  substitutions?: string | string[]
) => string;

/* A count and its message, picking the "…One" variant of the key when the
   count is exactly one. */
declare var kraftyCount: (key: string, count: number) => string;

/* Panel stylesheet string, embedded by scripts/embed-panel-css.js and
   injected ahead of panel.js so each shadow root can style itself. */
declare var kraftyPanelCss: string;

/* js/panel.js builds the floating panels. */
declare var kraftySection: (into: HTMLElement, key: string) => HTMLElement;

declare var kraftyListHead: (
  into: HTMLElement,
  labelKey: string,
  copyLabel: string,
  read: () => string
) => void;

declare var kraftyPanel: (options: {
  id: string;
  className: string;
  title: string;
  onClose: () => void;
  /** Adds a button that runs the check again over the page as it is now. */
  onRescan?: () => void;
}) => { panel: HTMLElement; body: HTMLElement };

/* The shadow root a panel's chrome lives in, or the host itself before
   item 24. Callers that already hold the host ask here rather than assuming
   light-DOM children. */
declare var kraftyPanelRoot: (
  panel: Element | null | undefined
) => ShadowRoot | Element | null | undefined;

/* The findings block inside a panel: summary, copy-all button, and the list
   every reported finding is appended to. Shared so a second checker that
   reports findings does not grow a second copy of the wording. */
declare var kraftyFindings: (
  into: HTMLElement,
  /** False for a checker that does not read the body. */
  options?: { readsPage?: boolean }
) => {
  report: (
    level: "alert" | "note",
    key: string,
    substitutions?: string[]
  ) => void;
  /** For a caller holding text it has already resolved, such as a count. */
  reportText: (level: "alert" | "note", text: string) => void;
  /** For something missing, worded to leave out any shadow DOM not read. */
  reportAbsent: (level: "alert" | "note", key: string) => void;
};

/* What the checkers did not read because it sits in shadow DOM, as a line of
   text, or "" when there is none. */
declare var kraftyUnseenText: () => string;

/* The same line put in a panel, and returned. */
declare var kraftyUnseenNote: (into: HTMLElement) => string;

/* The "scanned at" line a reporting panel ends on. Defaults to a div and
   the time of day; the token panel passes a paragraph and the date too. */
declare var kraftyScannedNote: (
  into: HTMLElement,
  options?: { tag?: "div" | "p"; time?: string }
) => void;

/* Records work a panel's findings are waiting on, so the review can wait for
   it too. The entry is dropped when the work finishes. */
declare var kraftyTrack: (id: string, work: Promise<unknown>) => void;

/* That unfinished work, by panel id. Absent until something is tracked. */
declare var kraftyPending: Record<string, Promise<void>> | undefined;

/* An element's text without what style, script and noscript hold. */
declare var kraftyTextOf: (element: Element | null | undefined) => string;
declare var kraftyExposed: (element: Element) => boolean;

/* Text an aria-labelledby value resolves to, or "" when none of the ids
   name an element that has text. The rest of each checker's name rules
   stay in that checker. */
declare var kraftyTextByIds: (labelledBy: string) => string;

/* A button that copies what its callback returns, with a fallback for
   http:// pages where navigator.clipboard does not exist. */
declare var kraftyCopyButton: (
  label: string,
  read: () => string
) => HTMLButtonElement;

/* Wire a findings row to the element it names: hover previews a box over it,
   click scrolls to it and pins the box (item 23). Returns false and marks
   the row inert when the target is not painted. */
declare var kraftyPointAt: (row: HTMLElement, target: Element) => boolean;

/* Remove both pointer boxes, so a pinned one does not outlive the findings
   it belonged to. Called when a panel is rebuilt or closed. */
declare var kraftyClearPointer: () => void;

/* Remembered panel positions, kept in the isolated world for the lifetime
   of the page. */
declare var kraftyPanelPositions:
  | Record<string, { left: number; top: number }>
  | undefined;

/* Set once panel.js has attached its resize listener, so re-injecting the
   file does not stack another one. */
declare var kraftyResizeBound: boolean | undefined;

/* Set once panel.js has attached the pointer scroll/resize sync. */
declare var kraftyPointerBound: boolean | undefined;

/* Escape-to-close is bound once; this file is injected again on every click. */
declare var kraftyEscapeBound: boolean | undefined;

/** Generation token for the image checker's async background probes. */
declare var kraftyImageScan: number | undefined;

/** Stops the alt checker's watchers from the injection that started them. */
declare var kraftyAltStop: (() => void) | undefined;

/* Set by the review before it injects altCheck.js, so that visit only
   defines the census and does not toggle the overlay. */
declare var kraftyAltCensusOnly: boolean | undefined;

/* Counts the images the alt labels would cover. Absent until altCheck.js
   has been injected. */
declare var kraftyAltCensus:
  | (() => {
      missing: number;
      empty: number;
      present: number;
      total: number;
      title: string;
      lines: string[];
    })
  | undefined;

/** Puts the dummy checker's originals back. The next injection is a fresh scope. */
declare var kraftyDummyStop: (() => void) | undefined;

/* checkers.js, shared by the popup and the service worker. */
interface Checker {
  /** Element id of the popup button that toggles it. */
  id: string;
  /** Name of the matching entry in the manifest's commands. */
  command: string;
  /** Script injected into the page. */
  file: string;
  /** Class the script toggles on <body>. */
  bodyClass: string;
  /** Whether subframes are checked too. */
  allFrames: boolean;
  /**
   * Element id of the panel this checker builds, for the ones that report
   * findings. Absent on the checkers that only draw over the page.
   */
  panelId?: string;
}

declare var kraftyReset: (tabId: number) => Promise<void>;

declare var kraftyCheckers: Checker[];
declare var kraftyEnsureStyles: (tabId: number) => Promise<void>;
declare var kraftyRunChecker: (
  tabId: number,
  checker: Checker
) => Promise<void>;
declare var kraftyActiveTabId: () => Promise<number | null>;

/* popup/qr.js — local QR encoder (vendored lean-qr). */
declare var kraftyQrGenerate: (
  text: string,
  options?: {
    minCorrectionLevel?: number;
    maxCorrectionLevel?: number;
    minVersion?: number;
    maxVersion?: number;
  }
) => {
  size: number;
  get: (x: number, y: number) => boolean;
  toCanvas: (
    canvas: HTMLCanvasElement,
    options?: { pad?: number; padX?: number; padY?: number }
  ) => void;
};

/* js/manuscriptCheck.js — drops a bar the page pins on scroll. Cleared
   when the checker turns off. */
declare var kraftyManuscriptUnpin: (() => void) | undefined;

/* Available to the service worker, which is a classic worker rather than a
   module. lib.webworker cannot be pulled in alongside lib.dom. */
declare function importScripts(...urls: string[]): void;
