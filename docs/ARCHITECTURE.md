# Architecture

## Monorepo
pnpm workspaces and Turborepo.

```
apps/web            Next.js 16 (App Router, React 19, Tailwind v4). Main site.
packages/ui         Design tokens (Tailwind @theme) + shared React components.
packages/db         Drizzle ORM schema, migrations, seed (Postgres).
packages/auth       Entitlements (`can()`), access resolution, PaymentProvider abstraction.
packages/calc       Pure TS electrical calculations + vitest.
packages/content    Learning catalog + MDX loaders for /content.
packages/sim-sdk    postMessage contract between the hub and simulators.
content/            Lessons and articles (MDX, git-based CMS).
```

Workspace packages ship TypeScript source. `apps/web` compiles them through `transpilePackages`, so there is no build step per package.

## Content
- The **catalog** (tracks, modules and lesson titles) is in `packages/content/src/catalog.ts`. It is versioned with the code, so slugs are type-checked and stable.
- **Lesson bodies** are in `content/lessons/<track>/<module>/<lesson>.mdx`. A lesson listed in the catalog without a file is shown as "coming soon".
- **Articles** are in `content/articles/<slug>.mdx`, with frontmatter `title`, `summary`, `date`, `author`, `category`, `public` and, for a picture on the card, `image` (a path under `public/`).
- MDX is rendered with `@mdx-js/mdx` (`components/Mdx.tsx`), plus `remark-math`, `rehype-katex` and `remark-gfm`. MDX components available in content: `<Callout type="tip|note|warning">`, `<MiniQuiz question choices answer explanation />` and `<VoltageDropDemo />`. Attributes must be literals: import, export and any other expression in a text are refused.
- The content is trusted (it comes from the repo), so JSX expressions are allowed (`blockJS: false`). Dangerous JS is still blocked. **Never render user-generated content through MDX.**
- Later, if non-developers need to author content, move the catalog and lessons to the DB or a headless CMS, keeping the same slugs.

### Public or not
Every track, course, article and simulator carries a flag. **Only an explicit `public: true` shows it to everyone**; without the flag (the state every new one starts in) only admins see it, marked "לא ציבורי". For anyone else it does not exist: it is left out of every list and of the RSS feed, and its address, its lessons, its course-app files and its progress API answer 404.

| What | Where the flag is |
| --- | --- |
| Track | `public` in `packages/content/src/catalog.ts` |
| Course under `/courses` | `public` in `apps/web/src/lib/courses/index.ts` |
| New unit or lesson inside a public track | `public: false` on the module or on the lesson in `catalog.ts` |
| Article | `public` in the frontmatter of `content/articles/<slug>.mdx` |
| Simulator | `public` on its row in `packages/db/src/seed.ts` (the seed runs on every deploy and writes it to the `simulator` table) |

- **Units and lessons** work the other way round: they are public with their track unless marked `public: false`. To visitors a held-back lesson looks like one that is not written yet ("בקרוב", and no content at its address), so its title in the catalog is visible; admins read it, marked. Remove the line to publish.
- **The check:** `lib/visibility.ts` (`visibleTo` for lists, `canView` for one item, `canViewLesson` for a lesson path). `getSimulator` and `listSimulators` (`lib/simulators.ts`) already include it, so the simulator pages, `/cookies`, the dashboard, the session token and the progress events cannot disagree. A new page that shows a track, a course or an article must go through it, in `generateMetadata` too: the title gives a hidden course away. `getCourseAccess(course)` already includes it.
- **The mark:** `<HiddenBadge item={…} />`, which renders nothing for public content.
- **Admins** are accounts with `role = 'admin'` in the user table: `node db/access.mjs admin <email>`, back with `member <email>` (see "Payments" for how to run it). The role is about seeing; what needs Pro still needs Pro.
- **Limits:** cover images in `public/` can be opened by anyone who guesses their name. The short introductions of the final-project units (`lib/finalProjectUnits.ts`) are part of the page's JavaScript, held back or not. `/my-project` stays open if that track is hidden, so learners keep their own work. What a hidden simulator stores (`lib/consent/registry.ts`) is part of the page's JavaScript too. The flag hides content on the site only: while the repository is public, everything in it can be read on GitHub. `SiteFooter` leaves out a track that the visitor may not see.

The flags in the code are the starting point. What the owner publishes or hides from the site is kept in the database and wins over them (next section).

### Editing from the site
An admin changes names, summaries, order, publicity and the texts of lessons and articles from inside the site, with no deploy. The tools always show to accounts with `role = 'admin'` (`seesHidden()`), and never to anyone else; "visitor view", in the header's "ניהול", hides them. The management centre is at `/admin` (404 for anyone else).

