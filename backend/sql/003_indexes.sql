SET @users_email_unique := (
  SELECT COUNT(*)
  FROM information_schema.statistics
  WHERE table_schema = DATABASE()
    AND table_name = 'users'
    AND index_name = 'ux_users_email'
);
SET @users_created_index := (
  SELECT COUNT(*)
  FROM information_schema.statistics
  WHERE table_schema = DATABASE()
    AND table_name = 'users'
    AND index_name = 'idx_users_created_at'
);
SET @users_role_index := (
  SELECT COUNT(*)
  FROM information_schema.statistics
  WHERE table_schema = DATABASE()
    AND table_name = 'users'
    AND index_name = 'idx_users_role_id'
);
SET @products_created_index := (
  SELECT COUNT(*)
  FROM information_schema.statistics
  WHERE table_schema = DATABASE()
    AND table_name = 'products'
    AND index_name = 'idx_products_created_at'
);
SET @products_updated_index := (
  SELECT COUNT(*)
  FROM information_schema.statistics
  WHERE table_schema = DATABASE()
    AND table_name = 'products'
    AND index_name = 'idx_products_updated_at'
);

SET @users_email_sql := IF(
  @users_email_unique = 0,
  'CREATE UNIQUE INDEX ux_users_email ON users (email)',
  'SELECT 1'
);
PREPARE users_email_stmt FROM @users_email_sql;
EXECUTE users_email_stmt;
DEALLOCATE PREPARE users_email_stmt;

SET @users_created_sql := IF(
  @users_created_index = 0,
  'CREATE INDEX idx_users_created_at ON users (created_at)',
  'SELECT 1'
);
PREPARE users_created_stmt FROM @users_created_sql;
EXECUTE users_created_stmt;
DEALLOCATE PREPARE users_created_stmt;

SET @users_role_sql := IF(
  @users_role_index = 0,
  'CREATE INDEX idx_users_role_id ON users (role_id)',
  'SELECT 1'
);
PREPARE users_role_stmt FROM @users_role_sql;
EXECUTE users_role_stmt;
DEALLOCATE PREPARE users_role_stmt;

SET @products_created_sql := IF(
  @products_created_index = 0,
  'CREATE INDEX idx_products_created_at ON products (created_at)',
  'SELECT 1'
);
PREPARE products_created_stmt FROM @products_created_sql;
EXECUTE products_created_stmt;
DEALLOCATE PREPARE products_created_stmt;

SET @products_updated_sql := IF(
  @products_updated_index = 0,
  'CREATE INDEX idx_products_updated_at ON products (updated_at)',
  'SELECT 1'
);
PREPARE products_updated_stmt FROM @products_updated_sql;
EXECUTE products_updated_stmt;
DEALLOCATE PREPARE products_updated_stmt;
