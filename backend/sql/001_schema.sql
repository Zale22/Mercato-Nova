CREATE TABLE IF NOT EXISTS roles (
  id INT PRIMARY KEY,
  name VARCHAR(50) NOT NULL UNIQUE,
  description VARCHAR(255) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS users (
  id BIGINT PRIMARY KEY,
  username VARCHAR(255) NOT NULL UNIQUE,
  email VARCHAR(255) NULL,
  password VARCHAR(255) NOT NULL,
  role_id INT NULL,
  profile_image LONGTEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS products (
  id BIGINT PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  description TEXT NOT NULL,
  price DECIMAL(10, 2) NOT NULL,
  image LONGTEXT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

SET @users_email_column := (
  SELECT COUNT(*)
  FROM information_schema.columns
  WHERE table_schema = DATABASE()
    AND table_name = 'users'
    AND column_name = 'email'
);
SET @users_role_column := (
  SELECT COUNT(*)
  FROM information_schema.columns
  WHERE table_schema = DATABASE()
    AND table_name = 'users'
    AND column_name = 'role_id'
);
SET @users_profile_image_column := (
  SELECT COUNT(*)
  FROM information_schema.columns
  WHERE table_schema = DATABASE()
    AND table_name = 'users'
    AND column_name = 'profile_image'
);
SET @users_created_column := (
  SELECT COUNT(*)
  FROM information_schema.columns
  WHERE table_schema = DATABASE()
    AND table_name = 'users'
    AND column_name = 'created_at'
);
SET @users_profile_image_is_longtext := (
  SELECT COUNT(*)
  FROM information_schema.columns
  WHERE table_schema = DATABASE()
    AND table_name = 'users'
    AND column_name = 'profile_image'
    AND data_type = 'longtext'
);
SET @products_created_column := (
  SELECT COUNT(*)
  FROM information_schema.columns
  WHERE table_schema = DATABASE()
    AND table_name = 'products'
    AND column_name = 'created_at'
);
SET @products_updated_column := (
  SELECT COUNT(*)
  FROM information_schema.columns
  WHERE table_schema = DATABASE()
    AND table_name = 'products'
    AND column_name = 'updated_at'
);
SET @products_image_is_longtext := (
  SELECT COUNT(*)
  FROM information_schema.columns
  WHERE table_schema = DATABASE()
    AND table_name = 'products'
    AND column_name = 'image'
    AND data_type = 'longtext'
);

SET @users_email_sql := IF(
  @users_email_column = 0,
  'ALTER TABLE users ADD COLUMN email VARCHAR(255) NULL',
  'SELECT 1'
);
PREPARE users_email_stmt FROM @users_email_sql;
EXECUTE users_email_stmt;
DEALLOCATE PREPARE users_email_stmt;

SET @users_role_sql := IF(
  @users_role_column = 0,
  'ALTER TABLE users ADD COLUMN role_id INT NULL',
  'SELECT 1'
);
PREPARE users_role_stmt FROM @users_role_sql;
EXECUTE users_role_stmt;
DEALLOCATE PREPARE users_role_stmt;

SET @users_profile_image_sql := IF(
  @users_profile_image_column = 0,
  'ALTER TABLE users ADD COLUMN profile_image LONGTEXT NULL',
  'SELECT 1'
);
PREPARE users_profile_image_stmt FROM @users_profile_image_sql;
EXECUTE users_profile_image_stmt;
DEALLOCATE PREPARE users_profile_image_stmt;

SET @users_profile_image_type_sql := IF(
  @users_profile_image_is_longtext = 0,
  'ALTER TABLE users MODIFY COLUMN profile_image LONGTEXT NULL',
  'SELECT 1'
);
PREPARE users_profile_image_type_stmt FROM @users_profile_image_type_sql;
EXECUTE users_profile_image_type_stmt;
DEALLOCATE PREPARE users_profile_image_type_stmt;

SET @users_created_sql := IF(
  @users_created_column = 0,
  'ALTER TABLE users ADD COLUMN created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP',
  'SELECT 1'
);
PREPARE users_created_stmt FROM @users_created_sql;
EXECUTE users_created_stmt;
DEALLOCATE PREPARE users_created_stmt;

SET @products_created_sql := IF(
  @products_created_column = 0,
  'ALTER TABLE products ADD COLUMN created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP',
  'SELECT 1'
);
PREPARE products_created_stmt FROM @products_created_sql;
EXECUTE products_created_stmt;
DEALLOCATE PREPARE products_created_stmt;

SET @products_updated_sql := IF(
  @products_updated_column = 0,
  'ALTER TABLE products ADD COLUMN updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP',
  'SELECT 1'
);
PREPARE products_updated_stmt FROM @products_updated_sql;
EXECUTE products_updated_stmt;
DEALLOCATE PREPARE products_updated_stmt;

SET @products_image_sql := IF(
  @products_image_is_longtext = 0,
  'ALTER TABLE products MODIFY COLUMN image LONGTEXT NOT NULL',
  'SELECT 1'
);
PREPARE products_image_stmt FROM @products_image_sql;
EXECUTE products_image_stmt;
DEALLOCATE PREPARE products_image_stmt;