- **The repository stays the base.** Each change is a row in `content_edit`, keyed `<kind>:<id>#<field>` (`lib/edits/keys.ts`), with the repository's version at the time (`base`). `lib/edits/resolve.ts` puts it over the current version. If the repository has changed since, the owner's version stays and `/admin` asks them to choose; for publicity, whichever of the two hides wins. Texts (`#body`) are merged block by block, and only a block that both changed waits.
- **Read content through `lib/edits/catalog.ts`**, never from `@electricademy/content`, in pages and components. An ESLint rule checks it.
- **Without the database** the site uses the last edits it has read. A server that never read any treats everything as not public.
- **Drafts** are read only by the editor and `/admin`.
- **Tags and access.** `<Tags>` shows an item's tags (`#tags`); `PRICE_TAG` in the list stands for "Pro" or "חינם", which come from `tier`, so a tag never says the opposite of what a visitor finds. Taking the tag off does not change who may enter. The access itself is the field `#tier`, for simulators and for tracks that are not sold on their own or made of a course (`hasOwnTier`).
- **Pictures of the dark blocks:** `PageBanner` and `ReadingPage` take `imageOf`, and show the buttons that change or remove the picture. A page of the site has its picture in `SITE_IMAGES` (`lib/siteTexts.ts`). `""` means no picture, so check before rendering one.
- **The side column of a reading page** (`components/manage/ManageRows.tsx`): a section is a `##` heading and what follows it. `changeSection` in `lib/edits/mdx.ts` renames, moves or removes one and leaves the source of the rest as it is. A page is hidden, never deleted.
- **Short texts are typed over in place.** Show a title, summary or description with `<EditText>` (or `<SiteText>` for a text of the site itself), and wrap a card in `<CardLink>` instead of `Link`: a pencil after the text makes it editable, and a click elsewhere on the card opens it. What was typed waits in `components/manage/inlineStore.ts`, also from page to page, until `TextBar` saves it all together. A heading of a text and the name of a category (`isNamed`) are saved by what they said before and have no draft. The settings button (`ItemTools`) is for publicity, picture and order.
- **The visual editor** (Tiptap, `components/manage/BodyEditor.tsx`) sends a document and never MDX. `lib/edits/mdx.ts` builds the MDX on the server from a closed list of nodes. Text, formulas (`mathInline`, `mathBlock`; the panel is MathLive, and KaTeX decides what may be saved), tables, media, callouts and regulation quotes are edited. Any other component travels as a reference to the source already in the text, so it can be moved or deleted and not changed; a block nobody touched keeps its source to the letter. A table that Markdown cannot hold (joined cells, widths, total row, bands) is written with `<Table>` (`components/RichTable.tsx`, looks in `lib/edits/table.ts`). A `<RegQuote>` is made only on the server from the legislation library (`lib/edits/law.ts`); the owner chooses clauses, shortens and highlights, and a save with other words is refused. `lib/edits/open.ts` says which picture and table components can be opened into ordinary content: add a new one there. A test does the round trip on every lesson and article.
- **Every action** in `lib/edits/actions.ts` checks `canManage()` by itself, and refuses a save from an outdated copy. Each change has a row in `content_revision`, which `/admin/history` can undo; the categories have no history, so deleting one can be undone only right after.
- **Visitor view** (`manage-view` cookie) shows an admin the site as a signed-out, free or Pro visitor. It only takes away: use `canManage()` for who may change things and `seesHidden()` for what is shown.
- **Media library:** files are in `media_file`, in the database, so one backup holds everything. Pictures are made smaller in the browser; the server reads the type from the bytes (webp, png, jpeg, pdf, mp4). `/media/<id>` is open to anyone who has the address. A file that a page holds cannot be deleted.
- **Notes for Claude** are in `content_request`. `CONTENT_PULL_TOKEN=... pnpm content:pull` brings the published edits and the open notes into `.content-pull/`, which git ignores. Run it before changing content.

### Reading pages

