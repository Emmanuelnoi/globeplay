# Learning entry — first implementation

Bind to [DESIGN.md](DESIGN.md) and the compact workbench amendment. Preserve
Nocturne's typography, electric-blue controls, Lucide icons, panel geometry,
persistent globe, reduced-motion behavior, and visible save/ownership warnings.

## Flow and composition

- Explore retains labelled country search. Follow it with one compact suggested
  Capital Relay preview, its learning objective and approximate catalog duration,
  plus Quick quiz. Free exploration remains immediately available through search.
  Known discoveries or loaded quiz history replace the introduction with a
  returning-learner prompt leading to Your learning.
- Your learning is a labelled primary navigation button, independent of sign-in.
  Its dialog leads with device progress, a next action, optional quiz-history
  review, and Full Passport. No account conversion prompt on this first view.
- Next action precedence: current/unrecovered quiz, compatible unfinished device
  expedition in catalog order, then the device model's next goal. Quiz recovery
  and journey preview retain their existing explicit confirmation steps.
- Account-owned journeys and cloud totals remain in existing source-labelled
  views. Do not merge or reattribute them into the device summary.
- Keep Rankings in primary navigation when the existing public capability API
  confirms it, or while an explicit Rankings URL is open. Preserve a confirmed
  destination during transient network failure for its public offline cache.
  An unavailable direct link retains its message and practice action, without
  unusable period/mode filters. No feature flags are activated by this work.
- Requested mode controls server output and hydration; the global client store
  is not mutated during server rendering.

## States and accessibility

Named loading status; failed storage refresh shows an alert and Retry without
removing saved data. Hide stale next-step claims when refresh fails. Empty history
shows a useful first action. Refresh/reload and offline reads reuse IndexedDB.
Account changes never change device totals or expose another account snapshot.
Unsaved expedition checkpoints guard every new entry point. Reuse quiz recovery
guards rather than recovering from the overview itself.

Use real buttons, visible labels and focus rings. Explicitly focus clicked learning
triggers; Escape closes the existing Radix dialog and restores trigger focus.
Launching an activity returns focus to the workspace rather than a removed dialog
button. Controls wrap at narrow widths; allow dock scrolling at short heights.
No new colors, decorative cards, gradients, animation, or icon-only primary actions.

Persistent review scheduling, cross-source summaries, and measured onboarding
duration are follow-up tickets, not claims of this first implementation.
