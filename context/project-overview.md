# CoinTrail

## Overview

CoinTrail is a responsive web app that helps individuals and young professionals track their income and expenses, set budgets and savings goals, and understand their spending with the help of AI. Users add their money records (by form, by typing a sentence, or by scanning a receipt), and the AI suggests categories, finds unusual spending, answers questions about their own data, and writes a summary for any time period. It solves the problem of manual, boring expense tracking by making it faster and giving users clear advice from their own data.

## Goals

1. Build a working full-stack web app (React, Node/Express, PostgreSQL) that is live online, and the main pages load in under 3 seconds (after the server is awake).
2. Integrate 7 AI features in v1: auto-categorize, natural language entry, chat with my data, insights, receipt scanning (OCR), unusual spending detection, and duplicate expense detection. The AI category suggestion is correct at least 80% of the time, and AI answers (chat, insights, receipt scan) come back in under 10 seconds.
3. Help users stay inside their budget and reach their savings goals: show in-app alerts when spending reaches 80% and 100% of a budget, and show progress for each goal.
4. Make the app complete and safe for real users: password reset, account deletion, search and filters, and undo delete.
5. Show good engineering practice: automated tests that cover at least 70% of the backend code, API documentation (Swagger), a README with screenshots, Docker, CI/CD, error logging, and rate limiting.

## Core User Flow

1. A visitor opens the landing page and chooses to sign up or sign in.
2. User signs up or signs in (email/password or Google). Email/password users must verify their email first. The user sees a short onboarding tour on first login.
3. User adds an expense or income (by form, or by typing a sentence like "Coffee 350 yesterday").
4. AI suggests a category for the expense; the user confirms or changes it.
5. The dashboard updates (charts, budget progress, and savings goals). The user can choose a time period to review their data.
6. When spending reaches 80% or 100% of a budget, the user sees an in-app alert.
7. User asks questions about their own spending in "chat with my data".
8. User clicks "Generate insights" to get the AI summary for the chosen time period.

## Features

### Landing Page

- A public page that anyone can open without signing in
- Headline and a short description of what CoinTrail does
- "Sign up" and "Sign in" buttons
- Screenshots of the app (made with sample data, never real user data)
- A short privacy section that explains in simple words how the user's data and AI are used
- When a signed-in user opens the landing page, it still shows, with a "Go to dashboard" button
- Only true information is shown: no fake reviews, user counts, or testimonials

### Authentication and Accounts

- Sign up and sign in with email/password
- Email verification: new email/password users must verify their email before they can use the app (Google users are already verified)
- Sign in with Google
- Route protection: only signed-in users can open the app pages and use the API
- Data ownership: every record belongs to one user, and users can only see and change their own data
- Forgot password and password reset by email
- Delete account
- Onboarding tour for new users

### Settings

- Profile management: change name, change profile photo, and change email (the new email must be verified)
- Change password
- Currency selection: the user chooses one currency once, and it cannot be changed later (no conversion)
- Light and dark theme
- Notification preferences (in-app alerts only): the user chooses the budget alert levels (80% only, 100% only, or both)
- Manage categories (add, edit, and delete custom categories)
- AI privacy preference: the user can turn all AI features on or off, turn receipt scanning on or off, and turn chat and insights on or off
- CSV export

### Tracking

- Add, edit, and delete expenses and income
- Each record has a title, description, amount, date, and category
- Predefined categories and custom categories
  - Predefined expense categories: Food, Transport, Bills, Shopping, Health, Entertainment, Education, Rent, Subscriptions, Savings, Other
  - Predefined income categories: Salary, Freelance, Gift, Other
- Notes and tags on each record
- Search and filters (date, category, amount, tag)
- Undo delete (trash bin): deleted records stay in the trash for 30 days, then are deleted forever
- Recurring expenses: the user can set them to repeat weekly, monthly, or yearly; when one is due, the app asks the user to confirm, then creates the entry
- Subscription tracker: a list of all recurring expenses marked as a subscription, with the total monthly cost (weekly and yearly amounts are shown as a monthly cost)
- CSV import
- CSV export (also available in Settings)

### Budgets, Goals and Alerts

- Budget period: one shared budget period selector (weekly, monthly, or yearly) that applies to both budget types; it is separate from the time period selector used to review data
- When the user changes the budget period, the app converts all existing budget amounts to the new period automatically (for example, a monthly amount becomes a weekly amount)
- Per-category budgets, using the selected period
- Overall budget, using the selected period
- In-app alerts at 80% and 100% of a budget (the user chooses which levels in Settings)
- Savings goals with progress (for example, "Laptop fund")

### Dashboard and Reports