Articles, lessons and interpretations share `components/reading/ReadingPage.tsx`. Below `lg` it is one plain column; from `lg` up it has a navy header (with the article's picture, if any), the text on a white sheet, and a sticky side column that repeats nothing the reader must see. The contents list is built from the text's `##` headings (`lib/headings.ts`, run when the MDX is compiled) and shows from three headings up. Typography is under `.reading-sheet` in `globals.css`. Lessons of the final-project course keep their own frame (`CourseShell`). The width of the header, page and footer is the `site-width` utility.

### Categories
Tracks and articles are divided into categories, each item in one. An admin edits the division at `/admin/categories` (404 for anyone else): names, order, which item is where, and which tracks are on the home page. It is saved in the `category_layout` table and needs no deploy.

- **Defaults** (nothing saved yet, or the database is down): `lib/categories.ts` for tracks, the `category` in the frontmatter for articles.
- **A new track** must be added to the defaults in `lib/categories.ts`; a test checks it. In a division that was already saved, a new track or article goes to its default category, or to "נושאים נוספים" if that category was deleted.
- A category whose items are all hidden from the visitor is not shown.

### Levels
Each track has one level of difficulty from an ordered list, the easiest first. `<TrackLevel>` shows it; for the managers it opens the list (`components/manage/ListMenu.tsx`), where a level is chosen, added, renamed, moved or deleted. `/tracks` filters by category, level and price and sorts, each from a menu: `ListMenu` with the same tools for the managers in the categories and the levels, `FilterSelect` for everything else.

- The list is stored like a division into categories, as the row of kind `levels` in `category_layout`. The defaults are in `lib/levels.ts`, and a new track must be added there too (a test checks it).
- `changeList` applies one change to the list as it is now. Tracks of a deleted level stay, with no level.
- `audience`, whom a track is for, is a separate free text. The home page shows only the level.

### Profiles and writers

One public profile per user, at `/u/<user id>`, edited at `/dashboard/profile`: the name they chose (`user.display_name`, the same one as in the community), a few words, a picture, their articles, the discussions they opened and their latest replies, with the full lists at `?show=threads|replies|articles&page=`. The lists hold only what everyone sees, for managers too. An account that has not chosen a name has no profile, and the Google name and picture are never shown on one. Pictures are cut to a small square in the browser and kept in `profile_picture`, served at `/avatars/<id>`. A manager can take the picture and the words off (`clearProfile`), with a reason and a notification.

**The personal area** (`/dashboard`) shows only what the member started: `lib/studyStore.ts` gathers it and the pure `lib/studies.ts` picks the next lesson. At the top is their own block (`ProfileHero`) with the XP; then the one thing to go on with, the other studies, and the labs, licensing exams and discussions they have. A new member gets tracks to begin with instead: public ones that have written lessons, in the order of the home page and then by level. Progress is counted out of the lessons that are written, not of those "coming soon". A course and the track made of it share one progress and are shown once. What gives XP, and how much, is in `lib/xp.ts`; whoever adds an action that gives XP also updates the explanation in `components/dashboard/XpInfo.tsx`.

An article's `writer` is a user id: set by itself when an article is created on the site, `writer:` in the frontmatter of one in the repository, and changed by a manager in the article's settings. Until the writer has chosen a name, the article is signed with its `author` text. Show it with `Byline`, never `author` directly.

## Data (Postgres + Drizzle)
Schema: `packages/db/src/schema.ts`. Migrations: `packages/db/migrations` (`pnpm db:generate` creates them, `pnpm db:migrate` applies them).

- **Auth.js tables:** `user` (with `role`, `level`, `xp`), `account`, `session`, `verificationToken`.
- **Editing from the site:** `content_edit`, `content_revision`, `content_request`, `media_file`.
- **Learning:** `lesson_progress` (keyed by lesson path), `course_progress` (one row per user and course app, see "Courses"), `question` (tagged by topic, level, source and difficulty), `quiz_attempt`.
- **Community:** `thread` (optionally linked to a lesson), `post`, `vote` (thanks), `report`, `thread_member` (following and last read), `community_log` (every decision of a manager, and the texts before edits), `notification`. See "Community".
- **Commerce:** `subscription`, `entitlement`, `product`, `waitlist`.
- **Simulators:** `simulator` (the registry), `sim_session` (progress events from sim-sdk).
- **Categories and levels:** `category_layout` (see "Categories" and "Levels").
- **License-exam content protection:** `exam_content_access`, `rate_limit_counter`, `content_abuse_event` (see "Content protection" below).

`getDb()` creates the connection lazily, so `next build` doesn't need a database. Pages that query the DB are marked `dynamic = "force-dynamic"`.

## Community

`/community`, `/community/<id>`, `/community/new`, `/community/rules`, `/notifications`, and for managers `/admin/community`. Code: `lib/community/` and `components/community/`. The bell in the header opens the latest notifications in a panel (`Bell.tsx`, `/api/community/notices`); `/notifications` has all of them.

- **Messages** are a small JSON document (`doc.ts`), written with Tiptap and shown as React elements, never as HTML. `cleanDoc` rebuilds it on the server on every save. `body` holds the same message as plain text, for search and excerpts; a message from before the editor has only that.
- **The discussion page:** the opening message is a sheet with a navy head (`Opening` in `Message.tsx`); the replies stand on the page itself, without a sheet. Beside them, `findBeside` gives what is like the discussion and what is new in its topic.
- **Quotes** cannot be changed by the person who quotes. The server checks the words against the quoted message, and a quote is shown only while the message still says them, so what was removed or hidden does not live on in quotes.
- **Names:** always through `publicName` (`store.ts`): the chosen `user.display_name`, otherwise the first word of the account's name (a manager's in full, and "משתמש" for an account called like the team). Writing never asks for a name: the forms show it, with a link to the profile, the only place where it is changed.
- **What managers do is open.** Edit, hide, new title, move and lock are shown to everyone with a reason from a fixed list; the manager's explanation, the original text and the earlier title are shown only to the author and the managers. The author is notified and can appeal once within 30 days. Only spam disappears without a mark. Everything is a row in `community_log`, written in the same transaction as the change.
- **Reading** goes through `store.ts`, which leaves out what the reader may not see. **Writing** goes through server actions in `actions.ts` (members) and `manage.ts` (managers). Inside an action use `db()` from `tx.ts`, not `getDb()`: a second connection from inside a transaction can block the pool.
- An answer with a safety warning, or with an open report of dangerous advice, is not promoted as "the answer that helped".

## Auth and authorization
- **Auth.js v5** (`apps/web/src/auth.ts`) with JWT sessions and the Drizzle adapter for users and accounts. Providers are enabled by environment variables:
  - Google: `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET`.
  - Email magic link: `EMAIL_SERVER` (SMTP URL) and `EMAIL_FROM`.
  - Dev login (passwordless): `AUTH_DEV_LOGIN=true`. It is **always disabled when NODE_ENV=production**.
  - Preview login (email + shared code): `PREVIEW_LOGIN_CODE`, 16 characters or more. For preview sites with their own database only: the email is not verified, and testers get the final-project course. Never set it in production.
- **Authorization:** `can(access, feature)` in `packages/auth`. `getAccess(db, userId)` derives `plan` from active `subscription` rows and `entitlements` from unexpired `entitlement` rows. Server actions re-check `can()`; never rely on UI gating alone.

## Payments
`PaymentProvider` interface (`packages/auth/src/payments.ts`). The MVP uses `stubPaymentProvider`, which redirects back with `?checkout=unavailable`. To go live:
1. Implement a provider (Stripe, or an Israeli processor such as Grow or Cardcom).
2. Add `/api/payments/webhook` to verify the signature and upsert `subscription` and `entitlement`.
3. Swap the provider in `startCheckout`.

**Pro without a payment** (the owner, testers, guests) is an ordinary `subscription` row with provider `manual`, written straight to the database by a small command line, `packages/db/src/access.ts`: `access list`, `access pro <email>`, `access revoke <email>` (and `access admin|member <email>` for the site's admins). In production it is bundled into the web image as `db/access.mjs`; run `node db/access.mjs pro <email>` inside the web container (a Coolify scheduled task executed once, or the container's terminal). Locally: `pnpm --filter @electricademy/db access pro <email>`. The account must exist, so the person signs in once first. Nothing about it lives in the code or in the environment, and paid rows are never touched.

