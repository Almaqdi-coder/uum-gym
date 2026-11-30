<?php
session_start();
require_once __DIR__ . '/../config/database.php';

class Auth {
    private $conn;
    
    public function __construct() {
        $db = new Database();
        $this->conn = $db->getConnection();
    }
    
    // Login function
    public function login($email, $password) {
        $stmt = $this->conn->prepare("SELECT * FROM users WHERE email = ?");
        $stmt->execute([$email]);
        $user = $stmt->fetch(PDO::FETCH_ASSOC);
        
        if ($user && password_verify($password, $user['password'])) {
            if (!session_regenerate_id(true)) {
                return ['success' => false, 'message' => 'Unable to start a secure session'];
            }
            $_SESSION['user_id'] = $user['id'];
            $_SESSION['name'] = $user['name'];
            $_SESSION['email'] = $user['email'];
            $_SESSION['role'] = $user['role'];
            return ['success' => true, 'role' => $user['role']];
        }
        return ['success' => false, 'message' => 'Invalid credentials'];
    }
    
    // Register function
    public function register($data) {
        // Check if user exists
        $stmt = $this->conn->prepare("SELECT id FROM users WHERE email = ? OR uum_id = ?");
        $stmt->execute([$data['email'], $data['uum_id']]);
        
        if ($stmt->rowCount() > 0) {
            return ['success' => false, 'message' => 'User already exists'];
        }
        
        // Insert user
        $hashed_password = password_hash($data['password'], PASSWORD_BCRYPT);
        $stmt = $this->conn->prepare("INSERT INTO users (uum_id, name, email, phone, password, role) VALUES (?, ?, ?, ?, ?, ?)");
        
        if ($stmt->execute([
            $data['uum_id'],
            $data['name'],
            $data['email'],
            $data['phone'],
            $hashed_password,
            'student' // Public registration cannot assign privileged roles.
        ])) {
            return ['success' => true, 'message' => 'Registration successful'];
        }
        
        return ['success' => false, 'message' => 'Registration failed'];
    }
    
    // Check if logged in
    public static function isLoggedIn() {
        return isset($_SESSION['user_id']);
    }
    
    // Check if admin
    public static function isAdmin() {
        return isset($_SESSION['role']) && $_SESSION['role'] === 'admin';
    }
    
    // Logout
    public static function logout() {
        session_destroy();
        return ['success' => true];
    }
}
?>