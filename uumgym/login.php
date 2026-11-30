<?php
require_once 'includes/auth.php';

// Redirect if already logged in
if (Auth::isLoggedIn()) {
    header('Location: ' . (Auth::isAdmin() ? 'admin.php' : 'dashboard.php'));
    exit;
}

$error = '';
$success = '';

// Handle login
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $auth = new Auth();
    $result = $auth->login(is_string($_POST['email'] ?? null) ? $_POST['email'] : '', is_string($_POST['password'] ?? null) ? $_POST['password'] : '');
    
    if ($result['success']) {
        header('Location: ' . ($result['role'] === 'admin' ? 'admin.php' : 'dashboard.php'));
        exit;
    } else {
        $error = $result['message'];
    }
}
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>UUM Smart Gym - Login</title>
    <link rel="stylesheet" href="assets/style.css">
<link rel="stylesheet" href="assets/auth.css?v=1">
</head>
<body class="auth-page"><nav class="auth-nav" aria-label="Account navigation"><a href="index.php">← UUM Smart Gym</a><a href="register.php">Sign up</a></nav>
    <div class="container">
        <div class="login-box">
            <h1>UUM Smart Gym</h1>
            <p class="subtitle">Login to your account</p>
            
            <?php if ($error): ?>
                <div class="alert error"><?php echo htmlspecialchars($error, ENT_QUOTES, 'UTF-8'); ?></div>
            <?php endif; ?>
            
            <form method="POST" action="">
                <div class="form-group">
                    <label for="login-email">Email Address</label>
                    <input id="login-email" autocomplete="username" type="email" name="email" required placeholder="Enter your UUM email">
                </div>
                
                <div class="form-group">
                    <label for="login-password">Password</label>
                    <input id="login-password" autocomplete="current-password" type="password" name="password" required placeholder="Enter your password">
                </div>
                
                <button type="submit" class="btn btn-primary">Login</button>
            </form>
            
            <div class="links">
                <a href="register.php">Create Account</a> | 
                <a href="index.php">Back to home</a>
            </div>
        </div>
    </div>
</body>
</html>