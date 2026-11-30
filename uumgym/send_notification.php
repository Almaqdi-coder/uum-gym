<?php
require_once 'includes/auth.php';

// Check if admin
if (!Auth::isLoggedIn() || !Auth::isAdmin()) {
    header('Location: login.php');
    exit;
}

require_once 'config/database.php';
$db = new Database();
$conn = $db->getConnection();

$message = '';
$success = '';

// Handle sending notification
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    if (isset($_POST['send_notification'])) {
        $title = $_POST['title'];
        $content = $_POST['content'];
        $target_role = $_POST['target_role'];
        
        // Create notifications table if it doesn't exist
        $conn->exec("
            CREATE TABLE IF NOT EXISTS notifications (
                id INT AUTO_INCREMENT PRIMARY KEY,
                title VARCHAR(255) NOT NULL,
                content TEXT NOT NULL,
                target_role ENUM('all', 'student', 'staff', 'admin') DEFAULT 'all',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                is_read BOOLEAN DEFAULT FALSE,
                created_by INT,
                FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
            )
        ");
        
        // Insert notification
        $stmt = $conn->prepare("INSERT INTO notifications (title, content, target_role, created_by) VALUES (?, ?, ?, ?)");
        if ($stmt->execute([$title, $content, $target_role, $_SESSION['user_id']])) {
            $success = "Notification sent successfully!";
        } else {
            $message = "Failed to send notification.";
        }
    }
}

// Get recent notifications
$notifications = $conn->query("
    SELECT n.*, u.name as created_by_name 
    FROM notifications n
    LEFT JOIN users u ON n.created_by = u.id
    ORDER BY n.created_at DESC
    LIMIT 10
")->fetchAll();
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Send Notification - UUM Smart Gym</title>
    <link rel="stylesheet" href="assets/style.css">
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">
</head>
<body>
    <nav class="navbar">
        <div class="container">
            <h1>UUM Smart Gym - Send Notification</h1>
            <div class="nav-links">
                <a href="admin.php"><i class="fas fa-arrow-left"></i> Back to Admin</a>
                <a href="logout.php">Logout</a>
            </div>
        </div>
    </nav>
    
    <div class="container">
        <?php if ($message): ?>
            <div class="alert error"><?php echo $message; ?></div>
        <?php endif; ?>
        
        <?php if ($success): ?>
            <div class="alert success"><?php echo $success; ?></div>
        <?php endif; ?>
        
        <div class="login-box" style="max-width: 600px;">
            <h2><i class="fas fa-bell"></i> Send Announcement</h2>
            
            <form method="POST">
                <div class="form-group">
                    <label>Title</label>
                    <input type="text" name="title" required placeholder="Notification title" maxlength="255">
                </div>
                
                <div class="form-group">
                    <label>Content</label>
                    <textarea name="content" required rows="5" placeholder="Enter your announcement here..."></textarea>
                </div>
                
                <div class="form-group">
                    <label>Target Audience</label>
                    <select name="target_role" required>
                        <option value="all">All Users</option>
                        <option value="student">Students Only</option>
                        <option value="staff">Staff Only</option>
                        <option value="admin">Admins Only</option>
                    </select>
                </div>
                
                <button type="submit" name="send_notification" class="btn btn-primary">
                    <i class="fas fa-paper-plane"></i> Send Notification
                </button>
            </form>
        </div>
        
        <h3 style="margin-top: 40px;">Recent Notifications</h3>
        <?php if (count($notifications) > 0): ?>
            <div class="slots-grid">
                <?php foreach ($notifications as $note): ?>
                    <div class="slot-card">
                        <h4><?php echo htmlspecialchars($note['title']); ?></h4>
                        <p><?php echo nl2br(htmlspecialchars($note['content'])); ?></p>
                        <div style="font-size: 12px; color: #666; margin-top: 10px;">
                            <i class="fas fa-user"></i> By: <?php echo $note['created_by_name']; ?> |
                            <i class="fas fa-users"></i> Target: <?php echo ucfirst($note['target_role']); ?> |
                            <i class="fas fa-clock"></i> <?php echo date('M j, Y g:i A', strtotime($note['created_at'])); ?>
                        </div>
                    </div>
                <?php endforeach; ?>
            </div>
        <?php else: ?>
            <p>No notifications sent yet.</p>
        <?php endif; ?>
    </div>
</body>
</html>