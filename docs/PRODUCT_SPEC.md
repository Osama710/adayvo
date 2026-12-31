# PROJECT ADAYVO
## Make Every Day Count.

**Product vision:** A personal lifestyle, fitness, nutrition, productivity, and family-wellbeing platform that helps people build a better life through consistent everyday actions.

**Brand philosophy:** Small steps. Consistent progress. Everyday evolution.

Build ADAYVO as a real, production-ready, multi-user application. It must be suitable for public release, future Google Play Store distribution, and long-term use across devices. This is not a demo, a static dashboard, or a portfolio mockup.

Do not sacrifice functionality, security, maintainability, or user experience for speed.

---

# 1. PRODUCT VISION

ADAYVO brings the important parts of everyday life together in one place:

- Fitness, gym, and strength training.
- Exercise instructions and animated demonstrations.
- Nutrition, calories, protein, and food tracking.
- Daily and weekly routines.
- Goals, habits, and consistency.
- Steps, walking, and general activity.
- Sleep, energy, and recovery.
- Work schedules, breaks, and sedentary-time management.
- Family time, parenting, and personal life.
- Progress tracking and meaningful insights.

The app should help people understand how their daily choices affect their long-term health and quality of life.

It must support different lifestyles and goals, not just gym enthusiasts.

The app should be encouraging, practical, intelligent, and non-judgmental. Never make users feel guilty for missing a workout or having an imperfect day.

# 2. BRAND IDENTITY AND DESIGN SYSTEM

## Brand

- Name: **ADAYVO**
- Tagline: **Make Every Day Count.**
- Core idea: Everyday evolution through small, consistent improvements.
- Personality: Confident, warm, grounded, modern, human, motivating, and trustworthy.

## Color palette

Use a warm, natural visual identity.

| Role | Color |
|---|---|
| Primary | Forest green `#244D3B` |
| Background | Warm ivory `#F4F0E7` |
| Main text | Deep charcoal `#252923` |
| Secondary | Olive `#858B67` |
| Neutral | Stone `#D8D3C7` |
| Accent | Muted terracotta `#C87954` |
| Highlight | Warm amber `#D6A45D` |

Use colors consistently. Do not introduce random bright colors.

Create light, dark, and system themes. Dark mode should be carefully designed, not simply an inverted light theme.

## Logo

Create a distinctive ADAYVO identity.

The logo concept should communicate:
- An abstract letter A.
- A path or upward movement.
- Growth and everyday progress.
- A subtle sunrise or evolving element.

Use a simple, recognizable symbol that works at small sizes.

Deliver:
- Primary logo with wordmark.
- Standalone app icon.
- Favicon.
- Monochrome version.
- Light and dark background versions.
- SVG source and PNG exports in appropriate sizes.

Do not use generic dumbbell, flexing-arm, or running-person symbols.

Do not copy existing brand logos. Before finalizing the identity, search for similar marks and check for potential conflicts. Record what was checked and what remains unverified. Do not claim legal uniqueness without a proper trademark search.

## UI and visual quality

The design must feel like a professionally designed consumer product, not a generic AI-generated dashboard.

Use:
- Thoughtful spacing and visual hierarchy.
- Strong typography and readable information density.
- Editorial-style layouts where appropriate.
- Carefully designed charts and progress visualizations.
- Meaningful empty states.
- Smooth page transitions.
- Subtle hover and press feedback.
- Beautiful micro-interactions.
- Carefully animated progress indicators.
- Skeleton loading states.
- Responsive layouts.
- Accessible contrast and typography.

Typography options: Manrope, DM Sans, Plus Jakarta Sans, or Inter. Choose a coherent system rather than mixing too many fonts.

Use Motion for purposeful animations. Respect reduced-motion preferences.

Avoid:
- Neon colors.
- Excessive gradients.
- Generic glassmorphism everywhere.
- Unnecessary cards around every element.
- Overloaded dashboards.
- Excessive emojis.
- Generic AI-style marketing copy.
- Fake charts, fake buttons, or decorative controls that do nothing.

The interface should feel premium, calm, motivating, and alive.

