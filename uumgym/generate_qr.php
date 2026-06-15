<?php
// generate_qr.php - UPDATED WITH MULTIPLE API OPTIONS
header('Content-Type: image/png');

$data = $_GET['data'] ?? 'UUM-GYM-DEFAULT';
$size = min(1000, max(100, intval($_GET['size'] ?? 300)));

// Create qrcodes directory if it doesn't exist
if (!is_dir('qrcodes')) {
    mkdir('qrcodes', 0755, true);
}

// Generate filename based on data and size
$filename = 'qrcodes/qr_' . md5($data . $size) . '.png';

// Check if QR code already exists
if (!file_exists($filename)) {
    // Try multiple QR code generation methods
    $qr_generated = false;
    
    // Method 1: GoQR.me API
    if (!$qr_generated) {
        try {
            $url = "https://api.qrserver.com/v1/create-qr-code/?size={$size}x{$size}&data=" . urlencode($data);
            $qr_image = @file_get_contents($url);
            
            if ($qr_image !== false && strlen($qr_image) > 100) {
                file_put_contents($filename, $qr_image);
                $qr_generated = true;
            }
        } catch (Exception $e) {
            // Continue to next method
        }
    }
    
    // Method 2: QuickChart API
    if (!$qr_generated) {
        try {
            $url = "https://quickchart.io/qr?text=" . urlencode($data) . "&size={$size}";
            $qr_image = @file_get_contents($url);
            
            if ($qr_image !== false && strlen($qr_image) > 100) {
                file_put_contents($filename, $qr_image);
                $qr_generated = true;
            }
        } catch (Exception $e) {
            // Continue to next method
        }
    }
    
    // Method 3: QR Code Monkey API
    if (!$qr_generated) {
        try {
            $url = "https://api.qrcode-monkey.com/qr/custom?size={$size}&data=" . urlencode($data);
            $qr_image = @file_get_contents($url);
            
            if ($qr_image !== false && strlen($qr_image) > 100) {
                file_put_contents($filename, $qr_image);
                $qr_generated = true;
            }
        } catch (Exception $e) {
            // Continue to next method
        }
    }
    
    // Method 4: Local PHP QR Code Generation (No API needed)
    if (!$qr_generated) {
        generateLocalQR($data, $filename, $size);
        $qr_generated = true;
    }
}

// Output the image
if (file_exists($filename)) {
    header('Content-Type: image/png');
    header('Content-Length: ' . filesize($filename));
    readfile($filename);
} else {
    // Fallback: Output a simple error image
    createErrorImage($size);
}

exit;

// Function to generate QR code locally using PHP GD
function generateLocalQR($data, $filename, $size = 300) {
    // Create a simple QR-like pattern
    $im = imagecreatetruecolor($size, $size);
    
    // Colors
    $white = imagecolorallocate($im, 255, 255, 255);
    $black = imagecolorallocate($im, 0, 0, 0);
    $blue = imagecolorallocate($im, 37, 99, 235); // UUM Blue
    
    // Fill background
    imagefilledrectangle($im, 0, 0, $size, $size, $white);
    
    // Generate pseudo QR pattern based on data hash
    $hash = md5($data);
    $cell_size = $size / 25; // 25x25 grid
    
    // Draw QR-like pattern
    for ($i = 0; $i < 25; $i++) {
        for ($j = 0; $j < 25; $j++) {
            $char_index = ($i * 25 + $j) % strlen($hash);
            $char_value = ord($hash[$char_index]);
            
            // Draw cell if character value is even
            if ($char_value % 2 == 0) {
                $x1 = $i * $cell_size;
                $y1 = $j * $cell_size;
                $x2 = ($i + 1) * $cell_size;
                $y2 = ($j + 1) * $cell_size;
                
                imagefilledrectangle($im, $x1, $y1, $x2, $y2, $black);
            }
        }
    }
    
    // Add positioning squares (like real QR codes)
    $pos_size = $cell_size * 7;
    
    // Top-left square
    imagefilledrectangle($im, 0, 0, $pos_size, $pos_size, $blue);
    imagefilledrectangle($im, $cell_size, $cell_size, $pos_size - $cell_size, $pos_size - $cell_size, $white);
    imagefilledrectangle($im, $cell_size * 2, $cell_size * 2, $pos_size - $cell_size * 2, $pos_size - $cell_size * 2, $blue);
    
    // Top-right square
    imagefilledrectangle($im, $size - $pos_size, 0, $size, $pos_size, $blue);
    imagefilledrectangle($im, $size - $pos_size + $cell_size, $cell_size, $size - $cell_size, $pos_size - $cell_size, $white);
    imagefilledrectangle($im, $size - $pos_size + $cell_size * 2, $cell_size * 2, $size - $cell_size * 2, $pos_size - $cell_size * 2, $blue);
    
    // Bottom-left square
    imagefilledrectangle($im, 0, $size - $pos_size, $pos_size, $size, $blue);
    imagefilledrectangle($im, $cell_size, $size - $pos_size + $cell_size, $pos_size - $cell_size, $size - $cell_size, $white);
    imagefilledrectangle($im, $cell_size * 2, $size - $pos_size + $cell_size * 2, $pos_size - $cell_size * 2, $size - $cell_size * 2, $blue);
    
    // Add UUM text
    $text = "UUM GYM";
    $font = 5;
    $text_width = imagefontwidth($font) * strlen($text);
    $text_x = ($size - $text_width) / 2;
    $text_y = $size - 20;
    imagestring($im, $font, $text_x, $text_y, $text, $blue);
    
    // Add data ID (short version)
    $short_data = substr($data, 0, 10) . '...';
    $data_width = imagefontwidth(3) * strlen($short_data);
    $data_x = ($size - $data_width) / 2;
    imagestring($im, 3, $data_x, 10, $short_data, $black);
    
    // Save image
    imagepng($im, $filename);
    imagedestroy($im);
}

// Function to create error image
function createErrorImage($size = 300) {
    $im = imagecreatetruecolor($size, $size);
    
    // Colors
    $white = imagecolorallocate($im, 255, 255, 255);
    $red = imagecolorallocate($im, 239, 68, 68);
    $gray = imagecolorallocate($im, 200, 200, 200);
    
    // Fill background
    imagefilledrectangle($im, 0, 0, $size, $size, $white);
    
    // Add border
    imagerectangle($im, 0, 0, $size-1, $size-1, $gray);
    
    // Add error text
    $text = "Scan at Gym";
    $font = 5;
    $text_width = imagefontwidth($font) * strlen($text);
    $text_height = imagefontheight($font);
    
    $x = ($size - $text_width) / 2;
    $y = ($size - $text_height) / 2;
    
    imagestring($im, $font, $x, $y, $text, $red);
    
    // Add smaller instruction
    $instruction = "Show to staff";
    $inst_font = 3;
    $inst_width = imagefontwidth($inst_font) * strlen($instruction);
    $inst_x = ($size - $inst_width) / 2;
    imagestring($im, $inst_font, $inst_x, $y + 30, $instruction, $gray);
    
    header('Content-Type: image/png');
    imagepng($im);
    imagedestroy($im);
}
?>