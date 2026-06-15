<?php
require_once 'includes/auth.php';

// Redirect if already logged in
if (Auth::isLoggedIn()) {
    header('Location: dashboard.php');
    exit;
}

$error = '';
$success = '';

// Handle registration
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $data = [
        'uum_id' => $_POST['uum_id'],
        'name' => $_POST['name'],
        'email' => $_POST['email'],
        'phone' => $_POST['phone'],
        'password' => $_POST['password'],
        'role' => $_POST['role']
    ];
    
    // Validate UUM email
    if (!str_ends_with($data['email'], '@uum.edu.my')) {
        $error = 'Please use your UUM email address';
    } 
    // Validate password match
    elseif ($_POST['password'] !== $_POST['confirm_password']) {
        $error = 'Passwords do not match';
    }
    // Validate UUM ID
    elseif (!preg_match('/^[0-9]{7}$|^[A-Z]{3}[0-9]{4}$/', $data['uum_id'])) {
        $error = 'Invalid UUM ID format';
    }
    else {
        $auth = new Auth();
        $result = $auth->register($data);
        
        if ($result['success']) {
            $success = $result['message'];
            // Auto login after registration
            $login_result = $auth->login($data['email'], $data['password']);
            if ($login_result['success']) {
                header('Location: dashboard.php');
                exit;
            }
        } else {
            $error = $result['message'];
        }
    }
}
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>UUM Smart Gym - Register</title>
    <link rel="stylesheet" href="assets/style.css">
</head>
<body>
    <div class="container">
        <div class="login-box">
            <h1>Create Account</h1>
            
            <?php if ($error): ?>
                <div class="alert error"><?php echo $error; ?></div>
            <?php endif; ?>
            
            <?php if ($success): ?>
                <div class="alert success"><?php echo $success; ?></div>
            <?php endif; ?>
            
            <form method="POST" action="">
    <div class="form-group <?php echo isset($error) && strpos($error, 'UUM ID') ? 'error-field' : ''; ?>">
        <label>UUM ID</label>
        <input type="text" name="uum_id" required 
               placeholder="e.g., 1234567 or ABC1234"
               value="<?php echo isset($_POST['uum_id']) ? htmlspecialchars($_POST['uum_id']) : ''; ?>">
    </div>
    
    <div class="form-group">
        <label>Full Name</label>
        <input type="text" name="name" required 
               placeholder="Enter your full name"
               value="<?php echo isset($_POST['name']) ? htmlspecialchars($_POST['name']) : ''; ?>">
    </div>
    
    <div class="form-group <?php echo isset($error) && strpos($error, 'email') ? 'error-field' : ''; ?>">
        <label>Email Address</label>
        <input type="email" name="email" required 
               placeholder="yourname@uum.edu.my"
               value="<?php echo isset($_POST['email']) ? htmlspecialchars($_POST['email']) : ''; ?>">
    </div>
    
    <div class="form-group">
        <label>Phone Number</label>
        <input type="tel" name="phone" required 
               placeholder="Enter phone number"
               value="<?php echo isset($_POST['phone']) ? htmlspecialchars($_POST['phone']) : ''; ?>">
    </div>
    
    <div class="form-group">
        <label>Register as</label>
        <select name="role" required>
            <option value="">Select Role</option>
            <option value="student" <?php echo (isset($_POST['role']) && $_POST['role'] == 'student') ? 'selected' : ''; ?>>Student</option>
            <option value="staff" <?php echo (isset($_POST['role']) && $_POST['role'] == 'staff') ? 'selected' : ''; ?>>Staff</option>
        </select>
    </div>
    
    <div class="form-group <?php echo isset($error) && strpos($error, 'password') ? 'error-field' : ''; ?>">
        <label>Password</label>
        <input type="password" name="password" required placeholder="Minimum 6 characters">
    </div>
    
    <div class="form-group <?php echo isset($error) && strpos($error, 'password') ? 'error-field' : ''; ?>">
        <label>Confirm Password</label>
        <input type="password" name="confirm_password" required placeholder="Re-enter password">
    </div>
    
    <button type="submit" class="btn btn-primary">Create Account</button>
</form>
            
            <div class="links">
                <a href="index.php">Already have an account? Login</a>
            </div>
        </div>
    </div>
</body>
</html>