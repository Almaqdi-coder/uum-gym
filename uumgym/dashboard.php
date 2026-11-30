<?php
require_once 'includes/auth.php';

// Check if user is logged in
if (!Auth::isLoggedIn()) {
    header('Location: login.php');
    exit;
}

// Get user info
$user_id = $_SESSION['user_id'];
$user_name = $_SESSION['name'];
$user_role = $_SESSION['role'] ?? 'user'; // Get user role from session

require_once 'includes/bookings.php';
require_once 'includes/csrf.php';
date_default_timezone_set('Asia/Kuala_Lumpur');
$db = new Database();
$conn = $db->getConnection();
$message = $_SESSION['booking_message'] ?? '';
unset($_SESSION['booking_message']);
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    try {
        if (!csrf_valid($_POST['csrf_token'] ?? null)) {
            throw new DomainException('Your session has changed. Refresh the page and try again.');
        }
        $service = new BookingService($conn);
        if (isset($_POST['book_slot'])) {
            $id = filter_var($_POST['slot_id'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
            if (!$id) { throw new DomainException('Choose a valid slot.'); }
            $message = $service->book((int) $user_id, $id);
        } elseif (isset($_POST['cancel_booking'])) {
            $id = filter_var($_POST['booking_id'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
            if (!$id) { throw new DomainException('Choose a valid booking.'); }
            $message = $service->cancel((int) $user_id, $id);
        }
    } catch (DomainException $error) {
        $message = $error->getMessage();
    } catch (Throwable $error) {
        error_log('Booking operation failed: ' . $error->getMessage());
        $message = 'Unable to update your booking. Please try again.';
    }
    $_SESSION['booking_message'] = $message;
    header('Location: dashboard.php');
    exit;
}

// Get all active future slots that haven't passed yet
$current_datetime = date('Y-m-d H:i:s');
$slots = $conn->query("
    SELECT * FROM slots 
    WHERE CONCAT(slot_date, ' ', start_time) > '$current_datetime' 
    AND is_active = 1 
    ORDER BY slot_date, start_time
")->fetchAll();

// Get user's confirmed bookings to check which slots are already booked
$user_booked_slots = $conn->prepare("
    SELECT slot_id 
    FROM bookings 
    WHERE user_id = ? AND status = 'confirmed'
");
$user_booked_slots->execute([$user_id]);
$already_booked = [];
foreach ($user_booked_slots->fetchAll() as $booked) {
    $already_booked[] = $booked['slot_id'];
}

// Get user bookings for display
$bookings = $conn->prepare("
    SELECT b.*, s.slot_date, s.start_time, s.end_time,
           TIMESTAMPDIFF(MINUTE, NOW(), CONCAT(s.slot_date, ' ', s.start_time)) as minutes_until_start
    FROM bookings b 
    JOIN slots s ON b.slot_id = s.id 
    WHERE b.user_id = ? 
    ORDER BY s.slot_date DESC, s.start_time DESC
");
$bookings->execute([$user_id]);
$user_bookings = $bookings->fetchAll();
$upcoming_bookings = array_values(array_filter($user_bookings, static function ($booking) {
    return $booking['status'] === 'confirmed' && strtotime($booking['slot_date'] . ' ' . $booking['start_time']) > time();
}));
usort($upcoming_bookings, static fn($a, $b) => strcmp($a['slot_date'] . $a['start_time'], $b['slot_date'] . $b['start_time']));
$next_booking = $upcoming_bookings[0] ?? null;
$open_slots = count(array_filter($slots, static fn($slot) => $slot['current_bookings'] < $slot['max_capacity']));
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Dashboard - UUM Smart Gym</title>
    <link rel="stylesheet" href="assets/style.css">
    <style>
        /* QR Code Modal Styles */
        .qr-code {
            width: 100px;
            height: 100px;
            border: 2px solid #ddd;
            border-radius: 8px;
            padding: 5px;
            background: white;
            box-shadow: 0 2px 5px rgba(0,0,0,0.1);
            cursor: pointer;
            transition: transform 0.3s ease;
        }
        
        .qr-code:hover {
            transform: scale(1.1);
            box-shadow: 0 5px 15px rgba(0,0,0,0.2);
        }
        
        .modal {
            display: none;
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            background: rgba(0,0,0,0.8);
            z-index: 1000;
            align-items: center;
            justify-content: center;
        }
        
        .modal-content {
            background: white;
            padding: 30px;
            border-radius: 15px;
            text-align: center;
            max-width: 400px;
            width: 90%;
            box-shadow: 0 10px 30px rgba(0,0,0,0.3);
            position: relative;
        }
        
        .close-modal {
            position: absolute;
            top: 15px;
            right: 15px;
            background: #ef4444;
            color: white;
            border: none;
            width: 30px;
            height: 30px;
            border-radius: 50%;
            cursor: pointer;
            font-size: 18px;
            display: flex;
            align-items: center;
            justify-content: center;
        }
        
        .close-modal:hover {
            background: #dc2626;
        }
        
        .badge {
            display: inline-block;
            padding: 5px 10px;
            border-radius: 20px;
            font-size: 12px;
            font-weight: 500;
            background: #e5e7eb;
            color: #374151;
        }
        
        .badge-success {
            background: #dcfce7;
            color: #16a34a;
        }
        
        .badge-cancelled {
            background: #fee2e2;
            color: #dc2626;
        }
        
        .badge-upcoming {
            background: #dbeafe;
            color: #1d4ed8;
        }
        
        .badge-past {
            background: #f3f4f6;
            color: #6b7280;
        }
        
        .capacity-bar {
            height: 10px;
            background: #e5e7eb;
            border-radius: 5px;
            margin: 10px 0;
            overflow: hidden;
        }
        
        .slot-card {
            position: relative;
        }
        
        .slot-card h3 {
            margin-bottom: 10px;
            color: #1f2937;
        }
        
        .action-buttons {
            display: flex;
            gap: 10px;
            margin-top: 15px;
        }
        
        .btn-small {
            padding: 5px 10px;
            font-size: 14px;
        }
        
        .btn-danger {
            background: #ef4444;
            color: white;
            border: none;
            padding: 5px 10px;
            border-radius: 4px;
            cursor: pointer;
            font-size: 14px;
        }
        
        .btn-danger:hover:not(:disabled) {
            background: #dc2626;
        }
        
        .btn-danger:disabled {
            background: #9ca3af;
            cursor: not-allowed;
        }
        
        .btn-already-booked {
            background: #6b7280;
            color: white;
            border: none;
            padding: 10px 15px;
            border-radius: 4px;
            cursor: not-allowed;
            opacity: 0.7;
        }
        
        .already-booked-label {
            display: inline-block;
            background: #3b82f6;
            color: white;
            padding: 3px 8px;
            border-radius: 12px;
            font-size: 12px;
            margin-bottom: 10px;
        }
        
        /* Admin Dashboard Button */
        .admin-dashboard-btn {
            position: absolute;
            top: 20px;
            right: 150px;
            background: #8b5cf6;
            color: white;
            padding: 8px 16px;
            border-radius: 4px;
            text-decoration: none;
            font-weight: 500;
            transition: background 0.3s ease;
            box-shadow: 0 2px 5px rgba(0,0,0,0.2);
            z-index: 10;
        }
        
        .admin-dashboard-btn:hover {
            background: #7c3aed;
            transform: translateY(-2px);
            box-shadow: 0 4px 8px rgba(0,0,0,0.3);
        }
        
        .admin-dashboard-btn i {
            margin-right: 5px;
        }
        
        /* Cancel confirmation modal */
        .cancel-modal {
            display: none;
        }
        
        .cancel-modal .modal-content {
            max-width: 500px;
        }
        
        .cancel-info {
            background: #fef2f2;
            border: 1px solid #fecaca;
            border-radius: 8px;
            padding: 15px;
            margin: 15px 0;
            text-align: left;
        }
        
        .cancel-info p {
            margin: 5px 0;
        }
        
        .modal-actions {
            display: flex;
            gap: 10px;
            justify-content: center;
            margin-top: 20px;
        }
        
        /* Time remaining warning */
        .time-warning {
            color: #dc2626;
            font-size: 12px;
            margin-top: 5px;
            font-weight: 500;
        }
        
        /* Print styles */
        @media print {
            .navbar, .btn, .close-modal {
                display: none !important;
            }
        }
        
        /* Responsive styles */
        @media (max-width: 768px) {
            .slots-grid {
                grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
            }
            
            .table {
                display: block;
                overflow-x: auto;
            }
            
            .action-buttons {
                flex-direction: column;
            }
            
            .admin-dashboard-btn {
                position: relative;
                top: 0;
                right: 0;
                display: inline-block;
                margin: 10px;
                text-align: center;
            }
        }
    </style>
<link rel="stylesheet" href="assets/workspace.css?v=20261104-2">
</head>
<body class="workspace student-workspace">
<a class="skip-link" href="#main-content">Skip to content</a>
    <nav class="navbar">
        <div class="container">
            <a class="brand" href="dashboard.php"><span class="brand-mark">U</span><span>UUM <strong>Smart Gym</strong><small>CAMPUS FITNESS</small></span></a>
            <div class="nav-links">
                <a href="index.php">Home</a>
                <span>Welcome, <?php echo htmlspecialchars($user_name); ?></span>
                <a href="dashboard.php">Dashboard</a>
                <?php if ($user_role === 'admin'): ?>
                    <a href="admin.php" class="admin-view-link">
                        <i class="fas fa-user-shield"></i> Admin Panel
                    </a>
                <?php endif; ?>
                <a href="logout.php">Logout</a>
            </div>
        </div>
    </nav>
    
    
    
    <main class="container main-content" id="main-content">
        <?php if ($message): ?>
            <div class="alert info"><?php echo htmlspecialchars($message); ?></div>
        <?php endif; ?>
        
        <header class="page-heading"><div><p class="eyebrow">YOUR FITNESS, YOUR SCHEDULE</p><h1>Make time for yourself.</h1><p>Plan your next session and keep your campus routine moving.</p></div><span class="date-chip"><?php echo date('D, j M Y'); ?></span></header>
        <section class="overview-grid" aria-label="Your gym overview">
            <article class="next-session"><p class="eyebrow">NEXT SESSION</p>
            <?php if ($next_booking): ?><h2><?php echo date('l, j M', strtotime($next_booking['slot_date'])); ?></h2><p><?php echo date('g:i A', strtotime($next_booking['start_time'])); ?> &ndash; <?php echo date('g:i A', strtotime($next_booking['end_time'])); ?></p><a href="#my-bookings" class="text-link">View your entry pass &rarr;</a>
            <?php else: ?><h2>Your next chapter starts here.</h2><p>Reserve a session below to get started.</p><a href="#sessions" class="text-link">Explore sessions &rarr;</a><?php endif; ?></article>
            <article class="metric"><span>Upcoming bookings</span><strong><?php echo count($upcoming_bookings); ?></strong><small>Sessions in your schedule</small></article>
            <article class="metric"><span>Sessions with space</span><strong><?php echo $open_slots; ?></strong><small>Available to the campus community</small></article>
        </section>
        <section id="sessions" aria-labelledby="sessions-title"><div class="section-heading"><div><p class="eyebrow">FIND YOUR NEXT SESSION</p><h2 id="sessions-title">Gym schedule</h2></div><p>Cancel at least one hour before your session.</p></div>
        <form class="schedule-filters" onsubmit="return false" aria-label="Filter sessions"><label for="session-date">Session date<input type="date" id="session-date"></label><label class="checkbox-filter"><input type="checkbox" id="available-only"> Available spaces only</label><button type="button" id="reset-filters" class="btn btn-secondary">Reset filters</button><span id="session-count" role="status" aria-live="polite"></span></form>
        <div class="slots-grid">
            <?php foreach ($slots as $slot): 
                $available = max(0, $slot['max_capacity'] - $slot['current_bookings']);
                $percentage = min(100, ($slot['current_bookings'] / max(1, $slot['max_capacity'])) * 100);
                $is_already_booked = in_array($slot['id'], $already_booked);
            ?>
                <div class="slot-card" data-session-date="<?php echo htmlspecialchars($slot['slot_date'], ENT_QUOTES, 'UTF-8'); ?>" data-available="<?php echo $available; ?>">
                    <h3><?php echo date('D, M j', strtotime($slot['slot_date'])); ?></h3>
                    <p>⏰ <?php echo date('g:i A', strtotime($slot['start_time'])); ?> - <?php echo date('g:i A', strtotime($slot['end_time'])); ?></p>
                    <p>🎫 Available: <?php echo $available; ?>/<?php echo $slot['max_capacity']; ?></p>
                    
                    <?php if ($is_already_booked): ?>
                        <span class="already-booked-label">Already Booked</span>
                    <?php endif; ?>
                    
                    <div class="capacity-bar">
                        <div style="height: 100%; width: <?php echo $percentage; ?>%; 
                              background: <?php echo $percentage > 80 ? '#ef4444' : ($percentage > 50 ? '#f59e0b' : '#10b981'); ?>; 
                              border-radius: 5px;"></div>
                    </div>
                    
                    <?php if ($available > 0 && !$is_already_booked): ?>
                        <form method="POST" style="margin-top: 10px;">
                            <input type="hidden" name="csrf_token" value="<?php echo htmlspecialchars(csrf_token(), ENT_QUOTES, 'UTF-8'); ?>">
                            <input type="hidden" name="slot_id" value="<?php echo $slot['id']; ?>">
                            <button type="submit" name="book_slot" class="btn btn-primary">Book Slot</button>
                        </form>
                    <?php elseif ($is_already_booked): ?>
                        <button class="btn-already-booked" disabled>Already Booked</button>
                    <?php else: ?>
                        <button class="btn btn-secondary" disabled>Fully Booked</button>
                    <?php endif; ?>
                </div>
            <?php endforeach; ?>
        </div>
        
        <div id="session-empty" class="empty-state" hidden><h3>No sessions match your filters.</h3><p>Try another date or reset your filters.</p></div></section>
        <section id="my-bookings" aria-labelledby="bookings-title"><div class="section-heading"><div><p class="eyebrow">YOUR ACTIVITY</p><h2 id="bookings-title">My bookings</h2></div><span>All your reservations in one place</span></div>
        <?php if (count($user_bookings) > 0): ?>
            <div class="table-scroll" role="region" aria-label="Your booking history" tabindex="0"><table class="table">
                <tr>
                    <th>Date</th>
                    <th>Time</th>
                    <th>QR Code</th>
                    <th>Status</th>
                    <th>Time Remaining</th>
                    <th>Actions</th>
                </tr>
                <?php foreach ($user_bookings as $booking): 
                    $is_upcoming = $booking['status'] == 'confirmed' && strtotime($booking['slot_date'] . ' ' . $booking['start_time']) > time();
                    $can_cancel = $is_upcoming && strtotime($booking['slot_date'] . ' ' . $booking['start_time']) - time() >= 3600;
                    $status_class = '';
                    
                    switch($booking['status']) {
                        case 'confirmed':
                            $status_class = $is_upcoming ? 'badge-upcoming' : 'badge-past';
                            break;
                        case 'cancelled':
                            $status_class = 'badge-cancelled';
                            break;
                        default:
                            $status_class = 'badge';
                    }
                ?>
                    <tr>
                        <td><?php echo date('M j, Y', strtotime($booking['slot_date'])); ?></td>
                        <td><?php echo date('g:i A', strtotime($booking['start_time'])); ?></td>
                        <td>
                            <?php if ($booking['qr_code'] && $booking['status'] == 'confirmed'): ?>
                                <img src="generate_qr.php?data=<?php echo urlencode('UUMGYM-' . $user_id . '-' . $booking['slot_id'] . '-' . time()); ?>&size=100" 
                                     alt="QR Code" class="qr-code"
                                     onclick="showQRModal('generate_qr.php?data=<?php echo urlencode('UUMGYM-' . $user_id . '-' . $booking['slot_id'] . '-' . time()); ?>&size=300', '<?php echo date('M j, Y', strtotime($booking['slot_date'])); ?>')">
                            <?php else: ?>
                                <span class="badge">N/A</span>
                            <?php endif; ?>
                        </td>
                        <td><span class="badge <?php echo $status_class; ?>"><?php echo ucfirst($booking['status']); ?></span></td>
                        <td>
                            <?php if ($booking['status'] == 'confirmed'): ?>
                                <?php 
                                $slot_time = strtotime($booking['slot_date'] . ' ' . $booking['start_time']);
                                $current_time = time();
                                
                                if ($slot_time > $current_time) {
                                    $diff = $slot_time - $current_time;
                                    $hours = floor($diff / 3600);
                                    $minutes = floor(($diff % 3600) / 60);
                                    
                                    if ($hours > 0) {
                                        echo $hours . "h " . $minutes . "m";
                                    } else {
                                        echo $minutes . "m";
                                    }
                                } else {
                                    echo "Passed";
                                }
                                ?>
                            <?php else: ?>
                                -
                            <?php endif; ?>
                        </td>
                        <td>
                            <?php if ($booking['status'] == 'confirmed' && $is_upcoming): ?>
                                <div class="action-buttons">
                                    <?php if ($booking['qr_code']): ?>
                                        <button class="btn btn-small btn-primary" 
                                                onclick="showQRModal('generate_qr.php?data=<?php echo urlencode('UUMGYM-' . $user_id . '-' . $booking['slot_id'] . '-' . time()); ?>&size=300', '<?php echo date('M j, Y', strtotime($booking['slot_date'])); ?>')">
                                            View QR
                                        </button>
                                    <?php endif; ?>
                                    
                                    <?php if ($can_cancel): ?>
                                        <button class="btn-small btn-danger" 
                                                onclick="showCancelModal(<?php echo $booking['id']; ?>, '<?php echo date('M j, Y, g:i A', strtotime($booking['slot_date'] . ' ' . $booking['start_time'])); ?>')">
                                            Cancel
                                        </button>
                                    <?php else: ?>
                                        <button class="btn-small btn-danger" disabled title="Cannot cancel within 1 hour of slot time">
                                            Cancel
                                        </button>
                                    <?php endif; ?>
                                </div>
                            <?php elseif ($booking['status'] == 'cancelled'): ?>
                                <span class="badge badge-cancelled">Cancelled</span>
                            <?php else: ?>
                                <span class="badge badge-past">Completed</span>
                            <?php endif; ?>
                        </td>
                    </tr>
                <?php endforeach; ?>
            </table></div>
        <?php else: ?>
            <div class="empty-state"><h3>A fresh start.</h3><p>Your reservations will appear here after you book a session.</p><a href="#sessions" class="text-link">Find a session &rarr;</a></div>
        <?php endif; ?>
    </section></main>
    
    <script src="assets/workspace.js" defer></script>
    <!-- QR Code Modal -->
    <div id="qrModal" class="modal">
        <div class="modal-content">
            <button class="close-modal" onclick="closeModal()">×</button>
            <h3>UUM Gym Entry QR Code</h3>
            <div id="modalQrContainer">
                <!-- QR code will be inserted here -->
            </div>
            <p id="slotDateInfo" style="margin: 15px 0; font-weight: 500;"></p>
            <p><strong>User:</strong> <?php echo htmlspecialchars($user_name); ?></p>
            <p><strong>Valid for:</strong> <span id="validDate"></span></p>
            
            <div class="action-buttons" style="justify-content: center; margin-top: 20px;">
                <button class="btn btn-primary" onclick="printQRCode()">
                    <i class="fas fa-print"></i> Print QR Code
                </button>
                <button class="btn btn-secondary" onclick="closeModal()">
                    <i class="fas fa-times"></i> Close
                </button>
            </div>
        </div>
    </div>
    
    <!-- Cancel Booking Modal -->
    <div id="cancelModal" class="modal cancel-modal">
        <div class="modal-content">
            <button class="close-modal" onclick="closeCancelModal()">×</button>
            <h3 style="color: #dc2626;">Cancel Booking</h3>
            
            <div class="cancel-info">
                <p><strong>⚠️ Are you sure you want to cancel this booking?</strong></p>
                <p id="cancelSlotInfo"></p>
                <p><strong>Note:</strong> You cannot cancel bookings within 1 hour of the slot time.</p>
                <p class="time-warning">This action cannot be undone.</p>
            </div>
            
            <form id="cancelForm" method="POST" style="display: none;">
                            <input type="hidden" name="csrf_token" value="<?php echo htmlspecialchars(csrf_token(), ENT_QUOTES, 'UTF-8'); ?>">
                <input type="hidden" name="booking_id" id="cancelBookingId">
                <input type="hidden" name="cancel_booking" value="1">
            </form>
            
            <div class="modal-actions">
                <button type="button" class="btn btn-danger" onclick="confirmCancel()">
                    <i class="fas fa-trash-alt"></i> Confirm Cancel
                </button>
                <button type="button" class="btn btn-secondary" onclick="closeCancelModal()">
                    <i class="fas fa-times"></i> Keep Booking
                </button>
            </div>
        </div>
    </div>
    
    <!-- Font Awesome for icons -->
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">
    
    <script>
        // Show QR code in modal
        function showQRModal(qrPath, slotDate) {
            const modal = document.getElementById('qrModal');
            const container = document.getElementById('modalQrContainer');
            const dateInfo = document.getElementById('slotDateInfo');
            const validDate = document.getElementById('validDate');
            
            container.innerHTML = `<img src="${qrPath}" alt="QR Code" style="width: 250px; height: 250px; border: 2px solid #ddd; border-radius: 8px; padding: 10px;">`;
            dateInfo.textContent = `Booking Date: ${slotDate}`;
            validDate.textContent = slotDate;
            
            modal.style.display = 'flex';
        }
        
        // Close QR modal
        function closeModal() {
            document.getElementById('qrModal').style.display = 'none';
        }
        
        // Show cancel modal
        function showCancelModal(bookingId, slotDateTime) {
            const modal = document.getElementById('cancelModal');
            const slotInfo = document.getElementById('cancelSlotInfo');
            const bookingIdInput = document.getElementById('cancelBookingId');
            
            slotInfo.textContent = `Slot Time: ${slotDateTime}`;
            bookingIdInput.value = bookingId;
            
            modal.style.display = 'flex';
        }
        
        // Close cancel modal
        function closeCancelModal() {
            document.getElementById('cancelModal').style.display = 'none';
        }
        
        // Confirm cancellation
        function confirmCancel() {
            document.getElementById('cancelForm').submit();
        }
        
        // Download QR code
        function downloadQR(qrPath, filename) {
            if (!qrPath) {
                alert('QR code not available');
                return;
            }
            
            const link = document.createElement('a');
            link.href = qrPath;
            link.download = filename + '.png';
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            
            alert('QR code download started!');
        }
        
        // Print QR code
        function printQRCode() {
            const modal = document.getElementById('qrModal');
            const qrImg = document.querySelector('#modalQrContainer img');
            const slotDate = document.getElementById('validDate').textContent;
            const userName = '<?php echo htmlspecialchars($user_name); ?>';
            
            if (!qrImg) {
                alert('No QR code to print');
                return;
            }
            
            const printWindow = window.open('', '_blank', 'width=800,height=600');
            
            printWindow.document.write(`
                <!DOCTYPE html>
                <html>
                <head>
                    <title>UUM Gym QR Code - Print</title>
                    <style>
                        body { 
                            font-family: Arial, sans-serif; 
                            text-align: center; 
                            padding: 40px; 
                            background: white;
                        }
                        .print-container {
                            max-width: 500px;
                            margin: 0 auto;
                            border: 2px solid #333;
                            padding: 30px;
                            border-radius: 10px;
                        }
                        h1 { 
                            color: #2563eb; 
                            margin-bottom: 20px;
                            font-size: 24px;
                        }
                        .qr-container {
                            margin: 20px 0;
                            padding: 20px;
                            background: #f8fafc;
                            border-radius: 8px;
                        }
                        .qr-code-print {
                            width: 300px;
                            height: 300px;
                            margin: 0 auto;
                        }
                        .info-box {
                            text-align: left;
                            background: #f1f5f9;
                            padding: 15px;
                            border-radius: 8px;
                            margin-top: 20px;
                        }
                        .info-item {
                            margin: 8px 0;
                            font-size: 14px;
                        }
                        .footer {
                            margin-top: 30px;
                            font-size: 12px;
                            color: #64748b;
                            border-top: 1px solid #e2e8f0;
                            padding-top: 15px;
                        }
                        @media print {
                            button { display: none; }
                            .no-print { display: none; }
                        }
                    </style>
                </head>
                <body>
                    <div class="print-container">
                        <h1>UUM Smart Gym Entry Pass</h1>
                        <div class="qr-container">
                            <img src="${qrImg.src}" alt="QR Code" class="qr-code-print">
                        </div>
                        
                        <div class="info-box">
                            <div class="info-item"><strong>User Name:</strong> ${userName}</div>
                            <div class="info-item"><strong>Valid Date:</strong> ${slotDate}</div>
                            <div class="info-item"><strong>Booking ID:</strong> ${qrImg.src.split('-').pop().split('&')[0]}</div>
                            <div class="info-item"><strong>Generated:</strong> ${new Date().toLocaleDateString()}</div>
                        </div>
                        
                        <div class="footer">
                            <p>Present this QR code at the gym entrance for check-in.</p>
                            <p>UUM Smart Gym System - ${new Date().getFullYear()}</p>
                        </div>
                        
                        <div class="no-print" style="margin-top: 30px;">
                            <button onclick="window.print()" style="padding: 10px 20px; background: #2563eb; color: white; border: none; border-radius: 5px; cursor: pointer;">
                                Print Now
                            </button>
                            <button onclick="window.close()" style="padding: 10px 20px; background: #64748b; color: white; border: none; border-radius: 5px; cursor: pointer; margin-left: 10px;">
                                Close
                            </button>
                        </div>
                    </div>
                </body>
                </html>
            `);
            
            printWindow.document.close();
        }
        
        // Close modals on ESC key
        document.addEventListener('keydown', function(e) {
            if (e.key === 'Escape') {
                closeModal();
                closeCancelModal();
            }
        });
        
        // Close modals when clicking outside
        document.getElementById('qrModal').addEventListener('click', function(e) {
            if (e.target === this) closeModal();
        });
        
        document.getElementById('cancelModal').addEventListener('click', function(e) {
            if (e.target === this) closeCancelModal();
        });
        
        // Show booking success message with QR code if mentioned
        <?php if (strpos($message, 'QR Code:') !== false): ?>
        window.addEventListener('load', function() {
            const qrCodeMatch = "<?php echo $message; ?>".match(/QR Code: (QR_[^ ]+)/);
            if (qrCodeMatch) {
                alert("Booking successful! Your QR code has been generated.\nClick on the QR image in your bookings to view it.");
            }
        });
        <?php endif; ?>
        
        // Auto-refresh page every 60 seconds to update time remaining
        setTimeout(function() {
            location.reload();
        }, 60000);
    </script>
</body>
</html>