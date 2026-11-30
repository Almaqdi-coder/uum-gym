<?php
// Run only from the terminal. Never expose database provisioning through HTTP.
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }

date_default_timezone_set('Asia/Kuala_Lumpur');
$name = $argv[1] ?? 'uum_gym_portfolio';
if (!preg_match('/\Auum_gym_portfolio(?:_[0-9]+)?\z/', $name)) {
    fwrite(STDERR, "Use a database name beginning with uum_gym_portfolio.\n");
    exit(1);
}
try {
    $db = new PDO('mysql:host=127.0.0.1;port=3307;charset=utf8mb4', 'root', '', [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    ]);
    $check = $db->prepare('SELECT SCHEMA_NAME FROM INFORMATION_SCHEMA.SCHEMATA WHERE SCHEMA_NAME = ?');
    $check->execute([$name]);
    if ($check->fetchColumn()) {
        throw new RuntimeException('Database already exists; refusing to overwrite it. Choose a new numbered name.');
    }
    $db->exec("CREATE DATABASE `$name` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
    $db->exec("USE `$name`");
    $schema = file_get_contents(__DIR__ . '/uum_gym.sql');
    $schema = substr($schema, strpos($schema, '-- Users table'));
    $schema = strstr($schema, '-- Insert sample data', true);
    // Explicit transactional storage is required by BookingService's row locks.
    $schema = str_replace(');', ') ENGINE=InnoDB;', $schema);
    $db->exec($schema);
    $password = 'Gym!' . bin2hex(random_bytes(9));
    $stmt = $db->prepare('INSERT INTO users (uum_id, name, email, password, role) VALUES (?, ?, ?, ?, ?)');
    $stmt->execute(['admin001', 'Gym Administrator', 'admin@uum.edu.my', password_hash($password, PASSWORD_DEFAULT), 'admin']);
    $slot = $db->prepare('INSERT INTO slots (slot_date, start_time, end_time, max_capacity) VALUES (?, ?, ?, ?)');
    for ($day = 1; $day <= 7; $day++) {
        foreach ([['08:00:00', '09:30:00'], ['12:00:00', '13:30:00'], ['17:00:00', '18:30:00']] as $times) {
            $slot->execute([date('Y-m-d', strtotime("+$day days")), $times[0], $times[1], 20]);
        }
    }
    $admin = $db->query("SELECT password, role FROM users WHERE email = 'admin@uum.edu.my'")->fetch();
    if (!$admin || $admin['role'] !== 'admin' || !password_verify($password, $admin['password'])) {
        throw new RuntimeException('Administrator verification failed.');
    }
    echo json_encode(['database' => $name, 'email' => 'admin@uum.edu.my', 'password' => $password,
        'slots' => (int) $db->query('SELECT COUNT(*) FROM slots')->fetchColumn(), 'verified' => true], JSON_PRETTY_PRINT) . PHP_EOL;
} catch (Throwable $error) {
    fwrite(STDERR, 'Setup failed: ' . $error->getMessage() . PHP_EOL);
    exit(1);
}
