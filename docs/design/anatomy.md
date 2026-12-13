# Telewave — Anatomy (Telegram Web dark, recreated)

Reference: Telegram Web (web.telegram.org) dark theme, observed at desktop width. All artwork/data fictional; layout/density recreated with CSS-var tokens. No copied logos/assets.

## Layout (desktop ≥1024px)
- **Left rail (chat list): ~340px**, full height, own scroll. Top: hamburger + search pill. Below: folder tabs row (All, Unread, Groups, Channels, Personal) as text tabs with accent underline. Stories strip (horizontal avatars) under tabs. Chat rows ~64px: 48px avatar, title (15px/500), last-message preview (14px, muted, truncated), time (12px muted) top-right, unread badge (accent pill, white text) below time. Selected row: accent-tinted background. Hover: one-step lighter surface.
- **Center pane:** header 56px (avatar 40px, title 16px/600, subtitle 13px muted "online"/"N members"/"N subscribers", right icons: search, phone, more). Pinned-message bar under header when pinned. Message area scrolls; background is a deep blue-green patterned surface (CSS gradient dots, no image). Bubbles: max-width ~65%, radius 12px (tail 4px on last-in-group), own messages accent-tinted dark green/blue, others dark slate. Bubble meta: time 11px + ticks (single ✓ sent, double ✓✓ read) inline right. Day dividers: centered pill, muted. Composer: rounded pill input + emoji/attach/send icon buttons, 56px bar.
- **Right info panel: ~320px**, toggled from header avatar/more. Profile header (big avatar, name, status), bio/username rows, members/subscribers list with role labels, actions (leave, mute simulated).

## Dimensions & density
- Base spacing 4px scale: 4/8/12/16/20/24/32.
- Chat row 64px; header 56px; avatar 48px list / 40px header / 96px profile.
- Density: compact rows, 14–15px body text — the Telegram tell.

## Typography
System sans stack (-apple-system, "Segoe UI", Roboto…). Sizes: 12 micro, 13 secondary, 14 preview/body, 15 chat title, 16 header title, 20 modal titles. Weights 400/500/600.

## Color (dark tokens, :root default)
- bg-app #0e1621-ish deep navy; bg-rail slightly lighter; bg-panel; bg-hover white-alpha 4%; bg-active accent alpha; text-primary #fff; text-secondary #aeb6c2-ish; text-muted #6d7f8f-ish; border white-alpha 6%; accent Telegram-like blue #2aabee family (Telewave uses its own wave-teal/blue accent #2ea6ff→ we pick #3390ec-adjacent but brand-named Telewave blue). Own bubble: #2b5278-ish. Danger #e53935 family.

Separation by lightness steps + white-alpha borders, minimal shadows (menus/modals only).

## Icons
Inline SVG, 24px grid, 1.8px stroke, rounded caps, currentColor. Sizes 20 nav/rows, 24 headers. No emoji as UI icons (emoji only inside fictional message text).

## Micro-interactions
- Selected chat row accent tint; hover one-step surface shift; folder tab accent underline grows; bubble hover reveals reaction bar + menu; transitions 120–180ms ease-out opacity/background/transform; press scale 0.98. `prefers-reduced-motion` collapses to fade.

## Responsive
- ≥1024: three panes. 768–1023: right panel overlays. <768: single pane, chat list ↔ conversation with back button, touch targets ≥40px.