## Simulators
- The existing simulators stay **standalone in their own repos** and are deployed separately (hv-edu: Vite + three.js; genset-edu: Next 14 + R3F; agl-edu and protect-edu: static HTML; ladder: Vite, private repo).
- The `simulator` table is the registry (URL, level, topics, tier, `embeddable`). `/simulators/[slug]` opens an embeddable simulator in an iframe inside the site layout; Pro simulators show the paywall. None of the labs sends `X-Frame-Options` or `frame-ancestors`, so all are embeddable.
- **Hub side (implemented):** `components/SimFrame.tsx` listens with `listenToSimulators([simulator origin])`. On `ready` it calls the `issueSimSession` server action and replies with `sendSession` (user, plan, signed token). `progress` and `completed` go to the `recordSimEvent` server action, which writes `sim_session` for signed-in users: only progress that beats the best recorded value is stored, and the first `completed` per module awards 20 XP. Every visit is logged as `opened`, so the dashboard ("המעבדות שלי") shows labs even before they report progress.
- **Tokens:** `@electricademy/auth/sim-token` (server-only) signs `{ sub, name, plan, sim, exp }` with HMAC-SHA256 under `AUTH_SECRET`, valid 15 minutes and bound to one simulator. Simulators verify with `POST /api/sim/verify`; CORS is open only to the registered simulator origins.
- **Simulator side (to do per lab repo):** see [SIMULATOR_INTEGRATION.md](SIMULATOR_INTEGRATION.md).
- **Simulators served by this site:** a registry `url` that starts with `/sim-app/` is a page in `content/simulators/<folder>/`, handed out by `app/sim-app/[app]/[...path]/route.ts`, which applies the public flag and the Pro check to the page. It shares the site's origin, loads nothing from elsewhere and needs no consent to load; its storage keys belong in `FIRST_PARTY_ITEMS`, gated in the simulator itself.
- **Airfield lighting (`agl-*`, not public yet):** fifteen simulators taken out of the agl-edu course, which stays as it is. `node scripts/sync-agl-simulators.mjs <path to agl-edu>` in `apps/web` builds them. Which lessons make which simulator, the introductions and the technical corrections made to the copy (`FIXES`) are in that script; never edit the generated files. The three fault games report `completed` per difficulty, the others only `ready`.
- **A simulator inside a lesson:** `<LessonSim slug="…">task</LessonSim>` (`components/LessonSim.tsx`) follows the public flag and the plan of the simulator, so publish a simulator together with the lessons that use it.
- **Airfield lessons** (tracks `airfield-lighting-maintenance` and `airport-electrical-design`, not public yet): drawings are React components in `components/airfield/`, and the 3D stills are `<AglPhoto name="…">` with their captions and numbered pins in `images.ts`. `airfieldLessons.test.ts` checks that every simulator, image and component a lesson names exists.
- New simulators live in the monorepo under `apps/` and reuse `ui`, `db` and `auth`.

