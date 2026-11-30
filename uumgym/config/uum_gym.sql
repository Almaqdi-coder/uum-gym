CREATE DATABASE IF NOT EXISTS uum_gym_security_lab;
USE uum_gym_security_lab;

-- Users table
CREATE TABLE users (
    id INT PRIMARY KEY AUTO_INCREMENT,
    uum_id VARCHAR(20) UNIQUE NOT NULL,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    phone VARCHAR(15),
    password VARCHAR(255) NOT NULL,
    role ENUM('student', 'staff', 'admin') DEFAULT 'student',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Gym slots table
CREATE TABLE slots (
    id INT PRIMARY KEY AUTO_INCREMENT,
    slot_date DATE NOT NULL,
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    max_capacity INT DEFAULT 20,
    current_bookings INT DEFAULT 0,
    is_active BOOLEAN DEFAULT TRUE
);

-- Bookings table
CREATE TABLE bookings (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT NOT NULL,
    slot_id INT NOT NULL,
    booking_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    cancelled_at DATETIME NULL,
    status ENUM('confirmed', 'cancelled', 'completed') DEFAULT 'confirmed',
    qr_code VARCHAR(100),
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (slot_id) REFERENCES slots(id)
);

-- Attendance table
CREATE TABLE attendance (
    id INT PRIMARY KEY AUTO_INCREMENT,
    booking_id INT NOT NULL,
    check_in_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (booking_id) REFERENCES bookings(id)
);

-- Insert sample data
INSERT INTO users (uum_id, name, email, password, role) VALUES 
('admin001', 'Admin User', 'admin@uum.edu.my', '$2y$10$YourHashedPasswordHere', 'admin'),
('1234567', 'Test Student', 'student@uum.edu.my', '$2y$10$YourHashedPasswordHere', 'student');

INSERT INTO slots (slot_date, start_time, end_time, max_capacity) VALUES
(CURDATE(), '08:00:00', '09:30:00', 20),
(CURDATE(), '10:00:00', '11:30:00', 20),
(DATE_ADD(CURDATE(), INTERVAL 1 DAY), '08:00:00', '09:30:00', 15);