# 3. TECHNOLOGY AND INFRASTRUCTURE

## Frontend

Use:
- React.
- TypeScript.
- Vite.
- Tailwind CSS.
- Motion for animations.
- Lucide icons.
- A reusable, accessible component system.

Use clean feature-based architecture. Keep UI components separate from business logic, API communication, and data models.

## Hosting and backend

Use Cloudflare as the primary infrastructure.

- Cloudflare Pages for frontend hosting.
- Cloudflare Workers for backend/API processing.
- Cloudflare D1 for the initial relational database.
- Cloudflare R2 for private media and user uploads.
- Cloudflare Cron Triggers for scheduled jobs.
- Cloudflare WAF and available rate-limiting protections.
- Wrangler for development and deployment.

Do not use Vercel.

Do not use Supabase.

Keep the persistence layer abstracted behind repositories/services so the application can migrate to Neon PostgreSQL or another PostgreSQL provider in the future without rewriting the entire application.

Use database migrations and version-controlled schema changes.

Do not put private user uploads in publicly accessible buckets. Use authorized access and short-lived signed URLs where appropriate.

# 4. MULTI-USER AUTHENTICATION AND ACCOUNT SYSTEM

ADAYVO is a public multi-user product, not a single-user personal tool.

Implement:

- Sign up with email and password.
- Sign in with email and password.
- Google sign-in using OAuth 2.0 / OpenID Connect.
- Email verification.
- Forgot-password flow.
- Password reset.
- Secure logout.
- Session expiration and revocation.
- Account deletion.
- Account data export.
- Profile editing.
- Secure account linking.
- Optional profile photo.
- Time zone and locale preferences.

Users must be able to sign in from different devices and recover their complete account history after reinstalling the app.

All user data must persist in the backend, not just local storage.

Support cloud synchronization, offline changes where practical, and conflict resolution.

Never silently overwrite newer user data with stale offline data.

All account-related operations must be protected and audited appropriately.

# 5. UUID-ONLY PUBLIC IDENTIFIERS

This is a mandatory architectural requirement.

**Never expose sequential or guessable database identifiers to the frontend.**

Examples of identifiers that must not be exposed:
- `1`
- `2`
- `3`
- Incrementing user IDs.
- Sequential workout, meal, goal, or log IDs.

Use randomly generated UUIDv4 values as public identifiers for:
- Users.
- Workouts.
- Exercises where applicable.
- Workout sessions.
- Exercise logs.
- Meals.
- Food logs.
- Goals.
- Habits.
- Routine entries.
- Measurements.
- Progress records.
- Uploaded assets.
- Other user-owned resources.

Requirements:

1. Generate public UUIDs securely, preferably server-side.
2. Use UUIDs in API payloads and resource references.
3. Use UUIDs in frontend state and URLs when resource identifiers are needed.
4. Keep internal database identifiers server-side.
5. Never return internal numeric IDs in API responses.
6. Never rely on UUID secrecy for authorization.
7. Always verify resource ownership and permissions on the backend.
8. Prevent users from accessing another user's records even if they obtain a valid UUID.
9. Validate UUID format and reject malformed identifiers.
10. Use appropriate database constraints and indexes.

Use UUIDv4 for opaque public identifiers. Do not expose sequential IDs or timestamps through public identifiers.

A UUID is not a password, session token, or authorization mechanism.

# 6. API GATEWAY AND ENCRYPTED PAYLOAD ARCHITECTURE

Implement my preferred architecture: a single public API gateway endpoint.

## Public endpoint

The frontend should communicate through one public endpoint:

`/api/hello`

The browser should not directly call internal backend services or expose their actual URLs and route structures.

The `/api/hello` endpoint acts as a secure gateway.

## Request flow

The architecture should work like this:

1. The frontend prepares an operation and its payload.
2. The frontend sends the request to `/api/hello`.
3. The request includes the required authenticated session and a structured request envelope.
4. The Cloudflare Worker validates the session and request.
5. If application-layer payload encryption is enabled, the Worker decrypts and validates the payload.
6. The Worker identifies the requested operation from a strict allowlist.
7. It invokes the relevant internal service or backend module.
8. Internal service-to-service communication happens server-side.
9. The result returns to the gateway.
10. The gateway prepares the response envelope and returns it through `/api/hello`.
11. The frontend validates and processes the response.