## Courses (`/courses`)
- **Building maintenance** (`/courses/building-maintenance`, Pro): 20 chapters. The course is a static app with its own repo (`elad-haviv/mnt-course`). Its stand-alone site, mnt.haviv.pro, is closed: it serves a notice that points here (branch `closed` of that repo), and `main` stays the source of the course. The landing page, the cards on `/tracks`, on the home page and on the dashboard are native.
- **Who gets in:** learners who pass `can(access, COURSE_FEATURE)` (`lib/courses/index.ts`; today `lessons.advanced`, the Pro plan). One function, `getCourseAccess` (`lib/courses/access.ts`), is behind the landing page, the course's files and the progress API, so the three cannot disagree. Everyone else sees the landing page with the syllabus as text and the paywall.
- **The files are protected content.** The app lives in `content/courses/building-maintenance/` (not in `public/`) and is served by `app/course-app/[course]/[[...path]]/route.ts` at `/course-app/building-maintenance/…`. Without access, `index.html` redirects to the landing page and every other file is a plain 404, so lessons, quizzes and their answers are not readable. `lib/courses/files.ts` decides which paths are files of a course (short allowlist of extensions, no dot segments). Every response is `Cache-Control: private`, so Cloudflare never keeps a subscriber's file. `/course-app/` is disallowed in `robots.ts`. Limits: the source repo of the site must not be public while the course is in it, and a subscriber can still save what their browser loaded.
- **Updating it:** change and build the course in its repo, then run `node scripts/sync-maintenance-course.mjs <path to mnt-course>` in `apps/web`. It also regenerates `lib/courses/building-maintenance.json` (the outline, with the number of segments per chapter). Never edit the copy. The one exception is `js/host.js`, which belongs to this site: the bar that leads back here, the consent checks and the account sync. After editing it, run the script with `--stamp`.
- **High voltage** (`/courses/high-voltage`, Pro, **not public yet**): 18 chapters. Unlike the maintenance course, its source is here, in `content/courses/high-voltage/`: edit `content/`, then run `node tools/build.js` there. It validates every chapter, stamps the versions and rewrites `lib/courses/high-voltage.json`. The rules for authors are in its `docs/AUTHORING.md`. Photos are self-hosted, with author, licence and source shown under each one. Before it opens to the public: a licensed high-voltage engineer reads it (chapters 14 and 15 above all), and the entries for `hvolt.v1` in `lib/consent/registry.ts` get the name of the course.
- **Progress is kept in the account** (table `course_progress`, one row per user and course; `state` is the course app's own state object). The course app calls `GET`/`PUT /api/courses/<course>/progress` through `host.js`: the account copy is loaded before the first screen, and every change is sent after a short wait and when the tab is hidden.
  - **Merge, never overwrite** (`lib/courses/progress.ts`, pure and unit-tested): finished segments and practices add up, scores keep the best, a flashcard follows the copy that graded it more often, "where I stopped" follows the later device. The row is locked during a save (`progressStore.ts`), so a phone and a computer saving together are merged one after the other.
  - **Reset** is the only write that replaces. It raises `epoch`; a copy that still carries an older epoch (a tab left open elsewhere) is answered with `stale` and takes the server's copy instead of bringing the progress back.
  - **Shared computers:** the browser copy carries an opaque tag of the account (`ownerTag`, an HMAC of the user id). A copy with another account's tag is never merged.
  - **Everything from a browser is checked** by `sanitizeState`: unknown keys and malformed values are dropped, entry counts and the body size (256 KB) are capped, future timestamps are pulled back. The API accepts same-origin requests only.
  - `summarize` turns a state and the outline into what the landing page and the dashboard show (chapters complete, percent, where to go on). A chapter is complete with every segment read and its quiz at 80 or more, as in the course app.
- **Tracks made of a course** (`/tracks/building-maintenance`, `/tracks/high-voltage`, both **not public yet**): the same courses as tracks, next to their own pages under `/courses`. A track with `course: "<slug>"` in `catalog.ts` gets its modules from `packages/content/src/courseTracks.ts`: every chapter is a module, and its segments, practices and quiz are the lessons.
  - **Titles** come from the course files: `node scripts/course-track-outline.mjs` in `apps/web` writes `packages/content/src/courses/<slug>.json`. The two course builds run it; `trackPlaces.test.ts` fails when it was forgotten.
  - **A lesson is the course's own screen.** `components/courses/CoursePlayer.tsx` puts the site's bar and lesson list around the course app, in a same-origin frame of `index.html?embed=1` (the route adds a style that hides the course's own bars). So practices, the switching simulation, flashcards, quizzes, the final exam and the glossary are all there, and nothing is copied. The frame stays mounted between lessons; the player catches the course's links and keeps the page's address in step. `lib/courses/trackPlaces.ts` maps addresses both ways, and a test checks that every route of the course has a page.
  - **Progress is the course's** (`course_progress`), not `lesson_progress`: what is done in the course shows in the track, and the other way round.
  - **Access** is the course's too (`getCourseAccess`), so a track cannot open a locked course. Do not publish a track before its course: a test refuses it.
- **Consent:** the copy in the browser (`mnt.v1`, a buffer for a weak connection), the settings (`mnt.v1.settings`) and Unsplash photos need the functional category. Saving to the account does not: it is part of the service the subscriber asked for. `host.js` repeats `POLICY_VERSION`; `src/lib/courses/course.test.ts` fails when they differ.
- **Testing by hand:** payments are a stub, so a Pro user exists only when the plan is given by hand (see "Payments"). Locally: sign in once through the dev login, then `pnpm --filter @electricademy/db access pro <the email>`. The same email in `A11Y_PRO_EMAIL` lets `test:a11y` audit the course app.
- **Migrations:** `0004_calm_scorpion` (table `project_file`) is the migration of the final-project course branch, taken over unchanged so both branches apply migrations in one order; `0005` adds `course_progress`. The table `project_file` stays empty until that branch is merged. Drizzle applies only migrations whose journal time (`when`) is later than the last one a database has applied: a migration added on that branch after `0005` was created here will be newer, so merge the branches before pointing a database that already ran it at this code, or `0005` is skipped there and `course_progress` has to be created by hand.

## Licensing-exam simulator (`/license-exam`)
- **Data:** the ministry's question bank PDF is converted by `packages/content/scripts/license-exam/extract.py` (see its README) into `content/license-exam/bank.json` and figure crops in `content/license-exam/figures/` (served only through a signed-URL route; see "Content protection"). Each question keeps its bank number, serial and licence scope (`all`, `practical-engineer`, `engineer`, from the tables at the end of the PDF).
- **Answers:** the official bank has none. `content/license-exam/answers.json` is our key, keyed by question number and checked against the serial; unkeyed questions are shown for self-review and left out of the score.
- **Topics:** assigned by keyword rules in `packages/content/src/licenseExamMeta.ts` (browser-safe, exported as `@electricademy/content/license-exam`); `licenseExam.ts` loads the bank on the server.
- **Modes:** `/license-exam/exam` (50 random questions per licence, optional timer, graded by the `gradeExam` server action against the signed ticket the draw returned; it also writes `quiz_attempt`), `/practice` (by topic or bookmarks; each answer is fetched with `revealAnswer` when the learner picks), `/browse` (search and filters, server-rendered, "show answer" on demand) and `/q/[n]`. All of them need sign-in. Bookmarks (strictly necessary) and exam history (functional, needs consent) are kept in `localStorage`; see "Cookies and consent".
- **Access:** free while in beta. `can(access, "license_exam")` is ready if it becomes a paid product.

### Content protection
The bank (questions, our answers and explanations, figures) should not be easy to copy wholesale. This is a realistic level of protection against bulk extraction, not DRM: anyone who can read a question can copy it by hand.

- **What is public on purpose:** the `/license-exam` landing page and the three demo questions with their answers on the home page (`showcaseSamples` in `lib/licenseExam.ts`). Their figures, if they ever have any, are served without a signature (`isDemoFigure`).
- **Sign-in:** the exam, practice, browse and `/q/[n]` pages call `requireExamUser`; the server actions `drawExam`, `drawPractice`, `revealAnswer` and `gradeExam` refuse guests.
- **No answers in the page:** questions reach the browser without their key (`toClient` only says whether one exists). Practice fetches one answer when the learner picks an option; browse and `/q/[n]` fetch it when the learner presses "הצגת התשובה". The discussion tally no longer marks the official answer. The exam keeps the key on the server until submission: `drawExam` returns a ticket (`@electricademy/auth/content-guard`, HMAC under `AUTH_SECRET`, bound to the user and the 50 drawn numbers, valid 36 hours), and `gradeExam` grades only the numbers in that ticket, so it cannot be asked for the keys of arbitrary questions.
- **Caps per request:** practice draws at most 50 questions (`PRACTICE_MAX`), or 100 saved questions (`BOOKMARK_PRACTICE_MAX`, a random subset if more are saved); browse shows 20 per page. All action inputs are validated with `safeParse`, and failures return a Hebrew message, never parser output.
- **Limits** (`lib/contentGuard.ts`, pure parts in `packages/auth/src/contentGuard.ts`): every page view, draw and reveal of bank content goes through `guardExamContent`.

  | Limit | Default | Environment variable |
  | --- | --- | --- |
  | Requests per user per minute | 40 | `CONTENT_LIMIT_USER_PER_MINUTE` |
  | Requests per IP per minute | 150 | `CONTENT_LIMIT_IP_PER_MINUTE` |
  | Distinct questions per user per day | 400 | `CONTENT_LIMIT_USER_VIEWS_PER_DAY` |
  | Distinct answers per user per day | 300 | `CONTENT_LIMIT_USER_ANSWERS_PER_DAY` |
  | Distinct questions per IP per day | 1000 | `CONTENT_LIMIT_IP_VIEWS_PER_DAY` |
  | Distinct answers per IP per day | 800 | `CONTENT_LIMIT_IP_ANSWERS_PER_DAY` |

  Days run midnight to midnight, Israel time. Seeing the same question again the same day is free, so honest learners never get near the budgets (six full exams are 300 questions). Starting an exam takes 50 views and reserves 50 answers, so a learner who started an exam can always submit it. To change a limit, set its variable in Coolify and restart; the defaults are `DEFAULT_CONTENT_LIMITS`. When a limit is hit, the learner sees a calm Hebrew notice (`components/license-exam/LimitNotice.tsx`) that says when it resets; nothing is recorded for the refused request. If the database is unreachable the guard lets requests through and logs an error.
- **Client IP:** `CF-Connecting-IP` when present (production runs behind Cloudflare), otherwise the X-Forwarded-For entry appended by our own proxy (the rightmost; `TRUSTED_PROXY_HOPS` if there are more proxies), never the client-supplied leftmost one. `CLIENT_IP_HEADER` pins a single header instead (for example `x-real-ip` without Cloudflare). IPv6 addresses count per /64.
- **Tables:** `exam_content_access` (one row per subject, day, kind and question; subject `u:<user id>` or `ip:<address>`; pruned after a week), `rate_limit_counter` (one-minute windows; pruned after a day) and `content_abuse_event` (refused requests and forged or expired exam tickets, at most one row per user and reason every 10 minutes, also printed to the server log as `[content-guard] …`). To review abuse: `select reason, user_id, ip, count(*), max(created_at) from content_abuse_event group by 1,2,3 order by 5 desc;`.
- **Figures:** not in `public/`. `GET /api/license-exam/figure/<file>?e=<expiry>&s=<signature>` serves them from `content/license-exam/figures/`; pages hand out URLs signed with `AUTH_SECRET` that expire at a day boundary 1-2 days ahead (stable within a day, so the browser cache works). Anything unsigned, expired or malformed is a 404. Responses are `private`, `noindex` and `Cross-Origin-Resource-Policy: same-origin`.
- **Search engines:** `app/robots.ts` disallows `/api/` and `/license-exam/(exam|practice|browse|q/)`, and those pages send `noindex, nofollow`. The `/q/[n]` metadata no longer contains the question text (it is rendered even for guests on their way to the login page).
- **Residual risks:** a patient scraper with many accounts and many IPs (or a botnet) can still collect the bank over days; the limits make that slow and visible in `content_abuse_event`, not impossible. Signed figure URLs can be shared until they expire. `CF-Connecting-IP` is only trustworthy if the origin accepts traffic from Cloudflare alone (Cloudflare Tunnel, or a firewall allowing only Cloudflare's IP ranges); otherwise a client that reaches the origin directly can fake it and dodge the per-IP limits (the per-user limits still apply). The bank files are in the git repository (currently public) and inside the Docker image: keep the repository and any image registry private. Sign-up is free and automatic, so the per-IP limits are the main check on mass account creation; adding a CAPTCHA or email verification to sign-up would raise the cost further.

### AI tutor ("התייעצות עם AI")
- **Where:** a ✨ next to the answer (`AskAiSparkle` in `KeyNote`, with a hover/focus tooltip "אפשר להתייעץ עם AI על התשובה") in practice (after picking an answer) and in browse / `/q/[n]` (after "הצגת התשובה"). It opens `components/license-exam/AskAi.tsx`, a small chat; both are hidden unless the server is configured.
- **Tiers (lib/aiTiers.ts):** paying learners (plan `pro`, or the `license_exam` entitlement) get the "pro" tier, everyone else "free". Each tier has its own model and its own daily token allowance (prompt + reply + reasoning, as OpenRouter reports in the stream's last chunk; an estimate of about 3 characters per token when the stream ends without it, e.g. when the learner presses stop). A message is refused when less than 1,500 tokens are left for the day; a reply is capped at 4,000 tokens or what is left, whichever is smaller. Usage and cost (micro-dollars) are counted per learner and for the whole site in `rate_limit_counter` (keys `ai-tok:*` and `ai-usd-micro:*`, one window per day). The route returns `X-AI-Tier`, `X-AI-Used` and `X-AI-Limit` so the chat can show the model ("basic"/"advanced") and how much of the day is used, with an upgrade link for free learners.
- **Configuration (Coolify environment variables):** `OPENROUTER_API_KEY`; `AI_MODEL_FREE` and `AI_MODEL_PRO` (OpenRouter model ids; `OPENROUTER_MODEL` is the fallback for both, and a tier with no model has no AI, so the ✨ is not shown); `AI_TOKENS_PER_DAY_FREE` (default 20000) and `AI_TOKENS_PER_DAY_PRO` (default 150000); optional `AI_TOKENS_PER_DAY_TOTAL`, a cap for the whole site. `OPENROUTER_REASONING_EFFORT` (default `low`) sets the effort for reasoning models; their thinking is not streamed. `OPENROUTER_BASE_URL` exists only for tests against a mock.
- **Server:** `POST /api/license-exam/ask` (`app/api/license-exam/ask/route.ts`) checks sign-in, validates the chat (`sanitizeConversation`: at most 8 messages, 1200 characters per learner message, must end with the learner), then charges the content guard as an answer reveal for that question (a chat about the answer reveals it) and one message of the daily AI allowance (`ai:u:<user>` in `rate_limit_counter`; refusals go to `content_abuse_event` as `ai-messages-per-day`). It streams plain text from OpenRouter's chat-completions API (`lib/askAi.ts`, `streamAnswer`).
- **What the model sees:** a fixed Hebrew system prompt (answer in plain Hebrew, cite regulations, say when our key looks wrong, never invent sections), then this question's text and options, our key with its explanation, calculation and references, and the text of up to three cited regulation sections from `content/legislation` (`lib/askAiContext.ts`, unit-tested). Nothing else from the bank is sent, so the chat cannot be used to pull other questions out. Conversations are not stored.
- **Privacy:** the panel says that what the learner types goes to an outside service; `/privacy` lists OpenRouter and the model provider as recipients.

## Cookies and consent
The site follows the GDPR, the ePrivacy Directive art. 5(3) and EDPB guidance (Guidelines 05/2020 on consent, 03/2022 on deceptive design, 2/2023 on the technical scope of art. 5(3)): nothing that is not strictly necessary is stored on, or read from, the visitor's device before they opt in.

- **Registry:** `apps/web/src/lib/consent/registry.ts` is the single list of every cookie, storage key and third party. `/cookies` renders it, so the policy page cannot drift from the code. `FIRST_PARTY_ITEMS` covers this site; `SIMULATOR_EMBEDS` covers each simulator iframe (what it was observed to store or load, and which categories it `requires`).
- **Categories:** `necessary` (always on), `functional`, `analytics`. There is no marketing category because nothing on the site advertises or tracks; `/cookies` says so.
- **State:** `lib/consent/state.ts` is pure and unit-tested (`state.test.ts`). The record (`{ policyVersion, decidedAt, expiresAt, method, choices }`) is kept in localStorage under `electricademy.consent` (itself strictly necessary). It lapses after `CONSENT_MAX_AGE_DAYS` (182) or when `POLICY_VERSION` changes, and then the banner asks again. Malformed, future-dated or over-long records count as "no decision".
- **Client store:** `lib/consent/store.ts` (`useConsent`, `acceptAll`, `rejectAll`, `saveConsent`, `grantConsent`, `openConsentSettings`). It syncs across tabs and, when a category is withdrawn, deletes the first-party storage the registry lists for it. Data left from before the banner existed is not read until the visitor decides.
- **UI:** `components/consent/ConsentManager.tsx` is the first child of `<body>`. The banner is a labelled, non-modal region (no cookie wall) with "אישור הכל" and "דחיית הכל" styled identically, plus "הגדרות". The settings dialog is a native `<dialog>` (focus trap, Esc) with one `role="switch"` per optional category, all off by default. `LegalLinks` puts "מדיניות פרטיות · מדיניות עוגיות · הגדרות עוגיות" in the desktop footer and in a strip at the end of every page on phones, where `SiteFooter` is hidden.
- **Licence-exam storage:** bookmarks (`electricademy.license-exam.v1`) are **strictly necessary**: they are written only when the learner presses "שמירה לחזרה", a service they explicitly asked for (WP29 Opinion 04/2012, user-input and UI-customisation exemptions). Exam history and the last licence level (`electricademy.license-exam.prefs.v1`) are recorded on our own initiative, so they are **functional**: without consent they stay in memory for the page view. `components/license-exam/storage.ts` moves them out of the old combined key once consent allows.
- **Simulators:** every lab loads Cloudflare Web Analytics (Cloudflare injects it at the edge), and two keep progress in localStorage, so `SimFrame` shows a click-to-load placeholder until the categories in `requires` are granted. Turning off Web Analytics for those Cloudflare zones and then removing the beacon from `SIMULATOR_EMBEDS` lets the labs that store nothing load straight away.
- **Legal pages:** `/cookies` and `/privacy`. Facts about the owner (controller, contact, hosting) are placeholders in `apps/web/src/lib/siteOwner.ts`, the single file for all legal pages (`lib/legal.ts` only maps them).

### Adding a cookie, storage key or third party
1. Decide the category. It is **necessary** only if the site, or a feature the user explicitly asked for, cannot work without it (login, security, load balancing, the consent record, a "save" button's data). Remembering things on our own initiative is **functional**. Measuring use is **analytics**, even when it sets no cookie: a script that reads device information is covered by art. 5(3). Anything for ads or cross-site tracking is **marketing**: add it to `CONSENT_CATEGORIES`, `OPTIONAL_CATEGORIES` and `CATEGORY_INFO` first.
2. Add an entry to `FIRST_PARTY_ITEMS` (or to the simulator's `items`) with its Hebrew purpose and duration.
3. Gate the code: read `useConsent().choices.<category>` in components, or `currentChoices()` in client stores, and keep an in-memory fallback so the feature still works when consent is refused. For an iframe or third-party script, render it only when the category is granted, as `SimFrame` does.
4. If this changes what users agreed to (a new category, purpose or third party), bump `POLICY_VERSION` so everyone is asked again.
5. Check it in the browser: with no decision and after "דחיית הכל", nothing new may appear under Application → Storage, and no request may go to the third party.

## Deployment (Coolify)
- **web:** `docker/web.Dockerfile` (Next.js standalone on port 3000). Set `DATABASE_URL`, `AUTH_SECRET`, `AUTH_URL` and the provider variables.
- **db:** a Postgres 16 resource in Coolify.
- **migrations:** the web container runs the bundled `db/migrate.mjs` and the idempotent `db/seed.mjs` on every start, before `server.js`.
- **Production:** https://electricademy.haviv.pro (Coolify project "electricademy").
- **Local:** run `docker compose up -d db`. `docker compose --profile full up` also runs the web image.

## Accessibility
- **Standard:** Israeli law (Equal Rights for Persons with Disabilities, Service Accessibility Regulations 2013, regulation 35) requires Israeli Standard **ת"י 5568**, which is WCAG 2.0 AA. We test against **WCAG 2.1 AA**. No accessibility overlay widget: compliance is built into the markup.
- **Statement:** `/accessibility` (Hebrew), linked from every page by `LegalLinks` (with privacy, cookies and cookie settings) in the desktop footer and in SiteFooter's slim row above the tab bar on phones. Owner details (coordinator, phone, email, postal address) and the review date live in `apps/web/src/lib/siteOwner.ts`; values in `[להשלמה: …]` are placeholders and show highlighted on the page until filled in. Update `ACCESSIBILITY_REVIEWED_AT` after each review.
- **Skip link and landmarks:** the first focusable element is "דילוג לתוכן הראשי", which targets `<main id="main" tabIndex={-1}>`. Every page has one `<h1>` (`SectionHeading level={1}` when it is the page title) and a unique `<title>`; `<html lang="he" dir="rtl">`.
- **Focus:** one global `:focus-visible` outline in `globals.css` (brand-600 in light, brand-300 in dark). Containers that are dark in both themes (footer, `PageBanner`, the home hero, the lab showcase) carry the class `on-dark`, which switches the outline to spark-400. Don't remove outlines; if a component draws its own ring (inputs), keep it at least 2px and brand-coloured.
- **Contrast tokens** (`packages/ui/src/theme.css`): `brand-600` is `#1f6ce0` so white text on it passes 4.5:1; `control` / `control-dark` are form-control borders at 3:1 or more (WCAG 1.4.11): use `ring-control dark:ring-control-dark`. Body text that is `text-slate-500` needs `dark:text-slate-400`; never `text-slate-400` on a light surface. Amber CTAs use `buttonClass("spark")` (dark text); amber text on white is `amber-700`, not 600.
- **Dialogs:** `components/Modal.tsx` wraps the native `<dialog>` with `showModal()`: the page behind is inert (focus stays inside), Escape and a backdrop click close it, focus returns to the opener (or to `returnFocus` if the opener is gone), and `data-autofocus` picks the initial focus. Never open a modal that is `display:none` at the current breakpoint (the exam's `openOverview` uses the side panel on desktop instead).
- **Live regions:** short, one per purpose. The exam announces time only at 30, 5 and 1 minutes left (assertive) and the question number on navigation (polite); the visual timer is `role="timer"` (not live). Toggle groups are buttons with `aria-pressed` in a `role="group"`, not ARIA tabs.
- **Icon buttons:** give each an `aria-label`, and a `title` when the tooltip should be shorter. `components/Tooltips.tsx`, mounted once in the layout, shows them as the site's own tooltip on hover and keyboard focus; do not build another.
- **Math and figures:** KaTeX renders HTML + MathML (its default output), so screen readers read the MathML; keep it that way in `lib/richText.ts` and `rehype-katex`. Exam questions shown as a picture of text carry the text in an `sr-only` element and the image gets `alt=""`. Decorative icons and emoji get `aria-hidden`.
- **Motion:** `prefers-reduced-motion: reduce` stops animations and transitions globally (`globals.css`).
- **Check:** `pnpm --filter @electricademy/web test:a11y` (`apps/web/scripts/a11y.mjs`) runs axe-core with the WCAG 2.0/2.1 A and AA tags, plus heading and landmark best-practice rules, on every route type and on the licence exam's states (setup, running, overview sheet, submit dialog, results, practice, browse, question page), on iPhone 13 and 1440×900, light and dark. It needs a running site with a seeded DB and `AUTH_DEV_LOGIN=true` for the signed-in routes; set `A11Y_BASE_URL` (default `http://localhost:3000`). Options: `--only=license-exam,home`, `--variants=mobile-dark`, `--verbose`, `--json=out.json`. It exits 1 on any violation. axe catches about a third of WCAG issues: also test keyboard-only use, 200% zoom and 320px width by hand when changing UI.
- **Known gaps:** generic alt text for circuit drawings in exam questions, third-party simulators in iframes (mouse/touch only), external PDFs and user-generated content. They are listed on the statement page.

## Testing
- `pnpm test` runs vitest for `calc` (checked against hand-calculated values), `auth` (feature rules, sim tokens, content-guard limits, client IP and signatures), `sim-sdk` (origin filtering), `content` (catalog integrity and path-traversal guards) and `web` (consent state: defaults, expiry, policy version, parsing, click-to-load grants, registry consistency).
- `pnpm --filter @electricademy/web test:a11y` runs the axe accessibility check against a running site (see Accessibility).
- `pnpm lint`, `pnpm typecheck` and `pnpm build` run in CI (`.github/workflows/ci.yml`).
