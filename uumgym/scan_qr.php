<?php
// scan_qr.php - Admin QR code scanner
require_once 'includes/auth.php';

// Check if admin
if (!Auth::isLoggedIn() || !Auth::isAdmin()) {
    header('Location: index.php');
    exit;
}

require_once 'config/database.php';
$db = new Database();
$conn = $db->getConnection();

$message = '';
$user_info = null;

// Handle QR scan
if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['qr_data'])) {
    $qr_data = $_POST['qr_data'];
    
    // Parse QR data (format: UUMGYM-userId-slotId-timestamp)
    if (preg_match('/UUMGYM-(\d+)-(\d+)-(\d+)/', $qr_data, $matches)) {
        $user_id = $matches[1];
        $slot_id = $matches[2];
        
        // Get booking info
        $stmt = $conn->prepare("
            SELECT b.*, u.name, u.email, s.slot_date, s.start_time 
            FROM bookings b
            JOIN users u ON b.user_id = u.id
            JOIN slots s ON b.slot_id = s.id
            WHERE b.user_id = ? AND b.slot_id = ?
            AND b.status = 'confirmed'
        ");
        $stmt->execute([$user_id, $slot_id]);
        
        if ($stmt->rowCount() > 0) {
            $user_info = $stmt->fetch(PDO::FETCH_ASSOC);
            
            // Check if already checked in
            $check = $conn->prepare("SELECT id FROM attendance WHERE booking_id = ?");
            $check->execute([$user_info['id']]);
            
            if ($check->rowCount() == 0) {
                // Record attendance
                $stmt = $conn->prepare("INSERT INTO attendance (booking_id) VALUES (?)");
                $stmt->execute([$user_info['id']]);
                $message = "✅ Check-in successful!";
            } else {
                $message = "⚠️ Already checked in";
            }
        } else {
            $message = "❌ Invalid QR code";
        }
    } else {
        $message = "❌ Invalid QR code format";
    }
}
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>QR Code Scanner - UUM Smart Gym</title>
    <link rel="stylesheet" href="assets/css/style.css">
    <script src="https://unpkg.com/html5-qrcode"></script>
    <style>
        .scanner-container {
            max-width: 600px;
            margin: 0 auto;
            text-align: center;
        }
        #qr-reader {
            width: 100%;
            margin: 20px 0;
        }
        .scan-result {
            background: white;
            padding: 20px;
            border-radius: 10px;
            margin-top: 20px;
            box-shadow: 0 3px 10px rgba(0,0,0,0.1);
        }
        .user-info {
            text-align: left;
            padding: 15px;
            background: #f8fafc;
            border-radius: 8px;
            margin-top: 15px;
        }
    </style>
</head>
<body>
    <nav class="navbar">
        <div class="container">
            <h1>UUM Smart Gym - QR Scanner</h1>
            <div class="nav-links">
                <a href="admin.php">← Back to Admin</a>
                <a href="logout.php">Logout</a>
            </div>
        </div>
    </nav>
    
    <div class="container">
        <div class="scanner-container">
            <h2>QR Code Scanner</h2>
            
            <?php if ($message): ?>
                <div class="alert <?php echo strpos($message, '✅') !== false ? 'success' : 'info'; ?>">
                    <?php echo $message; ?>
                </div>
            <?php endif; ?>
            
            <div id="qr-reader" style="width: 100%"></div>
            
            <div class="scan-result" id="scanResult" style="display: <?php echo $user_info ? 'block' : 'none'; ?>">
                <?php if ($user_info): ?>
                    <h3>User Information</h3>
                    <div class="user-info">
                        <p><strong>Name:</strong> <?php echo $user_info['name']; ?></p>
                        <p><strong>Email:</strong> <?php echo $user_info['email']; ?></p>
                        <p><strong>Slot Date:</strong> <?php echo date('M j, Y', strtotime($user_info['slot_date'])); ?></p>
                        <p><strong>Time:</strong> <?php echo date('g:i A', strtotime($user_info['start_time'])); ?></p>
                        <p><strong>Booking ID:</strong> <?php echo $user_info['id']; ?></p>
                    </div>
                <?php endif; ?>
            </div>
            
            <form method="POST" id="qrForm" style="display: none;">
                <input type="hidden" name="qr_data" id="qrDataInput">
            </form>
        </div>
    </div>
    
    <script>
        function onScanSuccess(decodedText, decodedResult) {
            console.log(`Scan result: ${decodedText}`);
            
            // Stop scanning
            html5QrcodeScanner.clear();
            
            // Submit form
            document.getElementById('qrDataInput').value = decodedText;
            document.getElementById('qrForm').submit();
        }
        
        function onScanFailure(error) {
            // Handle scan failure
            console.warn(`QR scan error: ${error}`);
        }
        
        // Initialize scanner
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
        
        // Manual QR input (for testing)
        function manualQRInput() {
            const qrData = prompt("Enter QR code data:");
            if (qrData) {
                document.getElementById('qrDataInput').value = qrData;
                document.getElementById('qrForm').submit();
            }
        }
    </script>
    
    <div style="text-align: center; margin-top: 20px;">
        <button onclick="manualQRInput()" class="btn btn-secondary">Manual QR Input</button>
        <button onclick="location.reload()" class="btn btn-primary">Scan Another</button>
    </div>
</body>
</html>