The browser must not know the internal service URLs or internal backend route structure.

## Example operations

The gateway can handle operations such as:

- Authentication.
- Profile retrieval and updates.
- Workout creation and logging.
- Meal logging.
- Nutrition calculations.
- Routine management.
- Goal tracking.
- Activity synchronization.
- Progress history.
- Account settings.

Use an explicit allowlist of supported operations. Never allow arbitrary internal URL forwarding or arbitrary backend function execution.

## Request and response envelope

Design a versioned request/response envelope containing appropriate fields such as:

- Protocol version.
- Request identifier.
- Operation identifier.
- Timestamp.
- Nonce.
- Payload.
- Authentication/session context.

Use strict schema validation and reject invalid or unexpected fields.

Support idempotency keys for operations that should not execute twice.

Implement replay protection using appropriate nonce and timestamp validation.

## Application-layer payload encryption

I want the Network tab to show only the public gateway request and an encrypted or opaque payload where practical.

Implement an optional application-layer encryption layer using Web Crypto and a properly designed ephemeral key exchange.

Requirements:
- Use modern, authenticated encryption such as AES-256-GCM.
- Use a secure key-establishment design, such as ephemeral ECDH, where appropriate.
- Never hardcode encryption keys or private keys in frontend code.
- Keep server private keys and secrets in protected server-side secret storage.
- Use unique nonces/IVs as required by the encryption scheme.
- Authenticate encrypted data and reject tampering.
- Rotate keys and support protocol versioning.
- Use HTTPS/TLS at all times, regardless of application-layer encryption.

Important security truth: the browser must eventually process the plaintext it displays. A user who controls the browser can inspect runtime data, instrument JavaScript, or observe plaintext before encryption and after decryption. Application-layer encryption can protect payloads in transit and make casual Network-tab inspection harder, but it cannot make client-visible data permanently invisible to the device receiving it.

Do not claim that browser data is impossible to inspect.

## Internal backend

Internal services should be private and callable only through the gateway or trusted server-side processes.

Use clean internal service modules, for example:
- Authentication service.
- User service.
- Fitness service.
- Nutrition service.
- Routine service.
- Activity service.
- Analytics service.
- Notification service.

These are internal implementation details, not public browser endpoints.

The gateway must enforce:
- Authentication.
- Authorization.
- Input validation.
- Request-size limits.
- Rate limits.
- Ownership checks.
- Operation allowlisting.
- Logging and monitoring.

Do not build a fake endpoint that merely disguises insecure architecture. Build a real gateway with genuine server-side processing.

# 7. SECURITY REQUIREMENTS

Security is a top priority. Design the system using OWASP ASVS Level 2 as a target baseline, with an appropriate threat model and security review.

## Password and authentication security

- Hash passwords using Argon2id with appropriately configured parameters.
- Never store plaintext passwords.
- Never encrypt passwords reversibly.
- Use secure session management.
- Use HttpOnly, Secure, and appropriate SameSite cookies.
- Implement CSRF protection where applicable.
- Rotate sessions after authentication and privilege changes.
- Revoke sessions on logout, password reset, and account security events.
- Use OAuth Authorization Code Flow with PKCE.
- Validate Google identity tokens correctly, including issuer, audience, signature, and expiration.
- Prevent account takeover through unsafe account linking.
- Add brute-force protection and login rate limiting.

## Authorization and data isolation

Every user-owned record must be protected by server-side authorization.

For every request:
- Identify the authenticated user from a trusted session.
- Check that the requested resource belongs to that user.
- Verify the requested operation is allowed.
- Reject unauthorized cross-account access.
- Do not trust a user ID or ownership field sent by the frontend.
- Prevent IDOR/BOLA vulnerabilities.
- Prevent mass-assignment vulnerabilities.

