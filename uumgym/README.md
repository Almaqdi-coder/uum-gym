# UUM Smart Gym

A portfolio project evolving from a PHP gym booking application into a campus fitness management platform. Built with PHP 8, PDO, MySQL and vanilla JavaScript, running locally on XAMPP.

## Current capabilities

- Public photo-led homepage with gym gallery, service highlights, booking guide and sign-in/sign-up navigation.
- Separate `login.php` account page; the site root now opens the public homepage, including for signed-in members.
- Student registration, login and role-based student/admin pages.
- Gym slots, reservations, cancellations, attendance and reporting in the original application.
- Public registration forces student role; login rotates the session ID.
- Dashboard reservations and cancellations use a shared transactional service, parameterized writes and slot locks on MySQL.
- Dashboard booking forms validate CSRF tokens and redirect after submission.
- Automated isolated authentication and booking regression checks.

## Run locally

Follow [START-HERE.md](START-HERE.md). The active database is `uum_gym_portfolio` on MySQL port 3307, provisioned with a working administrator and 21 sessions. Administrator credentials were supplied when provisioning. The original SQL file remains a separate lab schema with placeholder passwords. Register a student account to explore the student view.

Run checks in PowerShell from the project folder:

```powershell
New-Item -ItemType Directory -Force tests/.sessions | Out-Null
& F:/xampp/php/php.exe -d session.save_path=tests/.sessions tests/auth-security.php
& F:/xampp/php/php.exe tests/booking-security.php
node tests/workspace-filters.cjs
```

The booking checks use an in-memory SQLite database and do not modify MySQL. They verify business rules and rollback, but do not prove MySQL concurrency behavior. MySQL slot locking requires transactional InnoDB tables. Admin writes and check-in paths have not yet been brought into this locking design.

## Portfolio roadmap

1. **Reliable core (in progress):** unify booking and check-in rules, protect all state-changing routes, validate input, add throttling, audit events and MySQL integration tests.
2. **Product experience (in progress):** shared responsive student/admin styling, next-session overview, date/availability filters, booking history, empty states and keyboard focus indicators implemented. Initial live browser checks passed; see [browser verification](docs/BROWSER-CHECKS.md) for evidence, fixes and remaining checks.
3. **Gym operations:** trainer-led classes, waitlists, equipment maintenance and in-app notifications.
4. **Analytics:** attendance trends, occupancy, cancellations and exportable reports.
5. **Showcase:** repeatable demo setup, screenshots, architecture notes, CI and deployment guide.

Each milestone should include a working demonstration and verification evidence before being described as complete on a CV.

## Status and limits

Homepage imagery is AI-generated illustrative content, explicitly labeled on the page. Assets and generation briefs are in [assets/images](assets/images/README.md). Actual gym photographs can replace them later.

This is an unfinished local portfolio project. Existing QR generation uses external services, and scanner validation needs redesign. Admin CSRF protection, login throttling, password recovery, deployment hardening and full browser/MySQL integration verification remain pending. No public hosting or existing database changes are part of this milestone.
