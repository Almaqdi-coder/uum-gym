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

// Handle slot management
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    // ADD SLOT with validation
    if (isset($_POST['add_slot'])) {
        $errors = [];
        
        // Get and validate inputs
        $slot_date = $_POST['slot_date'];
        $start_time = $_POST['start_time'];
        $end_time = $_POST['end_time'];
        $max_capacity = (int)$_POST['max_capacity'];
        
        // 1. Date validation - cannot be in past
        $selected_date = strtotime($slot_date);
        $today = strtotime(date('Y-m-d'));
        if ($selected_date < $today) {
            $errors[] = "Cannot add slots for past dates";
        }
        
        // 2. Time validation - end must be after start
        $start_timestamp = strtotime($start_time);
        $end_timestamp = strtotime($end_time);
        if ($end_timestamp <= $start_timestamp) {
            $errors[] = "End time must be after start time";
        }
        
        // 3. Duration validation - min 30 minutes, max 4 hours
        $duration_minutes = ($end_timestamp - $start_timestamp) / 60;
        if ($duration_minutes < 30) {
            $errors[] = "Minimum slot duration is 30 minutes";
        }
        if ($duration_minutes > 240) { // 4 hours
            $errors[] = "Maximum slot duration is 4 hours";
        }
        
        // 4. Capacity validation - min 1, max 100
        if ($max_capacity < 1) {
            $errors[] = "Capacity must be at least 1";
        }
        if ($max_capacity > 100) {
            $errors[] = "Maximum capacity is 100";
        }
        
        // 5. Check for overlapping slots (only if no errors so far)
        if (empty($errors)) {
            $check_overlap = $conn->prepare("
                SELECT id, start_time, end_time 
                FROM slots 
                WHERE slot_date = ? 
                AND is_active = 1
                AND NOT (end_time <= ? OR start_time >= ?)
            ");
            $check_overlap->execute([$slot_date, $start_time, $end_time]);
            
            if ($check_overlap->rowCount() > 0) {
                $existing = $check_overlap->fetch();
                $existing_start = date('g:i A', strtotime($existing['start_time']));
                $existing_end = date('g:i A', strtotime($existing['end_time']));
                $errors[] = "Time slot overlaps with existing slot ($existing_start - $existing_end)";
            }
        }
        
        // 6. Check for duplicate exact slot
        if (empty($errors)) {
            $check_duplicate = $conn->prepare("
                SELECT id FROM slots 
                WHERE slot_date = ? 
                AND start_time = ? 
                AND end_time = ?
            ");
            $check_duplicate->execute([$slot_date, $start_time, $end_time]);
            
            if ($check_duplicate->rowCount() > 0) {
                $errors[] = "A slot with the exact same date and time already exists";
            }
        }
        
        // If no errors, proceed with insertion
        if (empty($errors)) {
            $stmt = $conn->prepare("INSERT INTO slots (slot_date, start_time, end_time, max_capacity) VALUES (?, ?, ?, ?)");
            if ($stmt->execute([$slot_date, $start_time, $end_time, $max_capacity])) {
                $success = "Slot added successfully!";
            } else {
                $errors[] = "Failed to add slot to database";
            }
        }
        
        if (!empty($errors)) {
            $message = "❌ " . implode("<br>❌ ", $errors);
        }
    }
    
    // Handle user role
    if (isset($_POST['update_user_role'])) {
        $stmt = $conn->prepare("UPDATE users SET role = ? WHERE id = ?");
        if ($stmt->execute([$_POST['new_role'], $_POST['user_id']])) {
            $success = "User role updated!";
        }
    }
    
    if (isset($_POST['delete_user'])) {
        // Don't allow deleting yourself
        if ($_POST['user_id'] != $_SESSION['user_id']) {
            // Start transaction
            $conn->beginTransaction();
            
            try {
                // Get all booking IDs for this user
                $get_bookings = $conn->prepare("SELECT id FROM bookings WHERE user_id = ?");
                $get_bookings->execute([$_POST['user_id']]);
                $booking_ids = $get_bookings->fetchAll(PDO::FETCH_COLUMN, 0);
                
                if (!empty($booking_ids)) {
                    // Delete attendance records for these bookings
                    $placeholders = implode(',', array_fill(0, count($booking_ids), '?'));
                    $delete_attendance = $conn->prepare("DELETE FROM attendance WHERE booking_id IN ($placeholders)");
                    $delete_attendance->execute($booking_ids);
                    
                    // Delete bookings
                    $delete_bookings = $conn->prepare("DELETE FROM bookings WHERE user_id = ?");
                    $delete_bookings->execute([$_POST['user_id']]);
                }
                
                // Finally delete user
                $stmt = $conn->prepare("DELETE FROM users WHERE id = ?");
                $stmt->execute([$_POST['user_id']]);
                
                $conn->commit();
                $success = "User deleted successfully!";
                
            } catch (Exception $e) {
                $conn->rollBack();
                $message = "Error deleting user: " . $e->getMessage();
            }
        } else {
            $message = "Cannot delete your own account!";
        }
    }
    
    // Update slot activation
    if (isset($_POST['toggle_slot'])) {
        $stmt = $conn->prepare("UPDATE slots SET is_active = NOT is_active WHERE id = ?");
        $stmt->execute([$_POST['slot_id']]);
        $success = "Slot status updated!";
    }
    
    // Delete slots with validation
    if (isset($_POST['delete_slot'])) {
        $slot_id = $_POST['slot_id'];
        
        // Get slot details for better error messages
        $slot_info = $conn->prepare("SELECT slot_date, start_time, current_bookings FROM slots WHERE id = ?");
        $slot_info->execute([$slot_id]);
        $slot = $slot_info->fetch();
        
        if ($slot) {
            // Check if slot has bookings
            if ($slot['current_bookings'] > 0) {
                $slot_date = date('M j, Y', strtotime($slot['slot_date']));
                $slot_time = date('g:i A', strtotime($slot['start_time']));
                $message = "Cannot delete slot on $slot_date at $slot_time - it has {$slot['current_bookings']} booking(s)";
            } else {
                // First delete related bookings (if any)
                $delete_bookings = $conn->prepare("DELETE FROM bookings WHERE slot_id = ?");
                $delete_bookings->execute([$slot_id]);
                
                // Then delete the slot
                $stmt = $conn->prepare("DELETE FROM slots WHERE id = ?");
                if ($stmt->execute([$slot_id])) {
                    $success = "Slot deleted successfully!";
                } else {
                    $message = "Failed to delete slot";
                }
            }
        } else {
            $message = "Slot not found";
        }
    }
    
    // Handle QR scan (manual input) - UPDATED
    if (isset($_POST['scan_qr_manual'])) {
        $qr_data = $_POST['qr_data'];
        
        // Parse QR data (format: UUMGYM-userId-slotId-timestamp)
        $parts = explode('-', $qr_data);
        
        if (count($parts) >= 3 && $parts[0] === 'UUMGYM') {
            $user_id = $parts[1];
            $slot_id = $parts[2];
            
            // Get booking info - FIXED QUERY
            $stmt = $conn->prepare("
                SELECT b.*, u.name, u.email, s.slot_date, s.start_time 
                FROM bookings b
                JOIN users u ON b.user_id = u.id
                JOIN slots s ON b.slot_id = s.id
                WHERE b.user_id = ? 
                AND s.id = ?
                AND b.status = 'confirmed'
                ORDER BY b.id DESC
                LIMIT 1
            ");
            $stmt->execute([$user_id, $slot_id]);
            
            if ($stmt->rowCount() > 0) {
                $booking = $stmt->fetch(PDO::FETCH_ASSOC);
                
                // Check if already checked in
                $check = $conn->prepare("SELECT id FROM attendance WHERE booking_id = ?");
                $check->execute([$booking['id']]);
                
                if ($check->rowCount() == 0) {
                    // Check if slot hasn't passed (allow 30 minutes grace period)
                    $slot_datetime = $booking['slot_date'] . ' ' . $booking['start_time'];
                    $slot_time = strtotime($slot_datetime);
                    $current_time = time();
                    $grace_period = 30 * 60; // 30 minutes in seconds
                    
                    if (($slot_time - $current_time) <= $grace_period && ($current_time - $slot_time) <= 3600) {
                        // Record attendance
                        $stmt = $conn->prepare("INSERT INTO attendance (booking_id) VALUES (?)");
                        if ($stmt->execute([$booking['id']])) {
                            $success = "✅ Check-in successful for " . $booking['name'] . "!";
                        }
                    } else if ($current_time > $slot_time + 3600) {
                        $message = "⏰ Slot has already passed more than 1 hour ago!";
                    } else if ($current_time < $slot_time - $grace_period) {
                        $time_diff = ceil(($slot_time - $current_time) / 60);
                        $message = "⏰ Too early! Check-in opens 30 minutes before slot (in $time_diff minutes)";
                    }
                } else {
                    $message = "⚠️ " . $booking['name'] . " already checked in";
                }
            } else {
                $message = "❌ No confirmed booking found for this QR code";
            }
        } else {
            $message = "❌ Invalid QR code format. Expected: UUMGYM-userId-slotId-timestamp";
        }
    }
}

// Get stats
$total_users = $conn->query("SELECT COUNT(*) as count FROM users")->fetch()['count'];
$total_bookings = $conn->query("SELECT COUNT(*) as count FROM bookings WHERE status = 'confirmed'")->fetch()['count'];
$today_attendance = $conn->query("SELECT COUNT(*) as count FROM attendance WHERE DATE(check_in_time) = CURDATE()")->fetch()['count'];
$today_bookings = $conn->query("
    SELECT COUNT(*) as count FROM bookings b 
    JOIN slots s ON b.slot_id = s.id 
    WHERE DATE(s.slot_date) = CURDATE() AND b.status = 'confirmed'
")->fetch()['count'];

// Get recent check-ins
$recent_checkins = $conn->query("
    SELECT a.*, u.name, u.email, s.slot_date, s.start_time
    FROM attendance a
    JOIN bookings b ON a.booking_id = b.id
    JOIN users u ON b.user_id = u.id
    JOIN slots s ON b.slot_id = s.id
    ORDER BY a.check_in_time DESC
    LIMIT 10
")->fetchAll();

// Get all users
$users = $conn->query("SELECT id, uum_id, name, email, phone, role, created_at FROM users ORDER BY created_at DESC")->fetchAll();

// Get all slots
$slots = $conn->query("SELECT * FROM slots ORDER BY slot_date, start_time")->fetchAll();
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Admin Dashboard - UUM Smart Gym</title>
    <link rel="stylesheet" href="assets/style.css">
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">
    <style>
        /* Admin Specific Styles */
        .admin-tabs {
            display: flex;
            gap: 10px;
            margin: 20px 0;
            border-bottom: 2px solid #e5e7eb;
            padding-bottom: 10px;
        }
        
        .tab-btn {
            padding: 10px 20px;
            background: #f3f4f6;
            border: none;
            border-radius: 5px;
            cursor: pointer;
            font-weight: 500;
            transition: all 0.3s ease;
        }
        
        .tab-btn.active {
            background: #2563eb;
            color: white;
        }
        
        .tab-btn:hover:not(.active) {
            background: #e5e7eb;
        }
        
        .tab-content {
            display: none;
        }
        
        .tab-content.active {
            display: block;
        }
        
        /* Scanner Styles */
        .scanner-container {
            max-width: 600px;
            margin: 0 auto;
            text-align: center;
        }
        
        #qr-reader {
            width: 100%;
            margin: 20px 0;
        }
        
        .qr-input-group {
            display: flex;
            gap: 10px;
            margin: 20px 0;
        }
        
        .qr-input-group input {
            flex: 1;
            padding: 10px;
            border: 1px solid #ddd;
            border-radius: 5px;
        }
        
        /* User Management */
        .user-table {
            width: 100%;
            border-collapse: collapse;
            margin: 20px 0;
            background: white;
            border-radius: 8px;
            overflow: hidden;
            box-shadow: 0 3px 10px rgba(0,0,0,0.1);
        }
        
        .user-table th {
            background: #f8fafc;
            padding: 15px;
            text-align: left;
            font-weight: 600;
            color: #374151;
            border-bottom: 2px solid #e5e7eb;
        }
        
        .user-table td {
            padding: 15px;
            border-bottom: 1px solid #e5e7eb;
        }
        
        .user-table tr:hover {
            background: #f9fafb;
        }
        
        .role-badge {
            display: inline-block;
            padding: 5px 10px;
            border-radius: 20px;
            font-size: 12px;
            font-weight: 500;
        }
        
        .role-admin {
            background: #dbeafe;
            color: #1e40af;
        }
        
        .role-staff {
            background: #dcfce7;
            color: #166534;
        }
        
        .role-student {
            background: #fef3c7;
            color: #92400e;
        }
        
        .action-buttons {
            display: flex;
            gap: 5px;
        }
        
        .btn-small {
            padding: 5px 10px;
            font-size: 12px;
            border: none;
            border-radius: 4px;
            cursor: pointer;
            transition: background 0.3s ease;
        }
        
        .btn-danger-small {
            background: #ef4444;
            color: white;
        }
        
        .btn-danger-small:hover {
            background: #dc2626;
        }
        
        /* Slot Management */
        .slot-actions {
            display: flex;
            gap: 5px;
        }
        
        /* Recent Activity */
        .activity-list {
            background: white;
            border-radius: 8px;
            padding: 20px;
            box-shadow: 0 3px 10px rgba(0,0,0,0.1);
            margin: 20px 0;
        }
        
        .activity-item {
            display: flex;
            align-items: center;
            padding: 10px 0;
            border-bottom: 1px solid #f3f4f6;
        }
        
        .activity-item:last-child {
            border-bottom: none;
        }
        
        .activity-icon {
            width: 40px;
            height: 40px;
            background: #e0f2fe;
            border-radius: 50%;
            display: flex;
            align-items: center;
            justify-content: center;
            margin-right: 15px;
        }
        
        .activity-icon i {
            color: #0ea5e9;
        }
        
        .activity-details {
            flex: 1;
        }
        
        .activity-text {
            font-weight: 500;
            margin-bottom: 3px;
        }
        
        .activity-time {
            font-size: 12px;
            color: #6b7280;
        }
        
        /* Quick Stats */
        .stats-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
            gap: 20px;
            margin: 20px 0;
        }
        
        .stat-card {
            background: white;
            padding: 25px;
            border-radius: 10px;
            text-align: center;
            box-shadow: 0 3px 10px rgba(0,0,0,0.1);
            transition: transform 0.3s ease;
        }
        
        .stat-card:hover {
            transform: translateY(-5px);
        }
        
        .stat-card h3 {
            font-size: 36px;
            color: #2563eb;
            margin-bottom: 10px;
        }
        
        /* Form improvements */
        .form-inline {
            display: flex;
            gap: 10px;
            margin: 20px 0;
            flex-wrap: wrap;
        }
        
        .form-inline input, 
        .form-inline select {
            padding: 10px;
            border: 1px solid #ddd;
            border-radius: 5px;
            min-width: 150px;
        }
        
        /* Validation Styles */
        .validation-rules {
            background: #f8fafc;
            border: 1px solid #e5e7eb;
            border-radius: 8px;
            padding: 15px;
            margin: 15px 0;
            font-size: 14px;
        }
        
        .validation-rules h4 {
            margin-top: 0;
            color: #374151;
        }
        
        .validation-rules ul {
            margin: 10px 0;
            padding-left: 20px;
        }
        
        .validation-rules li {
            margin: 5px 0;
            color: #6b7280;
        }
        
        /* Responsive */
        @media (max-width: 768px) {
            .admin-tabs {
                flex-direction: column;
            }
            
            .form-inline {
                flex-direction: column;
            }
            
            .action-buttons {
                flex-direction: column;
            }
            
            .slot-actions {
                flex-direction: column;
            }
        }
    </style>
<link rel="stylesheet" href="assets/workspace.css?v=20261104-2">
</head>
<body class="workspace admin-workspace">
<a class="skip-link" href="#main-content">Skip to content</a>
    <nav class="navbar">
        <div class="container">
            <a class="brand" href="admin.php"><span class="brand-mark">U</span><span>UUM <strong>Smart Gym</strong><small>OPERATIONS</small></span></a>
            <div class="nav-links">
                <a href="index.php">Home</a>
                <a href="admin.php" class="active"><i class="fas fa-tachometer-alt"></i> Dashboard</a>
                <a href="scan_qr.php"><i class="fas fa-qrcode"></i> QR Scanner</a>
                <a href="dashboard.php"><i class="fas fa-user"></i> User View</a>
                <a href="logout.php"><i class="fas fa-sign-out-alt"></i> Logout</a>
            </div>
        </div>
    </nav>
    
    <main class="container main-content" id="main-content">
        <header class="page-heading"><div><p class="eyebrow">CAMPUS FITNESS / OPERATIONS</p><h1>A clear view of your gym.</h1><p>Manage sessions, members and daily check-ins from one workspace.</p></div><a class="btn btn-secondary" href="generate_report.php">View reports &rarr;</a></header>
        <?php if ($message): ?>
            <div class="alert error">
                <i class="fas fa-exclamation-circle"></i> <?php echo htmlspecialchars($message); ?>
            </div>
        <?php endif; ?>
        
        <?php if ($success): ?>
            <div class="alert success">
                <i class="fas fa-check-circle"></i> <?php echo htmlspecialchars($success); ?>
            </div>
        <?php endif; ?>
        
        <div class="stats-grid">
            <div class="stat-card">
                <h3><?php echo $total_users; ?></h3>
                <p><i class="fas fa-users"></i> Total Users</p>
            </div>
            <div class="stat-card">
                <h3><?php echo $total_bookings; ?></h3>
                <p><i class="fas fa-calendar-check"></i> Active Bookings</p>
            </div>
            <div class="stat-card">
                <h3><?php echo $today_attendance; ?></h3>
                <p><i class="fas fa-clipboard-check"></i> Today's Attendance</p>
            </div>
            <div class="stat-card">
                <h3><?php echo $today_bookings; ?></h3>
                <p><i class="fas fa-clock"></i> Today's Bookings</p>
            </div>
        </div>
        
        <!-- Admin Tabs -->
        <div class="admin-tabs">
            <button class="tab-btn active" onclick="showTab('slots')">
                <i class="fas fa-calendar-plus"></i> Manage Slots
            </button>
            <button class="tab-btn" onclick="showTab('users')">
                <i class="fas fa-users-cog"></i> Manage Users
            </button>
            <button class="tab-btn" onclick="showTab('scanner')">
                <i class="fas fa-qrcode"></i> QR Scanner
            </button>
            <button class="tab-btn" onclick="showTab('recent')">
                <i class="fas fa-history"></i> Recent Activity
            </button>
        </div>
        
        <!-- Slots Tab -->
        <div id="slots-tab" class="tab-content active">
            <h3>Add New Slot</h3>
            
            <div class="validation-rules">
                <h4><i class="fas fa-info-circle"></i> Validation Rules:</h4>
                <ul>
                    <li>Date cannot be in the past</li>
                    <li>End time must be after start time</li>
                    <li>Minimum duration: 30 minutes</li>
                    <li>Maximum duration: 4 hours</li>
                    <li>Capacity: 1 to 100 people</li>
                    <li>No overlapping time slots on same day</li>
                    <li>No duplicate exact time slots</li>
                </ul>
            </div>
            
            <form method="POST" class="form-inline" id="addSlotForm">
                <label class="slot-field" for="slot-date">Session date<input id="slot-date" type="date" name="slot_date" required 
                       value="<?php echo date('Y-m-d'); ?>" 
                       min="<?php echo date('Y-m-d'); ?>"
                       onchange="validateSlotForm()"></label>
                <label class="slot-field" for="slot-start">Start time<input id="slot-start" type="time" name="start_time" required value="08:00" onchange="validateSlotForm()"></label>
                <label class="slot-field" for="slot-end">End time<input id="slot-end" type="time" name="end_time" required value="09:30" onchange="validateSlotForm()"></label>
                <label class="slot-field" for="slot-capacity">Capacity<input id="slot-capacity" type="number" name="max_capacity" placeholder="Capacity" 
                       required min="1" max="100" value="20"
                       oninput="validateSlotForm()"></label>
                <button type="submit" name="add_slot" class="btn btn-primary" id="addSlotBtn">
                    <i class="fas fa-plus"></i> Add Slot
                </button>
            </form>
            
            <div id="clientValidation" role="status" aria-live="polite" style="display: none; margin: 10px 0; padding: 10px; background: #fee2e2; color: #dc2626; border-radius: 5px;"></div>
            
            <h3>All Slots (<?php echo count($slots); ?>)</h3>
            <?php if (count($slots) > 0): ?>
                <table class="user-table">
                    <tr>
                        <th>Date</th>
                        <th>Time</th>
                        <th>Capacity</th>
                        <th>Booked</th>
                        <th>Status</th>
                        <th>Actions</th>
                    </tr>
                    <?php foreach ($slots as $slot): 
                        $percentage = $slot['max_capacity'] > 0 ? ($slot['current_bookings'] / $slot['max_capacity']) * 100 : 0;
                        $slot_date_obj = new DateTime($slot['slot_date']);
                        $today = new DateTime();
                        $is_past = $slot_date_obj < $today;
                    ?>
                        <tr <?php echo $is_past ? 'style="opacity: 0.7; background: #f9fafb;"' : ''; ?>>
                            <td>
                                <?php echo date('M j, Y', strtotime($slot['slot_date'])); ?>
                                <?php if ($is_past): ?>
                                    <br><small style="color: #ef4444; font-size: 11px;">Past</small>
                                <?php endif; ?>
                            </td>
                            <td>
                                <?php echo date('g:i A', strtotime($slot['start_time'])); ?> - 
                                <?php echo date('g:i A', strtotime($slot['end_time'])); ?>
                            </td>
                            <td><?php echo $slot['max_capacity']; ?></td>
                            <td>
                                <?php echo $slot['current_bookings']; ?>
                                <div class="capacity-bar" style="height: 5px; background: #e5e7eb; border-radius: 3px; margin-top: 5px;">
                                    <div style="height: 100%; width: <?php echo $percentage; ?>%; 
                                         background: <?php echo $percentage > 80 ? '#ef4444' : ($percentage > 50 ? '#f59e0b' : '#10b981'); ?>; 
                                         border-radius: 3px;"></div>
                                </div>
                            </td>
                            <td>
                                <span class="role-badge <?php echo $slot['is_active'] ? 'role-staff' : 'role-student'; ?>">
                                    <?php echo $slot['is_active'] ? 'Active' : 'Inactive'; ?>
                                </span>
                            </td>
                            <td>
                                <div class="slot-actions">
                                    <?php if (!$is_past): ?>
                                    <form method="POST" style="display: inline;">
                                        <input type="hidden" name="slot_id" value="<?php echo $slot['id']; ?>">
                                        <button type="submit" name="toggle_slot" class="btn btn-small <?php echo $slot['is_active'] ? 'btn-secondary' : 'btn-primary'; ?>">
                                            <?php echo $slot['is_active'] ? 'Deactivate' : 'Activate'; ?>
                                        </button>
                                    </form>
                                    <?php endif; ?>
                                    <form method="POST" style="display: inline;" class="delete-slot-form">
                                        <input type="hidden" name="slot_id" value="<?php echo $slot['id']; ?>">
                                        <button type="submit" name="delete_slot" class="btn-small btn-danger-small" <?php echo $slot['current_bookings'] > 0 ? 'disabled style="opacity: 0.5; cursor: not-allowed;"' : ''; ?>>
                                            <i class="fas fa-trash"></i> Delete
                                        </button>
                                        <?php if ($slot['current_bookings'] > 0): ?>
                                            <small style="display: block; color: #dc2626; font-size: 11px;">Has <?php echo $slot['current_bookings']; ?> booking(s)</small>
                                        <?php endif; ?>
                                    </form>
                                </div>
                            </td>
                        </tr>
                    <?php endforeach; ?>
                </table>
            <?php else: ?>
                <p>No slots available. Add your first slot above.</p>
            <?php endif; ?>
        </div>
        
        <!-- Users Tab -->
        <div id="users-tab" class="tab-content">
            <h3>User Management (<?php echo count($users); ?> users)</h3>
            <?php if (count($users) > 0): ?>
                <table class="user-table">
                    <tr>
                        <th>UUM ID</th>
                        <th>Name</th>
                        <th>Email</th>
                        <th>Phone</th>
                        <th>Role</th>
                        <th>Joined</th>
                        <th>Actions</th>
                    </tr>
                    <?php foreach ($users as $user): ?>
                        <tr>
                            <td><code><?php echo htmlspecialchars($user['uum_id']); ?></code></td>
                            <td><?php echo htmlspecialchars($user['name']); ?></td>
                            <td><?php echo htmlspecialchars($user['email']); ?></td>
                            <td><?php echo htmlspecialchars($user['phone']); ?></td>
                            <td>
                                <form method="POST" style="display: inline;">
                                    <input type="hidden" name="user_id" value="<?php echo $user['id']; ?>">
                                    <select aria-label="Role for <?php echo htmlspecialchars($user['name'], ENT_QUOTES, 'UTF-8'); ?>" name="new_role" onchange="this.form.submit()" style="padding: 5px; border: 1px solid #ddd; border-radius: 3px;">
                                        <option value="student" <?php echo $user['role'] == 'student' ? 'selected' : ''; ?>>Student</option>
                                        <option value="staff" <?php echo $user['role'] == 'staff' ? 'selected' : ''; ?>>Staff</option>
                                        <option value="admin" <?php echo $user['role'] == 'admin' ? 'selected' : ''; ?>>Admin</option>
                                    </select>
                                    <input type="hidden" name="update_user_role" value="1">
                                </form>
                                <span class="role-badge role-<?php echo $user['role']; ?>">
                                    <?php echo ucfirst($user['role']); ?>
                                </span>
                            </td>
                            <td><?php echo date('M j, Y', strtotime($user['created_at'])); ?></td>
                            <td>
                                <div class="action-buttons">
                                    <?php if ($user['id'] != $_SESSION['user_id']): ?>
                                        <form method="POST" class="delete-user-form">
                                            <input type="hidden" name="user_id" value="<?php echo $user['id']; ?>">
                                            <button type="submit" name="delete_user" class="btn-small btn-danger-small">
                                                <i class="fas fa-trash"></i> Delete
                                            </button>
                                        </form>
                                    <?php else: ?>
                                        <span class="badge" style="background: #dbeafe; color: #1e40af; padding: 5px 10px; border-radius: 4px;">Current User</span>
                                    <?php endif; ?>
                                </div>
                            </td>
                        </tr>
                    <?php endforeach; ?>
                </table>
            <?php else: ?>
                <p>No users found.</p>
            <?php endif; ?>
        </div>
        
        <!-- Scanner Tab -->
        <div id="scanner-tab" class="tab-content">
            <div class="scanner-container">
                <h3><i class="fas fa-qrcode"></i> QR Code Scanner</h3>
                <p>Scan user QR codes for check-in or enter manually below.</p>
                
                <div id="qr-reader" style="width: 100%; max-width: 500px; margin: 20px auto;">
                    <!-- QR scanner will be loaded here -->
                </div>
                
                <p style="color: #666; margin: 20px 0;">QR Format: UUMGYM-USERID-SLOTID-TIMESTAMP</p>
                
                <h4>Manual QR Input</h4>
                <form method="POST">
                    <div class="qr-input-group">
                        <input aria-label="Booking QR code" type="text" name="qr_data" placeholder="Enter QR code data (e.g., UUMGYM-3-1-1234567890)" required>
                        <button type="submit" name="scan_qr_manual" class="btn btn-primary">
                            <i class="fas fa-check"></i> Check In
                        </button>
                    </div>
                </form>
                
                <div style="margin-top: 30px; text-align: center;">
                    <a href="scan_qr.php" class="btn btn-secondary">
                        <i class="fas fa-external-link-alt"></i> Open Full Scanner
                    </a>
                </div>
            </div>
        </div>
        
        <!-- Recent Activity Tab -->
        <div id="recent-tab" class="tab-content">
            <h3>Recent Check-ins (Last 10)</h3>
            <?php if (count($recent_checkins) > 0): ?>
                <div class="activity-list">
                    <?php foreach ($recent_checkins as $checkin): ?>
                        <div class="activity-item">
                            <div class="activity-icon">
                                <i class="fas fa-check-circle"></i>
                            </div>
                            <div class="activity-details">
                                <div class="activity-text">
                                    <?php echo htmlspecialchars($checkin['name']); ?> checked in
                                </div>
                                <div class="activity-time">
                                    <?php echo date('M j, Y g:i A', strtotime($checkin['check_in_time'])); ?> • 
                                    Slot: <?php echo date('g:i A', strtotime($checkin['start_time'])); ?> on 
                                    <?php echo date('M j', strtotime($checkin['slot_date'])); ?>
                                </div>
                            </div>
                        </div>
                    <?php endforeach; ?>
                </div>
            <?php else: ?>
                <p>No recent check-ins.</p>
            <?php endif; ?>
            
            <h3>Quick Actions</h3>
            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 15px; margin-top: 20px;">
                <a href="generate_report.php" class="btn btn-primary" style="text-align: center;">
                    <i class="fas fa-chart-bar"></i> Generate Report
                </a>
                <a href="send_notification.php" class="btn btn-secondary" style="text-align: center;">
                    <i class="fas fa-bell"></i> Send Notification
                </a>
            </div>
        </div>
    </main>
    <!-- Include QR scanner library -->
    <script src="https://unpkg.com/html5-qrcode"></script>
    
    <script>
        // Tab navigation
        function showTab(tabName) {
            // Hide all tabs
            document.querySelectorAll('.tab-content').forEach(tab => {
                tab.classList.remove('active');
            });
            
            // Remove active class from all buttons
            document.querySelectorAll('.tab-btn').forEach(btn => {
                btn.classList.remove('active');
            });
            
            // Show selected tab
            document.getElementById(tabName + '-tab').classList.add('active');
            
            // Activate clicked button
            document.querySelectorAll('.tab-btn').forEach(btn => {
                const selected = btn.getAttribute('onclick').includes("'" + tabName + "'");
                btn.classList.toggle('active', selected);
                btn.setAttribute('aria-pressed', String(selected));
            });
            
            // Initialize scanner if showing scanner tab
            if (tabName === 'scanner') {
                initializeScanner();
            }
        }
        
        // QR Scanner
        function initializeScanner() {
            const qrReader = document.getElementById('qr-reader');
            if (!qrReader || window.scannerInitialized) return;
            
            qrReader.innerHTML = '<p>Loading scanner...</p>';
            
            try {
                const html5QrcodeScanner = new Html5QrcodeScanner(
                    "qr-reader", 
                    { 
                        fps: 10, 
                        qrbox: 250,
                        supportedScanTypes: [Html5QrcodeScanType.SCAN_TYPE_CAMERA]
                    },
                    false
                );
                
                html5QrcodeScanner.render(onScanSuccess, onScanFailure);
                window.scannerInitialized = true;
            } catch (error) {
                qrReader.innerHTML = `
                    <div style="background: #fee2e2; padding: 20px; border-radius: 8px; color: #dc2626;">
                        <i class="fas fa-exclamation-triangle"></i>
                        <p>Scanner could not be loaded. Please use manual QR input.</p>
                    </div>
                `;
            }
        }
        
        function onScanSuccess(decodedText, decodedResult) {
            console.log(`Scan result: ${decodedText}`);
            
            // Create and submit form with scanned data
            const form = document.createElement('form');
            form.method = 'POST';
            form.style.display = 'none';
            
            const input = document.createElement('input');
            input.type = 'hidden';
            input.name = 'qr_data';
            input.value = decodedText;
            
            const submit = document.createElement('input');
            submit.type = 'hidden';
            submit.name = 'scan_qr_manual';
            submit.value = '1';
            
            form.appendChild(input);
            form.appendChild(submit);
            document.body.appendChild(form);
            form.submit();
        }
        
        function onScanFailure(error) {
            // Optional: handle scan failure
            console.warn(`QR scan error: ${error}`);
        }
        
        // Delete confirmation
        document.addEventListener('DOMContentLoaded', function() {
            // Handle user delete forms
            document.querySelectorAll('.delete-user-form').forEach(form => {
                form.addEventListener('submit', function(e) {
                    const userName = this.closest('tr').querySelector('td:nth-child(2)').textContent;
                    if (!confirm(`Are you sure you want to delete user "${userName}"? This will also delete all their bookings and attendance records.`)) {
                        e.preventDefault();
                    }
                });
            });
            
            // Handle slot delete forms
            document.querySelectorAll('.delete-slot-form').forEach(form => {
                form.addEventListener('submit', function(e) {
                    const slotRow = this.closest('tr');
                    const slotDate = slotRow.querySelector('td:nth-child(1)').textContent;
                    const slotTime = slotRow.querySelector('td:nth-child(2)').textContent;
                    if (!confirm(`Are you sure you want to delete the slot on ${slotDate} at ${slotTime}? This action cannot be undone.`)) {
                        e.preventDefault();
                    }
                });
            });
            
            // Initialize scanner when page loads if on scanner tab
            if (window.location.hash === '#scanner') {
                showTab('scanner');
            }
            
            // Initialize form validation
            validateSlotForm();
        });
        
        // Client-side form validation
        function validateSlotForm() {
            const form = document.getElementById('addSlotForm');
            const validationDiv = document.getElementById('clientValidation');
            const submitBtn = document.getElementById('addSlotBtn');
            const errors = [];
            
            if (!form) return;
            
            const slotDate = form.querySelector('input[name="slot_date"]').value;
            const startTime = form.querySelector('input[name="start_time"]').value;
            const endTime = form.querySelector('input[name="end_time"]').value;
            const capacity = form.querySelector('input[name="max_capacity"]').value;
            
            // Clear previous validation
            validationDiv.style.display = 'none';
            validationDiv.innerHTML = '';
            submitBtn.disabled = false;
            
            // 1. Check if date is in past
            const selectedDate = new Date(slotDate);
            const today = new Date();
            today.setHours(0, 0, 0, 0);
            
            if (selectedDate < today) {
                errors.push('Date cannot be in the past');
            }
            
            // 2. Check time logic
            if (startTime && endTime) {
                const start = new Date(`2000-01-01T${startTime}`);
                const end = new Date(`2000-01-01T${endTime}`);
                
                if (end <= start) {
                    errors.push('End time must be after start time');
                }
                
                // Check duration
                const durationMinutes = (end - start) / (1000 * 60);
                if (durationMinutes < 30) {
                    errors.push('Minimum slot duration is 30 minutes');
                }
                if (durationMinutes > 240) {
                    errors.push('Maximum slot duration is 4 hours');
                }
            }
            
            // 3. Check capacity
            if (capacity) {
                const cap = parseInt(capacity);
                if (cap < 1) {
                    errors.push('Capacity must be at least 1');
                }
                if (cap > 100) {
                    errors.push('Maximum capacity is 100');
                }
            }
            
            // 4. Check for required fields
            if (!slotDate || !startTime || !endTime || !capacity) {
                errors.push('All fields are required');
            }
            
            // Show errors if any
            if (errors.length > 0) {
                validationDiv.style.display = 'block';
                validationDiv.innerHTML = '<strong><i class="fas fa-exclamation-triangle"></i> Validation Errors:</strong><br>' + 
                    errors.map(error => `• ${error}`).join('<br>');
                submitBtn.disabled = true;
            }
            
            return errors.length === 0;
        }
        
        // Form submission validation
        document.getElementById('addSlotForm').addEventListener('submit', function(e) {
            if (!validateSlotForm()) {
                e.preventDefault();
                return false;
            }
            return true;
        });
        
        // Auto-focus on manual QR input when scanner tab is shown
        document.addEventListener('click', function(e) {
            if (e.target.classList.contains('tab-btn') && 
                e.target.textContent.includes('QR Scanner')) {
                setTimeout(function() {
                    const qrInput = document.querySelector('input[name="qr_data"]');
                    if (qrInput) qrInput.focus();
                }, 300);
            }
        });
    </script>
</body>
</html>