Test explicitly that User A cannot access, modify, or delete User B's data.

## Data protection

- Use HTTPS/TLS everywhere.
- Encrypt sensitive stored data where appropriate using authenticated encryption such as AES-256-GCM.
- Store encryption keys separately from encrypted data.
- Use Cloudflare secrets or an appropriate managed secret store.
- Implement key rotation.
- Protect backups.
- Restrict access to private R2 objects.
- Use signed URLs with short expiration periods.
- Avoid logging passwords, tokens, encryption keys, or sensitive health data.

## Application and infrastructure security

Protect against:
- SQL injection.
- Cross-site scripting.
- CSRF.
- SSRF.
- Session fixation.
- Broken access control.
- Privilege escalation.
- Replay attacks.
- Insecure direct object references.
- Insecure deserialization.
- Excessive request sizes.
- Rate-limit bypass.
- Sensitive information leakage.

Implement:
- Parameterized queries.
- Strict input validation.
- Output encoding.
- Content Security Policy.
- HSTS.
- Secure response headers.
- CORS restricted to approved origins.
- Cloudflare WAF protections.
- Rate limiting.
- Appropriate bot and DDoS protections.
- Dependency scanning.
- Secret scanning.
- Security-focused code review.
- Audit logs for important account and administrative actions.

Do not expose stack traces, database errors, internal routes, secrets, or private configuration in production responses.

## Privacy

Collect only information required for the features users choose to use.

Health, fitness, family, and child-related information must be optional and protected. Do not collect child information unnecessarily.

Provide clear privacy settings, account export, and account deletion.

Never claim the application is unhackable or that it offers bank-grade security without independent verification.

# 8. MAIN NAVIGATION

Use a clear navigation system.

Suggested primary sections:

1. Today.
2. Routine.
3. Fitness.
4. Nutrition.
5. Insights.
6. Profile / More.

On mobile, use a compact bottom navigation bar. On desktop, use a well-designed sidebar or responsive navigation.

Keep navigation simple and consistent.

# 9. TODAY DASHBOARD

Create a personalized daily dashboard.

Show useful information such as:
- Today's overall progress.
- Planned activities.
- Workout status.
- Steps and walking.
- Protein and calorie progress.
- Water intake.
- Sleep duration.
- Energy level.
- Routine completion.
- Work breaks.
- Family time.
- Upcoming reminders.

The dashboard should adapt to the user's selected goals.

Avoid showing every possible metric at once. Prioritize what matters today.

Include contextual actions such as:
- Log a meal.
- Start a workout.
- Record a walk.
- Complete a habit.
- Update energy.
- Add family time.

Use meaningful progress indicators and concise insights.

# 10. ROUTINES AND HABIT PLANNER

Allow users to create custom daily and weekly routines.

Routine categories may include:
- Morning.
- Work.
- Gym.
- Meals.
- Walking.
- Breaks.
- Evening.
- Family.
- Sleep.

Features:
- Custom routine creation.
- Recurring schedules.
- Flexible reminders.
- Completion tracking.
- Skip and reschedule.
- Habit streaks.
- Weekly and monthly trends.
- Optional notes.
- Routine templates.

Allow users to change routines as life changes.

Do not punish missed days or create guilt-driven messaging.

# 11. FITNESS AND WORKOUT MODULE

Create a comprehensive fitness experience.

## Workout plans

Allow users to create or select plans based on:
- Fitness experience.
- Available equipment.
- Available days.
- Training goals.
- Session duration.
- Preferred workout style.

Support 2–5 training days per week and flexible schedules.

Include example templates such as:
- Upper / Lower.
- Push / Pull / Legs.
- Full body.
- Home workout.
- Beginner strength plan.

These should be editable, not fixed prescriptions.

## Exercise library

Every exercise should have:
- Name.
- Muscle groups.
- Equipment.
- Difficulty.
- Instructions.
- Form cues.
- Sets and repetitions.
- Rest guidance.
- Common mistakes.
- Safety notes.
- Alternatives.
- Demonstration media.

## Exercise demonstrations

I specifically want visual demonstrations.

