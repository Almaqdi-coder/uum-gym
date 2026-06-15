<?php
require_once 'includes/auth.php';

// Check if admin
if (!Auth::isLoggedIn() || !Auth::isAdmin()) {
    header('Location: index.php');
    exit;
}

require_once 'config/database.php';
$db = new Database();
$conn = $db->getConnection();

// Default date range (last 30 days)
$start_date = $_GET['start_date'] ?? date('Y-m-d', strtotime('-30 days'));
$end_date = $_GET['end_date'] ?? date('Y-m-d');
$report_type = $_GET['type'] ?? 'attendance';

// Handle report generation
if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['generate_pdf'])) {
    require_once 'generate_pdf.php';
    exit;
}

// Get report data based on type
$report_data = [];
$report_title = '';
$chart_data = [];

switch ($report_type) {
    case 'attendance':
        $report_title = 'Attendance Report';
        // Daily attendance for the period
        $stmt = $conn->prepare("
            SELECT DATE(a.check_in_time) as date, 
                   COUNT(DISTINCT a.id) as attendance_count,
                   COUNT(DISTINCT u.id) as unique_users
            FROM attendance a
            JOIN bookings b ON a.booking_id = b.id
            JOIN users u ON b.user_id = u.id
            WHERE DATE(a.check_in_time) BETWEEN ? AND ?
            GROUP BY DATE(a.check_in_time)
            ORDER BY date
        ");
        $stmt->execute([$start_date, $end_date]);
        $report_data = $stmt->fetchAll(PDO::FETCH_ASSOC);
        
        // Prepare chart data
        $chart_labels = [];
        $chart_attendance = [];
        foreach ($report_data as $row) {
            $chart_labels[] = date('M j', strtotime($row['date']));
            $chart_attendance[] = $row['attendance_count'];
        }
        $chart_data = [
            'labels' => $chart_labels,
            'datasets' => [
                [
                    'label' => 'Daily Attendance',
                    'data' => $chart_attendance,
                    'backgroundColor' => '#3b82f6',
                    'borderColor' => '#1d4ed8',
                    'borderWidth' => 2
                ]
            ]
        ];
        break;
        
    case 'usage':
        $report_title = 'Gym Usage Report';
        // Slot usage statistics
        $stmt = $conn->prepare("
            SELECT s.slot_date,
                   s.start_time,
                   s.end_time,
                   s.max_capacity,
                   s.current_bookings,
                   ROUND((s.current_bookings * 100.0 / s.max_capacity), 1) as usage_percentage
            FROM slots s
            WHERE s.slot_date BETWEEN ? AND ?
            AND s.is_active = 1
            ORDER BY s.slot_date, s.start_time
        ");
        $stmt->execute([$start_date, $end_date]);
        $report_data = $stmt->fetchAll(PDO::FETCH_ASSOC);
        
        // Calculate peak hours
        $hourly_usage = [];
        foreach ($report_data as $slot) {
            $hour = date('H', strtotime($slot['start_time']));
            if (!isset($hourly_usage[$hour])) {
                $hourly_usage[$hour] = ['total_capacity' => 0, 'total_booked' => 0];
            }
            $hourly_usage[$hour]['total_capacity'] += $slot['max_capacity'];
            $hourly_usage[$hour]['total_booked'] += $slot['current_bookings'];
        }
        
        // Prepare chart data for hourly usage
        $chart_labels = [];
        $chart_usage = [];
        ksort($hourly_usage);
        foreach ($hourly_usage as $hour => $data) {
            $chart_labels[] = $hour . ':00';
            $percentage = $data['total_capacity'] > 0 ? 
                         ($data['total_booked'] / $data['total_capacity']) * 100 : 0;
            $chart_usage[] = round($percentage, 1);
        }
        $chart_data = [
            'labels' => $chart_labels,
            'datasets' => [
                [
                    'label' => 'Usage Percentage (%)',
                    'data' => $chart_usage,
                    'backgroundColor' => '#10b981',
                    'borderColor' => '#059669',
                    'borderWidth' => 2
                ]
            ]
        ];
        break;
        
    case 'users':
        $report_title = 'User Statistics Report';
        // User statistics
        $stmt = $conn->prepare("
            SELECT 
                role,
                COUNT(*) as count,
                COUNT(CASE WHEN DATE(created_at) BETWEEN ? AND ? THEN 1 END) as new_users
            FROM users
            GROUP BY role
        ");
        $stmt->execute([$start_date, $end_date]);
        $report_data = $stmt->fetchAll(PDO::FETCH_ASSOC);
        
        // User activity
        $activity_stmt = $conn->prepare("
            SELECT u.role,
                   COUNT(DISTINCT b.id) as total_bookings,
                   COUNT(DISTINCT a.id) as total_checkins
            FROM users u
            LEFT JOIN bookings b ON u.id = b.user_id AND b.status = 'confirmed'
            LEFT JOIN attendance a ON b.id = a.booking_id
            GROUP BY u.role
        ");
        $activity_stmt->execute();
        $user_activity = $activity_stmt->fetchAll(PDO::FETCH_ASSOC);
        
        // Prepare chart data for user roles
        $chart_labels = [];
        $chart_counts = [];
        $chart_colors = [];
        foreach ($report_data as $row) {
            $chart_labels[] = ucfirst($row['role']);
            $chart_counts[] = $row['count'];
            $chart_colors[] = $row['role'] === 'admin' ? '#ef4444' : 
                             ($row['role'] === 'staff' ? '#f59e0b' : '#3b82f6');
        }
        $chart_data = [
            'labels' => $chart_labels,
            'datasets' => [
                [
                    'label' => 'Users by Role',
                    'data' => $chart_counts,
                    'backgroundColor' => $chart_colors,
                    'borderWidth' => 1
                ]
            ]
        ];
        break;
        
    case 'revenue':
        $report_title = 'Revenue Report (If applicable)';
        // This would include payment data if you add a payment system
        $report_data = [['note' => 'Revenue tracking not implemented yet']];
        break;
}

// Get summary statistics
$summary_stmt = $conn->prepare("
    SELECT 
        (SELECT COUNT(*) FROM users WHERE DATE(created_at) BETWEEN ? AND ?) as new_users,
        (SELECT COUNT(*) FROM bookings WHERE status = 'confirmed' 
         AND booking_time BETWEEN ? AND ?) as new_bookings,
        (SELECT COUNT(*) FROM attendance 
         WHERE check_in_time BETWEEN ? AND ?) as total_checkins,
        (SELECT COUNT(DISTINCT user_id) FROM bookings 
         WHERE booking_time BETWEEN ? AND ?) as active_users
");
$summary_stmt->execute([
    $start_date . ' 00:00:00', $end_date . ' 23:59:59',
    $start_date . ' 00:00:00', $end_date . ' 23:59:59',
    $start_date . ' 00:00:00', $end_date . ' 23:59:59',
    $start_date . ' 00:00:00', $end_date . ' 23:59:59'
]);
$summary = $summary_stmt->fetch(PDO::FETCH_ASSOC);

// Get top users by attendance
$top_users_stmt = $conn->prepare("
    SELECT u.name, u.email, u.role,
           COUNT(a.id) as checkin_count
    FROM users u
    JOIN bookings b ON u.id = b.user_id
    JOIN attendance a ON b.id = a.booking_id
    WHERE a.check_in_time BETWEEN ? AND ?
    GROUP BY u.id
    ORDER BY checkin_count DESC
    LIMIT 10
");
$top_users_stmt->execute([$start_date . ' 00:00:00', $end_date . ' 23:59:59']);
$top_users = $top_users_stmt->fetchAll(PDO::FETCH_ASSOC);

// Get popular slots
$popular_slots_stmt = $conn->prepare("
    SELECT s.slot_date, s.start_time, s.end_time,
           COUNT(b.id) as booking_count,
           AVG(s.current_bookings * 100.0 / s.max_capacity) as avg_utilization
    FROM slots s
    JOIN bookings b ON s.id = b.slot_id
    WHERE s.slot_date BETWEEN ? AND ?
    AND b.status = 'confirmed'
    GROUP BY s.id
    ORDER BY booking_count DESC
    LIMIT 10
");
$popular_slots_stmt->execute([$start_date, $end_date]);
$popular_slots = $popular_slots_stmt->fetchAll(PDO::FETCH_ASSOC);
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Generate Reports - UUM Smart Gym</title>
    <link rel="stylesheet" href="assets/style.css">
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">
    <script src="https://cdn.jsdelivr.net/npm/chart.js"></script>
    <style>
        .report-container {
            max-width: 1200px;
            margin: 0 auto;
        }
        
        .report-filters {
            background: white;
            padding: 25px;
            border-radius: 10px;
            margin-bottom: 30px;
            box-shadow: 0 3px 10px rgba(0,0,0,0.1);
        }
        
        .filter-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
            gap: 15px;
            margin-bottom: 20px;
        }
        
        .report-type-buttons {
            display: flex;
            gap: 10px;
            flex-wrap: wrap;
            margin-top: 15px;
        }
        
        .type-btn {
            padding: 10px 20px;
            background: #f3f4f6;
            border: 2px solid transparent;
            border-radius: 5px;
            cursor: pointer;
            font-weight: 500;
            transition: all 0.3s ease;
        }
        
        .type-btn.active {
            background: #2563eb;
            color: white;
            border-color: #2563eb;
        }
        
        .type-btn:hover:not(.active) {
            background: #e5e7eb;
        }
        
        .report-summary {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
            gap: 20px;
            margin: 30px 0;
        }
        
        .summary-card {
            background: white;
            padding: 25px;
            border-radius: 10px;
            text-align: center;
            box-shadow: 0 3px 10px rgba(0,0,0,0.1);
        }
        
        .summary-card h3 {
            font-size: 32px;
            color: #2563eb;
            margin-bottom: 10px;
        }
        
        .chart-container {
            background: white;
            padding: 25px;
            border-radius: 10px;
            margin: 30px 0;
            box-shadow: 0 3px 10px rgba(0,0,0,0.1);
        }
        
        .data-table {
            width: 100%;
            border-collapse: collapse;
            background: white;
            border-radius: 8px;
            overflow: hidden;
            box-shadow: 0 3px 10px rgba(0,0,0,0.1);
            margin: 30px 0;
        }
        
        .data-table th {
            background: #f8fafc;
            padding: 15px;
            text-align: left;
            font-weight: 600;
            color: #374151;
            border-bottom: 2px solid #e5e7eb;
        }
        
        .data-table td {
            padding: 12px 15px;
            border-bottom: 1px solid #e5e7eb;
        }
        
        .data-table tr:hover {
            background: #f9fafb;
        }
        
        .export-options {
            display: flex;
            gap: 15px;
            margin: 30px 0;
            flex-wrap: wrap;
        }
        
        .export-btn {
            padding: 12px 25px;
            border-radius: 8px;
            text-decoration: none;
            display: inline-flex;
            align-items: center;
            gap: 10px;
            font-weight: 500;
            transition: all 0.3s ease;
        }
        
        .export-pdf {
            background: #ef4444;
            color: white;
            border: 2px solid #ef4444;
        }
        
        .export-excel {
            background: #10b981;
            color: white;
            border: 2px solid #10b981;
        }
        
        .export-csv {
            background: #3b82f6;
            color: white;
            border: 2px solid #3b82f6;
        }
        
        .export-btn:hover {
            transform: translateY(-2px);
            box-shadow: 0 5px 15px rgba(0,0,0,0.2);
        }
        
        .insights-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
            gap: 20px;
            margin: 30px 0;
        }
        
        .insight-card {
            background: white;
            padding: 20px;
            border-radius: 10px;
            box-shadow: 0 3px 10px rgba(0,0,0,0.1);
        }
        
        .insight-card h4 {
            color: #1f2937;
            margin-bottom: 15px;
            padding-bottom: 10px;
            border-bottom: 2px solid #e5e7eb;
        }
        
        .highlight {
            background: linear-gradient(120deg, #dbeafe 0%, #dbeafe 100%);
            padding: 20px;
            border-radius: 8px;
            margin: 20px 0;
            border-left: 4px solid #2563eb;
        }
        
        .date-range-info {
            background: #f0f9ff;
            padding: 15px;
            border-radius: 8px;
            margin: 20px 0;
            border-left: 4px solid #0ea5e9;
        }
        
        @media print {
            .no-print {
                display: none !important;
            }
            
            .report-filters, .export-options {
                display: none !important;
            }
            
            body {
                background: white !important;
                color: black !important;
            }
            
            .chart-container {
                page-break-inside: avoid;
            }
        }
    </style>
</head>
<body>
    <nav class="navbar">
        <div class="container">
            <h1>UUM Smart Gym - Reports</h1>
            <div class="nav-links">
                <a href="admin.php"><i class="fas fa-arrow-left"></i> Back to Admin</a>
                <a href="logout.php">Logout</a>
            </div>
        </div>
    </nav>
    
    <div class="container report-container">
        <div class="date-range-info">
            <h3><i class="fas fa-calendar-alt"></i> Reporting Period</h3>
            <p><strong>From:</strong> <?php echo date('F j, Y', strtotime($start_date)); ?> 
               <strong>To:</strong> <?php echo date('F j, Y', strtotime($end_date)); ?>
               (<?php echo floor((strtotime($end_date) - strtotime($start_date)) / (60 * 60 * 24)); ?> days)</p>
        </div>
        
        <div class="report-filters no-print">
            <h3><i class="fas fa-filter"></i> Report Filters</h3>
            
            <form method="GET" action="">
                <div class="filter-grid">
                    <div>
                        <label>Start Date</label>
                        <input type="date" name="start_date" value="<?php echo $start_date; ?>" 
                               class="form-control" required>
                    </div>
                    <div>
                        <label>End Date</label>
                        <input type="date" name="end_date" value="<?php echo $end_date; ?>" 
                               class="form-control" required>
                    </div>
                    <div>
                        <label>Report Type</label>
                        <select name="type" class="form-control" onchange="this.form.submit()">
                            <option value="attendance" <?php echo $report_type == 'attendance' ? 'selected' : ''; ?>>Attendance</option>
                            <option value="usage" <?php echo $report_type == 'usage' ? 'selected' : ''; ?>>Gym Usage</option>
                            <option value="users" <?php echo $report_type == 'users' ? 'selected' : ''; ?>>User Statistics</option>
                            <option value="revenue" <?php echo $report_type == 'revenue' ? 'selected' : ''; ?>>Revenue</option>
                        </select>
                    </div>
                </div>
                
                <div class="report-type-buttons">
                    <button type="button" class="type-btn <?php echo $report_type == 'attendance' ? 'active' : ''; ?>"
                            onclick="changeReportType('attendance')">
                        <i class="fas fa-users"></i> Attendance
                    </button>
                    <button type="button" class="type-btn <?php echo $report_type == 'usage' ? 'active' : ''; ?>"
                            onclick="changeReportType('usage')">
                        <i class="fas fa-dumbbell"></i> Gym Usage
                    </button>
                    <button type="button" class="type-btn <?php echo $report_type == 'users' ? 'active' : ''; ?>"
                            onclick="changeReportType('users')">
                        <i class="fas fa-user-chart"></i> User Stats
                    </button>
                    <button type="button" class="type-btn <?php echo $report_type == 'revenue' ? 'active' : ''; ?>"
                            onclick="changeReportType('revenue')">
                        <i class="fas fa-money-bill"></i> Revenue
                    </button>
                </div>
                
                <button type="submit" class="btn btn-primary" style="margin-top: 20px;">
                    <i class="fas fa-sync"></i> Update Report
                </button>
            </form>
        </div>
        
        <div class="report-summary">
            <div class="summary-card">
                <h3><?php echo $summary['new_users'] ?? 0; ?></h3>
                <p><i class="fas fa-user-plus"></i> New Users</p>
            </div>
            <div class="summary-card">
                <h3><?php echo $summary['new_bookings'] ?? 0; ?></h3>
                <p><i class="fas fa-calendar-plus"></i> New Bookings</p>
            </div>
            <div class="summary-card">
                <h3><?php echo $summary['total_checkins'] ?? 0; ?></h3>
                <p><i class="fas fa-clipboard-check"></i> Total Check-ins</p>
            </div>
            <div class="summary-card">
                <h3><?php echo $summary['active_users'] ?? 0; ?></h3>
                <p><i class="fas fa-user-check"></i> Active Users</p>
            </div>
        </div>
        
        <div class="highlight">
            <h3><i class="fas fa-chart-line"></i> <?php echo $report_title; ?></h3>
            <p>Analysis of gym activity from <?php echo date('F j, Y', strtotime($start_date)); ?> to <?php echo date('F j, Y', strtotime($end_date)); ?></p>
        </div>
        
        <?php if (!empty($chart_data['labels'])): ?>
        <div class="chart-container">
            <canvas id="reportChart" height="300"></canvas>
        </div>
        <?php endif; ?>
        
        <div class="export-options no-print">
            
            
            <button onclick="window.print()" class="export-btn" style="background: #6b7280; color: white; border: 2px solid #6b7280;">
                <i class="fas fa-print"></i> Print Report
            </button>
        </div>
        
        <?php if (!empty($report_data)): ?>
        <div class="insights-grid">
            <?php if ($report_type == 'attendance'): ?>
                <div class="insight-card">
                    <h4><i class="fas fa-chart-bar"></i> Daily Attendance</h4>
                    <table class="data-table" style="font-size: 14px;">
                        <tr>
                            <th>Date</th>
                            <th>Attendance</th>
                            <th>Unique Users</th>
                        </tr>
                        <?php foreach ($report_data as $row): ?>
                            <tr>
                                <td><?php echo date('M j, Y', strtotime($row['date'])); ?></td>
                                <td><?php echo $row['attendance_count']; ?></td>
                                <td><?php echo $row['unique_users']; ?></td>
                            </tr>
                        <?php endforeach; ?>
                    </table>
                </div>
                
            <?php elseif ($report_type == 'usage'): ?>
                <div class="insight-card">
                    <h4><i class="fas fa-calendar-check"></i> Slot Utilization</h4>
                    <table class="data-table" style="font-size: 14px;">
                        <tr>
                            <th>Date</th>
                            <th>Time</th>
                            <th>Capacity</th>
                            <th>Booked</th>
                            <th>Usage %</th>
                        </tr>
                        <?php foreach ($report_data as $row): ?>
                            <tr>
                                <td><?php echo date('M j', strtotime($row['slot_date'])); ?></td>
                                <td><?php echo date('g:i A', strtotime($row['start_time'])); ?></td>
                                <td><?php echo $row['max_capacity']; ?></td>
                                <td><?php echo $row['current_bookings']; ?></td>
                                <td>
                                    <span style="color: <?php echo $row['usage_percentage'] > 80 ? '#ef4444' : ($row['usage_percentage'] > 50 ? '#f59e0b' : '#10b981'); ?>;">
                                        <?php echo $row['usage_percentage']; ?>%
                                    </span>
                                </td>
                            </tr>
                        <?php endforeach; ?>
                    </table>
                </div>
                
            <?php elseif ($report_type == 'users'): ?>
                <div class="insight-card">
                    <h4><i class="fas fa-users"></i> User Distribution</h4>
                    <table class="data-table" style="font-size: 14px;">
                        <tr>
                            <th>Role</th>
                            <th>Total Users</th>
                            <th>New This Period</th>
                        </tr>
                        <?php foreach ($report_data as $row): ?>
                            <tr>
                                <td>
                                    <span class="role-badge role-<?php echo $row['role']; ?>" style="display: inline-block; padding: 3px 8px;">
                                        <?php echo ucfirst($row['role']); ?>
                                    </span>
                                </td>
                                <td><?php echo $row['count']; ?></td>
                                <td><?php echo $row['new_users']; ?></td>
                            </tr>
                        <?php endforeach; ?>
                    </table>
                </div>
                
                <?php if (!empty($user_activity)): ?>
                <div class="insight-card">
                    <h4><i class="fas fa-chart-pie"></i> User Activity</h4>
                    <table class="data-table" style="font-size: 14px;">
                        <tr>
                            <th>Role</th>
                            <th>Bookings</th>
                            <th>Check-ins</th>
                        </tr>
                        <?php foreach ($user_activity as $activity): ?>
                            <tr>
                                <td><?php echo ucfirst($activity['role']); ?></td>
                                <td><?php echo $activity['total_bookings']; ?></td>
                                <td><?php echo $activity['total_checkins']; ?></td>
                            </tr>
                        <?php endforeach; ?>
                    </table>
                </div>
                <?php endif; ?>
            <?php endif; ?>
            
            <?php if (!empty($top_users)): ?>
            <div class="insight-card">
                <h4><i class="fas fa-trophy"></i> Top Users by Attendance</h4>
                <table class="data-table" style="font-size: 14px;">
                    <tr>
                        <th>Name</th>
                        <th>Email</th>
                        <th>Role</th>
                        <th>Check-ins</th>
                    </tr>
                    <?php foreach ($top_users as $user): ?>
                        <tr>
                            <td><?php echo htmlspecialchars($user['name']); ?></td>
                            <td><?php echo htmlspecialchars($user['email']); ?></td>
                            <td>
                                <span class="role-badge role-<?php echo $user['role']; ?>" style="display: inline-block; padding: 3px 8px;">
                                    <?php echo ucfirst($user['role']); ?>
                                </span>
                            </td>
                            <td><?php echo $user['checkin_count']; ?></td>
                        </tr>
                    <?php endforeach; ?>
                </table>
            </div>
            <?php endif; ?>
            
            <?php if (!empty($popular_slots)): ?>
            <div class="insight-card">
                <h4><i class="fas fa-star"></i> Most Popular Slots</h4>
                <table class="data-table" style="font-size: 14px;">
                    <tr>
                        <th>Date</th>
                        <th>Time</th>
                        <th>Bookings</th>
                        <th>Avg. Usage</th>
                    </tr>
                    <?php foreach ($popular_slots as $slot): ?>
                        <tr>
                            <td><?php echo date('M j', strtotime($slot['slot_date'])); ?></td>
                            <td><?php echo date('g:i A', strtotime($slot['start_time'])); ?></td>
                            <td><?php echo $slot['booking_count']; ?></td>
                            <td><?php echo round($slot['avg_utilization'], 1); ?>%</td>
                        </tr>
                    <?php endforeach; ?>
                </table>
            </div>
            <?php endif; ?>
        </div>
        <?php else: ?>
            <div class="alert info" style="text-align: center; padding: 40px;">
                <i class="fas fa-info-circle" style="font-size: 48px; margin-bottom: 20px;"></i>
                <h3>No Data Available</h3>
                <p>No data found for the selected period and report type.</p>
            </div>
        <?php endif; ?>
        
        <div class="highlight no-print">
            <h4><i class="fasfa-lightbulb"></i> Insights & Recommendations</h4>
            <ul style="margin-left: 20px;">
                <?php if ($summary['total_checkins'] > 50): ?>
                    <li><strong>High engagement:</strong> Consider adding more peak hour slots</li>
                <?php elseif ($summary['total_checkins'] < 10): ?>
                    <li><strong>Low engagement:</strong> Consider promotional activities</li>
                <?php endif; ?>
                
                <?php if ($summary['new_users'] > $summary['active_users'] * 0.3): ?>
                    <li><strong>Growing user base:</strong> Great user acquisition rate</li>
                <?php endif; ?>
                
                <?php if (!empty($popular_slots) && $popular_slots[0]['avg_utilization'] > 80): ?>
                    <li><strong>Popular times:</strong> Consider increasing capacity for <?php echo date('g:i A', strtotime($popular_slots[0]['start_time'])); ?> slots</li>
                <?php endif; ?>
            </ul>
        </div>
    </div>
    
    <script>
        // Chart initialization
        <?php if (!empty($chart_data['labels'])): ?>
        document.addEventListener('DOMContentLoaded', function() {
            const ctx = document.getElementById('reportChart').getContext('2d');
            
            const chartType = '<?php echo $report_type; ?>' === 'users' ? 'pie' : 'bar';
            
            new Chart(ctx, {
                type: chartType,
                data: <?php echo json_encode($chart_data); ?>,
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: {
                            position: 'bottom',
                        },
                        title: {
                            display: true,
                            text: '<?php echo $report_title; ?>',
                            font: {
                                size: 16
                            }
                        }
                    },
                    scales: chartType === 'bar' ? {
                        y: {
                            beginAtZero: true,
                            title: {
                                display: true,
                                text: '<?php echo $report_type === "usage" ? "Usage Percentage (%)" : "Count"; ?>'
                            }
                        },
                        x: {
                            title: {
                                display: true,
                                text: '<?php echo $report_type === "attendance" ? "Date" : ($report_type === "usage" ? "Hour of Day" : "Category"); ?>'
                            }
                        }
                    } : {}
                }
            });
        });
        <?php endif; ?>
        
        // Change report type
        function changeReportType(type) {
            const url = new URL(window.location);
            url.searchParams.set('type', type);
            window.location.href = url.toString();
        }
        
        // Auto-refresh report every 5 minutes
        setInterval(() => {
            if (!document.hidden) {
                // You could implement AJAX refresh here
                console.log('Report page active - data could be refreshed');
            }
        }, 300000);
        
        // Keyboard shortcuts
        document.addEventListener('keydown', function(e) {
            // Ctrl+P for print
            if (e.ctrlKey && e.key === 'p') {
                e.preventDefault();
                window.print();
            }
            // Ctrl+E for export
            if (e.ctrlKey && e.key === 'e') {
                e.preventDefault();
                document.querySelector('.export-pdf').click();
            }
        });
    </script>
</body>
</html>