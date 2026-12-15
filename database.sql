CREATE DATABASE IF NOT EXISTS school_equipment_borrowing_test;
USE school_equipment_borrowing_test;

CREATE TABLE IF NOT EXISTS users (
  user_id          INT AUTO_INCREMENT PRIMARY KEY,
  full_name        VARCHAR(100) NOT NULL,
  school_id        VARCHAR(30)  NOT NULL UNIQUE,
  email            VARCHAR(100) NOT NULL UNIQUE,
  password         VARCHAR(255) NOT NULL,
  role             ENUM('Student', 'Teacher', 'Administrator') NOT NULL,
  borrowing_status ENUM('Active', 'Suspended') NOT NULL DEFAULT 'Active',
  warning_count    INT NOT NULL DEFAULT 0,
  created_at       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS equipment (
  equipment_id       INT AUTO_INCREMENT PRIMARY KEY,
  name               VARCHAR(100) NOT NULL UNIQUE,
  description        VARCHAR(255) NOT NULL DEFAULT '',
  item_condition     VARCHAR(30)  NOT NULL DEFAULT 'Good',
  total_quantity     INT NOT NULL,
  available_quantity INT NOT NULL,
  is_available       BOOLEAN NOT NULL DEFAULT TRUE,
  is_deleted         BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS borrow_requests (
  request_id   INT AUTO_INCREMENT PRIMARY KEY,
  user_id      INT NOT NULL,
  equipment_id INT NOT NULL,
  quantity     INT NOT NULL,
  contact      VARCHAR(11)  NOT NULL,
  purpose      VARCHAR(255) NOT NULL,
  borrow_date  DATE NOT NULL,
  due_date     DATE NOT NULL,
  status       ENUM('Pending','Approved','Rejected','Returned') NOT NULL DEFAULT 'Pending',
  remarks      VARCHAR(255) NOT NULL DEFAULT '',
  created_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  returned_at  DATETIME NULL,
  FOREIGN KEY (user_id) REFERENCES users(user_id),
  FOREIGN KEY (equipment_id) REFERENCES equipment(equipment_id)
);

INSERT IGNORE INTO equipment (name, description, item_condition, total_quantity, available_quantity) VALUES
  ('Projector', 'HD projector for classroom presentations', 'Good', 5, 5),
  ('Extension Cord', '5-meter extension cord with 4 outlets', 'Good', 12, 12),
  ('Speaker', 'Portable speaker for events and activities', 'Fair', 2, 2),
  ('Digital Camera', 'Digital camera for school documentation', 'Excellent', 3, 3),
  ('Microphone', 'Wireless microphone with receiver', 'Good', 6, 6),
  ('HDMI Cable', '2-meter HDMI cable for projectors and monitors', 'Good', 10, 10);