Use appropriate licensed or original:
- Short looping GIFs.
- MP4 clips.
- Lottie animations.
- SVG animations.

Show the exercise movement clearly, ideally from a useful viewing angle.

Do not scrape copyrighted exercise videos or reuse unlicensed material.

Store media in R2 where appropriate and optimize delivery.

Provide a graceful fallback when a demonstration is unavailable.

## Workout logging

Allow users to log:
- Exercise.
- Sets.
- Repetitions.
- Weight.
- Rest periods.
- Workout duration.
- Notes.
- Personal records.

Show workout history and progress over time.

Offer progressive-overload suggestions based on actual performance, but never automatically increase weights or prescribe unsafe jumps.

# 12. NUTRITION AND FOOD TRACKING

Build a practical nutrition tracker.

Track:
- Calories.
- Protein.
- Carbohydrates.
- Fat.
- Fibre.
- Water.
- Meal timing.
- Food portions.

## Food database

Include both international and Pakistani/desi foods.

Examples:
- Eggs.
- Paratha.
- Roti and chapati.
- Daal.
- Chicken karahi.
- Chicken tikka.
- Biryani.
- Nihari.
- Rice.
- Yogurt.
- Milk.
- Chai.
- Common fruits.
- Vegetables.
- Meat and fish.

Provide portion sizes and editable serving quantities.

Distinguish verified nutritional values from estimates. Do not present uncertain values as exact.

## Features

- Food search.
- Quick-add food.
- Meal logging.
- Custom meals.
- Recipes.
- Favourites.
- Meal history.
- Daily and weekly nutrition summaries.
- Optional barcode scanning if a reliable data source is available.

Support goals such as:
- Muscle gain.
- Fat loss.
- Body recomposition.
- Weight maintenance.
- General health.

Protein and calorie targets should be calculated from user-provided information and selected goals, with clear explanations and editable settings.

Include educational information about supplements, but do not automatically prescribe supplements or medication.

# 13. STEPS, ACTIVITY, AND HEALTH INTEGRATIONS

Track:
- Steps.
- Walking.
- Running.
- Distance.
- Active minutes.
- Activity history.

## Android

Plan integration with Health Connect.

- Request only necessary permissions.
- Explain why each permission is needed.
- Allow users to revoke permissions.
- Handle missing or unavailable data.
- Prevent duplicate activity records.
- Track data source and synchronization time.

Avoid relying on deprecated Google Fit APIs.

A browser-based PWA cannot automatically access every native phone health-data source. Implement the correct native integration when building the Android application.

## iOS

Keep the architecture ready for a future Apple HealthKit integration.

Do not pretend that an integration works before it is implemented and tested.

# 14. SLEEP, ENERGY, AND RECOVERY

Allow users to record:
- Sleep duration.
- Bedtime.
- Wake-up time.
- Sleep quality.
- Daily energy.
- Stress.
- Recovery notes.

Provide weekly and monthly trends.

Where sufficient data exists, show simple correlations between sleep, energy, workouts, and consistency.

Do not make medical diagnoses or unsupported health claims.

# 15. WORK AND PRODUCTIVITY

Include optional work-life tracking.

Features:
- Work start and end times.
- Work sessions.
- Break reminders.
- Sitting-time awareness.
- Water reminders.
- Movement reminders.
- Lunch breaks.
- Energy check-ins.

Help users maintain healthier work habits without turning the app into a complicated project-management tool.

# 16. FAMILY AND PERSONAL LIFE

Family time should be treated as an important part of wellbeing, not an afterthought.

Allow optional tracking of:
- Family activities.
- Time with spouse.
- Parenting activities.
- Reading or playtime with children.
- Family walks.
- Personal time.
- Important milestones.

Keep this section private and optional.

Never create guilt-based scores for parenting or family involvement.

Do not require child profiles or unnecessary child information.

# 17. BODY MEASUREMENTS AND PROGRESS

Allow users to record:
- Weight.
- Waist.
- Chest.
- Arms.
- Shoulders.
- Thighs.
- Other custom measurements.

Allow optional progress photos with private storage and explicit user control.

