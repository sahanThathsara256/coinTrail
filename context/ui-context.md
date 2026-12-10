# UI Context

## Theme

A clean, calm finance dashboard. Soft cool-gray surfaces, generous white space, and one blue accent color. Light and dark themes are both defined, and every component must work in both. The app follows the device's light or dark setting until the user picks a theme in Settings.

All values in this file live in the MUI theme in `client/src/theme/`. Components use theme tokens only, with no hardcoded hex values.

## Colors

Colors are MUI theme tokens. The first eleven rows use standard MUI palette paths. The Income, Expense, and Input border rows, and the chart palette, are custom palette entries added to the theme.

| Role               | Theme token                          | Light     | Dark      |
| ------------------ | ------------------------------------ | --------- | --------- |
| Page background    | `palette.background.default`         | `#F4F6FA` | `#0E1420` |
| Surface            | `palette.background.paper`           | `#FFFFFF` | `#161E2D` |
| Primary text       | `palette.text.primary`               | `#1B2433` | `#E7ECF4` |
| Muted text         | `palette.text.secondary`             | `#586274` | `#9FABBD` |
| Primary accent     | `palette.primary.main`               | `#1D5FD0` | `#7DA9FF` |
| Text on accent     | `palette.primary.contrastText`       | `#FFFFFF` | `#0E1420` |
| Border             | `palette.divider`                    | `#D5DBE5` | `#2A3447` |
| Error              | `palette.error.main`                 | `#C62828` | `#FF8F85` |
| Success            | `palette.success.main`               | `#1B7F46` | `#5FD08D` |
| Warning (80% alert) | `palette.warning.main`              | `#A65F00` | `#F0B24B` |
| Info               | `palette.info.main`                  | `#0B6B94` | `#63C5EE` |
| Income             | `palette.income.main`                | `#1B7F46` | `#5FD08D` |
| Expense            | `palette.expense.main`               | `#B73E1F` | `#FF9B78` |
| Input border       | `palette.inputBorder`                | `#808A9C` | `#667389` |

**Chart palette** (`palette.chart`): 8 colors in a fixed order. Categories get colors by position. The 8th color is gray and is used for "Other" and for everything beyond the first seven. Legends and labels are always shown. The "income vs expense" chart uses the Income and Expense tokens instead.

| Position | Light     | Dark      |
| -------- | --------- | --------- |
| 1        | `#1D5FD0` | `#7DA9FF` |
| 2        | `#D17B00` | `#F0B24B` |
| 3        | `#1B7F46` | `#5FD08D` |
| 4        | `#B73E1F` | `#FF9B78` |
| 5        | `#8250C4` | `#C3A1FF` |
| 6        | `#0B87A8` | `#63C5EE` |
| 7        | `#B8386B` | `#F08BB4` |
| 8 (gray) | `#6B7280` | `#A3ADBC` |

Rules:

- Color is never the only signal. Amounts also show a `+` or `−` sign, and lists and charts also use labels or icons.
- Border is for dividers and card edges. Form fields use Input border, so their edges are clearly visible.
- Contrast: every text color is at least 4.5:1 on both the Page background and the Surface, in light and dark. Input border is at least 3:1 on the Surface. Text on accent is 5.8:1 in light and 7.9:1 in dark. Light chart colors are at least 3:1 on the Surface, and dark chart colors are at least 7:1.

## Typography

| Role                | Font           | Theme key                     |
| ------------------- | -------------- | ----------------------------- |
| UI text             | Roboto         | `typography.fontFamily`       |
| Numbers (money)     | JetBrains Mono | `typography.fontFamilyMono`   |

- The mono font is used for every money amount: tables, lists, cards, totals, charts, and amount inputs.
- Fonts are self-hosted from the client, and only the weights that are used are loaded.

## Border Radius

| Context                                  | Radius |
| ---------------------------------------- | ------ |
| Inline / small UI (buttons, inputs, chips) | 6px  |
| Cards / panels                           | 12px   |
| Dialogs / overlays                       | 16px   |

`shape.borderRadius` is 6px. The card and dialog radii are set through component overrides in the theme.

## Component Library

- Material UI. Use MUI components directly, and change their look only through the theme (component overrides in `client/src/theme/`).
- Build a custom component only when MUI does not have one. Shared components live in `client/src/shared/`.
- Dates use the native browser date input inside an MUI `TextField`. This applies to the record date and to the custom period "from" and "to" dates.
- Charts use Recharts with the chart palette above.

## Layout Patterns

- App shell on desktop: a collapsible left sidebar (260px expanded, 72px collapsed, desktop only) with the page links, separated by a border; the chosen state persists per browser. A top bar holds the page title, the time period selector, the alerts bell, and the user menu. Pages: Dashboard, Records, Budgets, Goals, Recurring and Subscriptions, Reports, Chat, Settings.
- App shell on phones: a bottom navigation bar with the main pages and a "More" item for the rest. The top bar shows the title and the alerts bell.
- Time period selector: in the top bar on desktop, and a compact chip below the top bar on phones. It is shown only on the pages it affects: Dashboard, Records, Reports, and Chat.
- Records: a table on desktop, and a list of cards on phones. Each card shows the title, category, date, and amount.
- Add record: one "Add record" button (in the top bar on desktop, a floating button on phones) opens a centered dialog, full-screen on phones. The dialog has three tabs: Form, Type a sentence, and Scan a receipt. AI suggestions are shown in the same dialog for the user to confirm.
- Dashboard: summary cards on top (income, expenses, and the difference for the period), then a card grid with 2 columns on desktop and 1 column on phones: spending by category, income vs expense, spending trend, budget progress, and savings goals.
- Reports page: the compare view, the calendar view, and the PDF report.
- Alerts: a bell icon with an unread count in the top bar. It opens a list (a full-width sheet on phones), and each alert can be marked as read.
- Chat: its own page, with the message list and the input at the bottom.
- Landing page: a top bar with the logo and the Sign in and Sign up buttons ("Go to dashboard" when the user is signed in). Then a hero with the headline, a short description, and two buttons, with the text on the left and a screenshot on the right on desktop and one column on phones. Then a screenshots section, and then the privacy section.
- Loading: skeleton placeholders.
- Empty: an icon and one line (for example "No records in this period"), plus a button when there is an action.
- Errors: an inline alert with a "Try again" button. The message "AI is busy, try again later" uses the Info color.

## Icons

- MUI Icons, Outlined style.
- Sizes: 16px inline with text, 20px inside buttons, 24px in navigation and the top bar.
