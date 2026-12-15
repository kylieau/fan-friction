# Round 2 (Nov 25, 2026): Upcoming's Plans and Faves, and the tab bar

Kylie, Nov 25: split what Upcoming holds (your plans and your faves), and "play around" with the tab bar, maybe without the main add button, in ways that fit common patterns and what is already built. Live-app captures at 393 wide with sample plans and four followed teams; the orange label marks each mock. `00-tab-bar-and-upcoming-board.png` is all five side by side.

- `01`, `02` (A): **one Upcoming tab with a Plans | Faves switch** (the app's own segmented control), Plans first. The bar does not change. The band titles go, since the switch names the side. Today the same game shows twice (UCLA vs. USC in Your Plans and again in Your Faves); a side at a time ends that.
- `03` (B): **Plans and Faves as their own tabs; the + leaves the bar** and sits in each page header beside search, in action blue. Five even tabs: Explore, Plans, Faves, Activity, You.
- `04` (C): **the same five tabs; the + floats above the bar** at the lower right (the floating button pattern). Shown on Faves: it sits over the rows' right edge, where the answer buttons are.
- `05` (D): **four tabs in a capsule and the + set apart** at the trailing end (the iOS 26 pattern for one primary action), with A's switch inside Upcoming.

What each reverses: build 7 (Oct 21) put Your Plans on top of Your Faves in one tab (Kylie: "I agree that your plans goes on top of faves"); A and D keep the one tab and only add the switch. Build 7 also locked the center + after research, and rejected "four even tabs with no +" because every log would need a search or a browse; B, C, and D each keep a one-tap + somewhere. C brings back a floating button, which build 7 removed as redundant with the bar's +.

**Decided Dec 14, 2026 (Kylie):** none of the four as drawn. Faves stay on Upcoming and plans move to You ("keep faves on the main tab and then move plans onto You... I don't know that plans makes sense as its own tab"); the tab bar keeps build 7's layout. Built the same day (gap report row 7); the screens are in `after/`.