Show:
- Historical measurements.
- Progress charts.
- Comparison periods.
- Personal records.
- Goal progress.

Do not define success solely by weight.

# 18. GOALS AND INSIGHTS

Allow daily, weekly, monthly, and long-term goals.

Examples:
- Exercise consistently.
- Improve strength.
- Walk more.
- Reach a protein target.
- Improve sleep.
- Drink enough water.
- Spend more quality time with family.
- Reduce sedentary time.

Provide clear visualizations and useful insights.

Allow users to export their own data in CSV or JSON format.

# 19. OPTIONAL INTELLIGENT COACH

Build an optional intelligent coaching layer.

It may:
- Review actual user activity.
- Identify patterns.
- Suggest realistic improvements.
- Help plan routines.
- Suggest workout adjustments.
- Explain nutrition progress.
- Identify consistency trends.
- Provide encouragement.

It must use actual recorded data and clearly distinguish facts from estimates.

Never fabricate history, measurements, or activity.

The app must remain fully usable without an AI provider.

If an AI API is used:
- Keep credentials server-side.
- Use the gateway architecture.
- Minimize the data sent.
- Respect user consent.
- Do not expose provider API keys.
- Provide a way to disable AI features.

Do not provide medical diagnosis or replace professional medical advice.

# 20. REMINDERS AND NOTIFICATIONS

Support optional reminders for:
- Workouts.
- Meals.
- Water.
- Walking.
- Breaks.
- Sleep.
- Habits.
- Goals.

Include quiet hours and notification preferences.

Do not overwhelm users with notifications.

# 21. ONBOARDING AND PERSONALIZATION

Create a polished onboarding flow.

Ask only relevant questions and allow users to skip optional sections.

Possible information:
- Name and profile preferences.
- Age range or date of birth, if needed.
- Fitness experience.
- Fitness goals.
- Available equipment.
- Workout availability.
- Food preferences.
- Typical daily routine.
- Work schedule.
- Sleep preferences.
- Activity preferences.
- Optional health considerations.

Allow users to update their information at any time.

Use onboarding information to personalize the dashboard and recommendations.

# 22. MOBILE AND PLAY STORE READINESS

Build the initial experience as a high-quality responsive PWA.

Plan the Android release using Capacitor or another appropriate native-wrapper approach.

Requirements:
- Android app identity and package name.
- App icons.
- Splash screen.
- Native notification support.
- Health Connect integration.
- Secure credential/session handling.
- Deep links.
- Proper release signing.
- Android App Bundle (AAB) build.
- Play Store privacy and Data Safety preparation.
- Account deletion requirements.
- Privacy policy and terms.

The mobile application must use the same backend and accounts as the web application.

Users should be able to switch devices without losing history.

Keep the architecture ready for a future iOS application.

# 23. DATABASE AND BACKEND QUALITY

Design a normalized, maintainable schema.

Include appropriate tables or equivalent models for:
- Users.
- Authentication identities.
- Sessions.
- User preferences.
- Workouts.
- Exercises.
- Workout plans.
- Workout sessions.
- Exercise logs.
- Food database.
- Meals.
- Food logs.
- Routines.
- Habits.
- Goals.
- Activity records.
- Sleep records.
- Energy records.
- Measurements.
- Progress photos.
- Notifications.
- Audit events.

All user-owned records must have clear ownership relationships.

Use database constraints, indexes, and migrations.

Use repository and service layers.

Never trust frontend calculations for sensitive business rules or authorization.

Keep API contracts versioned and documented.

# 24. TESTING AND SECURITY VALIDATION

Write real automated tests.

Include:
- Unit tests.
- API tests.
- Integration tests.
- Authentication tests.
- Authorization tests.
- Cross-user isolation tests.
- UUID validation tests.
- Encryption/decryption tests.
- Replay protection tests.
- Input validation tests.
- Rate-limit tests.
- Mobile/PWA tests.
- End-to-end critical flows.

