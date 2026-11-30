<?php
require_once __DIR__ . '/includes/auth.php';
if ($_SERVER['REQUEST_METHOD'] === 'POST') { require __DIR__ . '/login.php'; exit; }
$memberUrl = Auth::isAdmin() ? 'admin.php' : 'dashboard.php';
$startUrl = Auth::isLoggedIn() ? $memberUrl : 'register.php';
?>
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta name="description" content="Make space for movement with UUM Smart Gym. Explore campus fitness, book a session, and keep your routine moving.">
<title>UUM Smart Gym — A little stronger, every day.</title>
<link rel="stylesheet" href="assets/home.css?v=1">
</head>
<body>
<a class="skip-link" href="#main">Skip to content</a>
<header class="site-header"><nav class="nav wrap" aria-label="Main navigation">
<a class="brand" href="index.php" aria-label="UUM Smart Gym home"><span class="brand-mark">U</span><span>UUM <strong>Smart Gym</strong><small>CAMPUS FITNESS</small></span></a>
<button class="menu-toggle" type="button" aria-expanded="false" aria-controls="nav-menu">Menu <span aria-hidden="true">☰</span></button>
<div class="nav-menu" id="nav-menu"><a href="#spaces">The space</a><a href="#services">What we offer</a><a href="#how-it-works">How it works</a>
<?php if (Auth::isLoggedIn()): ?><a href="<?php echo $memberUrl; ?>" class="button button-dark">My dashboard ↗</a><a href="logout.php">Sign out</a>
<?php else: ?><a href="login.php" class="sign-in">Sign in</a><a href="register.php" class="button button-dark">Sign up ↗</a><?php endif; ?>
</div></nav></header>
<main id="main">
<section class="hero wrap" aria-labelledby="hero-title">
<div class="hero-copy"><p class="eyebrow"><span class="status-dot"></span> A LITTLE MOVEMENT. A BETTER DAY.</p>
<h1 id="hero-title">Your space.<br>Your pace.<br><em>Your strength.</em></h1>
<p class="hero-description">Between lectures and everything else, make a little time for you. Find your rhythm with UUM Smart Gym.</p>
<div class="hero-actions"><a class="button button-dark" href="<?php echo $startUrl; ?>">Find your next session ↗</a><a class="quiet-link" href="#spaces">Take a look around ↓</a></div>
<div class="hero-note"><span class="note-icon" aria-hidden="true">↗</span><p><strong>Less planning. More moving.</strong><br>Book online. Bring your entry pass. Get going.</p></div></div>
<div class="hero-visual"><img src="assets/images/gym-hero.png" width="1536" height="1024" alt="Illustrative sunlit gym with strength equipment and tropical greenery" fetchpriority="high"><span class="image-tag">ROOM TO BECOME YOUR BEST</span><div class="photo-note"><span aria-hidden="true">✳</span><p>A stronger routine<br>starts with one session.</p></div></div>
</section>
<div class="movement-strip" aria-label="Training themes"><div class="wrap"><span>MOVE WITH PURPOSE</span><span aria-hidden="true">✳</span><span>BUILD YOUR ROUTINE</span><span aria-hidden="true">✳</span><span>FEEL THE DIFFERENCE</span><span aria-hidden="true">✳</span><span>MAKE IT YOURS</span></div></div>
<section class="spaces wrap section" id="spaces" aria-labelledby="spaces-title"><div class="section-top"><div><p class="eyebrow">GOOD ENERGY STARTS HERE</p><h2 id="spaces-title">A change of scenery.<br>A change of pace.</h2></div><p>Take a break from your desk and reconnect with movement. Build a routine that fits your campus life, one session at a time.</p></div>
<div class="photo-grid"><figure class="photo-card strength-photo"><img src="assets/images/gym-strength.png" width="1536" height="1024" alt="Illustrative dumbbells and strength-training bench in a bright gym" loading="lazy"><figcaption><span>01 / STRENGTH</span><h3>Build from where you are.</h3></figcaption></figure><figure class="photo-card cardio-photo"><img src="assets/images/gym-cardio.png" width="1536" height="1024" alt="Illustrative adult students exercising on treadmills beside large windows" loading="lazy"><figcaption><span>02 / MOVEMENT</span><h3>Find your feel-good pace.</h3></figcaption></figure></div>
<p class="image-disclosure">A glimpse of the atmosphere: images are illustrative concepts, not photographs of UUM facilities.</p></section>
<section class="services section" id="services" aria-labelledby="services-title"><div class="wrap"><div class="section-top"><div><p class="eyebrow">THE SMART PART OF SMART GYM</p><h2 id="services-title">Your routine, with<br>less running around.</h2></div><a href="<?php echo Auth::isLoggedIn() ? $memberUrl : 'login.php'; ?>" class="quiet-link">Explore your dashboard ↗</a></div>
<div class="service-grid"><article><span class="service-number">01</span><div class="service-symbol" aria-hidden="true">▦</div><h3>Online session booking</h3><p>Browse the schedule, see available spaces, and reserve a time that works for you.</p></article><article><span class="service-number">02</span><div class="service-symbol" aria-hidden="true">⌗</div><h3>Your digital entry pass</h3><p>Find your booking QR code in your dashboard, ready to present for check-in.</p></article><article><span class="service-number">03</span><div class="service-symbol" aria-hidden="true">↗</div><h3>A routine you can manage</h3><p>Keep your bookings in one place. Plans changed? Cancel at least an hour before your session.</p></article></div></div></section>
<section class="steps-section wrap section" id="how-it-works" aria-labelledby="steps-title"><div class="steps-intro"><p class="eyebrow">FROM “I SHOULD” TO “LET’S GO”</p><h2 id="steps-title">Three small steps.<br>A fresh start.</h2><p>You bring the motivation.<br>We’ll help with the planning.</p><a class="button button-dark" href="<?php echo $startUrl; ?>">Get started ↗</a></div><ol class="steps"><li><span>01</span><div><h3>Make yourself at home.</h3><p>Sign up with your UUM email and create your student account.</p></div></li><li><span>02</span><div><h3>Pick your moment.</h3><p>Filter by date, check the spaces available, and book your session.</p></div></li><li><span>03</span><div><h3>Show up for yourself.</h3><p>Open your entry pass from My Bookings and present it at check-in.</p></div></li></ol></section>
<section class="closing wrap"><div><p class="eyebrow">MAKE A LITTLE SPACE FOR YOU</p><h2>Your next good habit<br>starts here.</h2></div><a class="button button-light" href="<?php echo $startUrl; ?>">Let’s get moving ↗</a><span class="closing-flower" aria-hidden="true">✳</span></section>
</main>
<footer class="wrap footer"><a class="brand" href="index.php"><span class="brand-mark">U</span><span>UUM <strong>Smart Gym</strong><small>CAMPUS FITNESS</small></span></a><p>A little stronger, every day.</p><div><a href="login.php">Sign in</a><a href="register.php">Sign up</a><a href="#main">Back to top ↑</a></div><small>© <?php echo date('Y'); ?> UUM Smart Gym · Independent portfolio demonstration.</small></footer>
<script src="assets/home.js" defer></script>
</body></html>
