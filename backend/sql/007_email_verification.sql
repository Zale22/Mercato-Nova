SET @users_email_verified_column := (
  SELECT COUNT(*)
  FROM information_schema.columns
  WHERE table_schema = DATABASE()
    AND table_name = 'users'
    AND column_name = 'email_verified'
);
SET @users_verification_code_hash_column := (
  SELECT COUNT(*)
  FROM information_schema.columns
  WHERE table_schema = DATABASE()
    AND table_name = 'users'
    AND column_name = 'verification_code_hash'
);
SET @users_verification_code_expires_at_column := (
  SELECT COUNT(*)
  FROM information_schema.columns
  WHERE table_schema = DATABASE()
    AND table_name = 'users'
    AND column_name = 'verification_code_expires_at'
);
SET @users_verification_attempts_column := (
  SELECT COUNT(*)
  FROM information_schema.columns
  WHERE table_schema = DATABASE()
    AND table_name = 'users'
    AND column_name = 'verification_attempts'
);
SET @users_verification_sent_at_column := (
  SELECT COUNT(*)
  FROM information_schema.columns
  WHERE table_schema = DATABASE()
    AND table_name = 'users'
    AND column_name = 'verification_sent_at'
);

SET @users_email_verified_sql := IF(
  @users_email_verified_column = 0,
  'ALTER TABLE users ADD COLUMN email_verified TINYINT(1) NOT NULL DEFAULT 1',
  'SELECT 1'
);
PREPARE users_email_verified_stmt FROM @users_email_verified_sql;
EXECUTE users_email_verified_stmt;
DEALLOCATE PREPARE users_email_verified_stmt;

SET @users_verification_code_hash_sql := IF(
  @users_verification_code_hash_column = 0,
  'ALTER TABLE users ADD COLUMN verification_code_hash VARCHAR(255) NULL',
  'SELECT 1'
);
PREPARE users_verification_code_hash_stmt FROM @users_verification_code_hash_sql;
EXECUTE users_verification_code_hash_stmt;
DEALLOCATE PREPARE users_verification_code_hash_stmt;

SET @users_verification_code_expires_at_sql := IF(
  @users_verification_code_expires_at_column = 0,
  'ALTER TABLE users ADD COLUMN verification_code_expires_at DATETIME NULL',
  'SELECT 1'
);
PREPARE users_verification_code_expires_at_stmt FROM @users_verification_code_expires_at_sql;
EXECUTE users_verification_code_expires_at_stmt;
DEALLOCATE PREPARE users_verification_code_expires_at_stmt;

SET @users_verification_attempts_sql := IF(
  @users_verification_attempts_column = 0,
  'ALTER TABLE users ADD COLUMN verification_attempts INT NOT NULL DEFAULT 0',
  'SELECT 1'
);
PREPARE users_verification_attempts_stmt FROM @users_verification_attempts_sql;
EXECUTE users_verification_attempts_stmt;
DEALLOCATE PREPARE users_verification_attempts_stmt;

SET @users_verification_sent_at_sql := IF(
  @users_verification_sent_at_column = 0,
  'ALTER TABLE users ADD COLUMN verification_sent_at DATETIME NULL',
  'SELECT 1'
);
PREPARE users_verification_sent_at_stmt FROM @users_verification_sent_at_sql;
EXECUTE users_verification_sent_at_stmt;
DEALLOCATE PREPARE users_verification_sent_at_stmt;