- Time period selector: one selector at the top of the app, where the user chooses which period of data to review
  - Choices: Today, Last 7 days, This week, This month, Last month, This year, All time, and a custom date range (from date to date)
  - The default is "This month"
  - The chosen period applies to the dashboard charts and totals, the records list, reports and the PDF, and AI insights and chat with my data (in chat, the user can also name another period in the question)
  - The chosen period stays when the user moves between pages or refreshes the page
  - If the chosen period has no records, the app shows a "No records in this period" message
  - The time period only changes what the user sees; budgets always follow the budget period
- Charts: spending by category, income vs expense, spending trend, and budget progress
- Compare: the app compares the chosen period with the period before it, of the same length
- Calendar view of spending
- Report as a PDF for the chosen period

### AI Features

- Auto-categorize: AI suggests a category, the user confirms
- Natural language entry: the user types a sentence and the AI creates the record for the user to confirm
- Chat with my data: the user asks questions about their own records, using fixed safe query tools (the AI does not write SQL); the chat uses the chosen time period by default, and the user can ask about another period in the question (for example, "How much did I spend on food in October?")
- Insights: the user clicks "Generate insights" to get an AI summary for the chosen time period
- Receipt scanning (OCR): the user uploads a receipt file (JPG, PNG, or PDF, up to 5 MB) and AI reads it; the file is saved and attached to the record, and it is deleted when the record is deleted forever
- Unusual spending detection: the app warns when a single expense is more than 3 times the user's average expense in that category
- Duplicate expense detection: the app warns when a new record has the same title, the same amount, and the exact same date as an existing record, and a similar description (for example, the same receipt added twice)
- AI providers: free APIs that switch automatically when a limit is hit; simple keyword rules are the final backup for categorizing
- When all AI providers fail or hit their limit (for features other than auto-categorize), the app shows the message "AI is busy, try again later", and the rest of the app keeps working
- Privacy: the user's name and email are never sent to the AI, and the app shows a privacy notice. Each AI feature sends only the data it needs:
  - Auto-categorize: the description
  - Natural language entry: the typed sentence
  - Chat with my data: the question and the records it needs, from the chosen time period or from the period the user names in the question (description, amount, date, category)
  - Insights (records from the chosen time period only) and unusual spending detection: amounts, dates, and categories
  - Duplicate expense detection: title, description, amount, and date
  - Receipt scanning (OCR): the receipt file

### Quality and Documentation

- Automated tests
- API documentation with Swagger
- README with screenshots
- Docker setup
- CI/CD pipeline with GitHub Actions
- Error logging
- Rate limiting

## Non-Functional Requirements

### Security

- Passwords are stored hashed (never as plain text)
- All traffic uses HTTPS only
- Login attempts are limited
- Each user's data is separated: every database query is checked against the signed-in user

### Browser Support

- Latest versions of Chrome, Edge, Firefox, and Safari, on desktop and mobile

### Accessibility

- The app can be used with a keyboard only
- Text and colors have readable contrast (in light and dark theme)
- Buttons, inputs, and charts have labels for screen readers

### Backups

- The database is backed up automatically on a regular schedule

## Technical Choices

- Frontend: React (responsive web app)
- Backend: Node.js with Express
- Database: PostgreSQL
- Hosting: Vercel (frontend) + Render (backend) + a free database host
- File storage: for receipt files and profile photos
- Free hosting limits: a free ping service keeps the backend server awake, so users do not wait for a sleeping server
- Team: solo developer

## Scope

### In Scope

- Everything listed under Features above
- Responsive web app for individuals and young professionals
- Single currency per user, chosen once in settings
- Email is used only for password reset, for verifying email at sign-up, and for verifying a new email address

### Out of Scope

- Mobile app (native)
- Multi-currency conversion
- Email alerts and email summaries
- Bank sync
- Multiple languages (English only)
- Admin dashboard (no admin role)
- Pricing page
- Fake reviews, user counts, or testimonials on the landing page
- Two-factor authentication (2FA) with an authenticator app; planned for after the first version

## Success Criteria

1. A new user can sign up, verify their email, sign in (email/password and Google), and add an expense.
2. When an expense is added, the AI suggests a category and the user can confirm it; if the AI limit is hit, the app still suggests a category using the backup rules.
3. A budget alert appears when spending reaches the alert levels the user chose (80%, 100%, or both).
4. A user can reset a forgotten password by email.
5. A user can only see their own data; another user's records are never shown.
6. A user can upload a receipt (JPG, PNG, or PDF), and the app creates a record from it that the user can confirm or edit.
7. When a user asks "chat with my data" a question, the answer uses only that user's own records.
8. When a recurring expense is due, the app asks the user to confirm it, and creates the entry only after the user confirms.
9. When the user changes the budget period, the existing budget amounts are converted to the new period.
10. When the user chooses a time period, the dashboard, the records list, and the reports show only data from that period.
11. A visitor can open the landing page without signing in, and reach sign up and sign in from it; a signed-in user sees a "Go to dashboard" button on it.
12. The app is live online, main pages load in under 3 seconds (the landing page included), and the automated tests pass with at least 70% backend coverage.
