# UUM Gym security project — starting point

This is a separate copy of the supplied UUM Gym archive. Public registration now always creates a student account, and successful login regenerates the session ID. Original archives and XAMPP databases have not been changed.

## Setup findings

- config/database.php selects uum_gym2, whereas config/uum_gym.sql creates and selects uum_gym. These must match in the isolated lab.
- The SQL sample users contain placeholder password hashes. They are not usable demo login credentials.
- The application uses str_ends_with, which requires PHP 8 or later.
- XAMPP is installed at F:\xampp. Existing application folders were left unchanged.
- Use a separate lab database, rather than importing over an existing project database.

## First security milestone

1. Force public registration to create only student accounts on the server. The current register.php passes the submitted role to Auth::register, which inserts it unchanged.
2. Regenerate the session ID after successful authentication.
3. Verify normal registration and login still work; verify a registration request supplying admin does not create an administrator.
4. Record test results before claiming these controls on a CV.

## Later milestones

Add CSRF protection, contextual output escaping, secure QR tokens, login throttling and security event logging. Review booking ownership and concurrency. These are pending work, not implemented features.

## Portfolio foundation update

Dashboard booking and cancellation now use a transactional BookingService with MySQL slot row locks, ownership checks, deadline checks, active/future slot checks and random reservation tokens. Both dashboard POST forms validate CSRF tokens. Other routes still need CSRF coverage and a coordinated concurrency review, especially admin capacity changes and attendance. QR encoding and scanner verification remain separate unfinished work.

Authentication checks and the new SQLite booking regression checks passed locally. Booking tests cover capacity, duplicate requests, past/inactive slots, cancellation ownership and deadline, repeated cancellation, transaction rollback and CSRF validation. SQLite checks do not validate MySQL locking under concurrent requests. See README.md for the current roadmap and limitations.

## Verification status

Isolated authentication tests passed using XAMPP PHP with a fake database: submitted admin/staff/student roles all create student accounts; password hashing, valid login, session ID rotation, and invalid login rejection passed. Registration PHP syntax check passed. Test session files used a workspace folder because access to the XAMPP temporary folder was restricted. Full browser and real database tests remain pending.