Explicitly test that:
- A user cannot access another user's records.
- Sequential database IDs never appear in public responses.
- Internal service URLs are not exposed in frontend bundles or browser requests.
- The gateway rejects unauthorized operations.
- Invalid encrypted payloads are rejected.
- Expired sessions cannot be reused.
- Password reset and account deletion work correctly.
- Data remains available after reinstalling and signing in again.

Use dependency and secret scanning.

Before public launch, arrange an independent security assessment or penetration test.

# 25. DOCUMENTATION AND PROJECT ORGANIZATION

Create and maintain:

- README.md
- PRODUCT_VISION.md
- PRD.md
- BRAND_GUIDELINES.md
- ARCHITECTURE.md
- DATABASE_SCHEMA.md
- API_SPECIFICATION.md
- SECURITY_THREAT_MODEL.md
- SECURITY_CHECKLIST.md
- DEPLOYMENT.md
- PRIVACY.md
- ROADMAP.md
- CHANGELOG.md

Document environment variables and deployment steps.

Never commit real secrets.

Provide `.env.example` with placeholder values only.

Use a clean, understandable project structure and meaningful naming.

# 26. DEVELOPMENT PHASES

Build incrementally. Do not attempt to implement every feature in one giant untested step.

## Phase 1 — Foundation and security
- Project setup.
- Brand and design system.
- Responsive navigation.
- Cloudflare deployment foundation.
- D1 schema and migrations.
- Worker API gateway.
- UUID-only public identifiers.
- Authentication.
- Google sign-in.
- Secure sessions.
- Account isolation.
- Security baseline.
- Basic profile and settings.

## Phase 2 — Daily lifestyle
- Today dashboard.
- Routines.
- Habits.
- Reminders.
- Work breaks.
- Family activities.

## Phase 3 — Fitness
- Exercise library.
- Workout plans.
- Demonstration media.
- Workout logging.
- Workout history.
- Progression suggestions.

## Phase 4 — Nutrition
- Food database.
- Pakistani/desi foods.
- Meal logging.
- Protein and calorie tracking.
- Nutrition summaries.

## Phase 5 — Activity and recovery
- Steps.
- Activity records.
- Health Connect.
- Sleep.
- Energy.
- Recovery.

## Phase 6 — Insights and intelligence
- Progress visualizations.
- Goals.
- Reports.
- Optional AI coach.
- Export tools.

## Phase 7 — Mobile production
- PWA refinement.
- Capacitor integration.
- Native notifications.
- Health Connect.
- Android release preparation.
- Play Store compliance.

# 27. DEFINITION OF DONE

The product is not complete merely because the UI looks good.

A feature is complete only when:
- It has a working interface.
- It has real backend functionality.
- It persists data correctly.
- It has appropriate validation.
- It respects authentication and authorization.
- It has relevant tests.
- It handles loading, error, and empty states.
- It works responsively.
- It is documented.

The application must:
- Deploy successfully on Cloudflare.
- Support multiple independent users.
- Support email and Google authentication.
- Preserve user history across devices.
- Use UUID-only public identifiers.
- Keep internal backend services private.
- Use the `/api/hello` gateway architecture.
- Protect user data with real security controls.
- Provide a polished and consistent experience.
- Work as a PWA.
- Have a credible path to Play Store release.

Do not claim a feature is implemented if it is only a mockup.

Do not leave non-functional buttons or fake data in production screens.

Do not silently skip requirements. If a requirement cannot be implemented as written, explain why and propose the safest practical alternative.

---

# FINAL INSTRUCTION

First inspect the existing repository and understand its current structure.

Then prepare a concise implementation plan for Phase 1, including:
1. Proposed folder structure.
2. Technology choices and architecture.
3. Cloudflare infrastructure setup.
4. Database schema.
5. Authentication flow.
6. UUID strategy.
7. `/api/hello` gateway and internal service architecture.
8. Security threat model.
9. Design system and initial screens.
10. Testing and deployment plan.

Make sensible technical decisions independently. Ask questions only when a decision genuinely requires my input.

Build ADAYVO as a real product with excellent design, thoughtful engineering, and security from the beginning.

**ADAYVO — Make Every Day Count.**
