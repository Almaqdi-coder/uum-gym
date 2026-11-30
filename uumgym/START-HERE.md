# Run the separate XAMPP security lab

## Active portfolio database

The project now connects to `uum_gym_portfolio` on local MySQL port 3307. It has a verified administrator (`admin@uum.edu.my`) and 21 future gym sessions. The generated password was supplied in chat and is stored only as a hash in MySQL. The previous `uum_gym_security_lab` database was left unchanged. Use the existing portfolio database; the original import instructions below describe the earlier lab setup.

To provision another fresh portfolio database, run `F:/xampp/php/php.exe config/create-portfolio-database.php uum_gym_portfolio_2` from the project folder. This terminal-only helper refuses to overwrite an existing database and prints a newly generated administrator password once. Update the database name in config/database.php if switching to that new database.

1. Copy this entire folder into F:\xampp\htdocs\uumgym-security-lab.
2. Start Apache and MySQL in XAMPP Control Panel.
3. Open http://localhost/phpmyadmin and import config/uum_gym.sql from this copy into the new lab. Import once; it creates uum_gym_security_lab. Do not select your existing gym database.
4. Open http://localhost/uumgym-security-lab/register.php and create a new student test account.
5. Log out, then log in again with that account.

The supplied configuration retains the original local MySQL connection settings. If connection fails, check them against your XAMPP setup without sharing your password in chat.

The supplied sample users have placeholder password hashes; use your newly registered test account. No working administrator account is provisioned yet.

Completed changes: public registration forces student role; successful login rotates the session ID. Isolated authentication checks passed. Full application tests remain pending.

The lab schema adds cancelled_at because dashboard.php expects that column. It uses a separate database from the existing application.

This is an unfinished local learning project. Additional security findings remain open; do not treat it as ready for public hosting.
