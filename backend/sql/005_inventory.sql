CREATE TABLE IF NOT EXISTS colors (
  id BIGINT PRIMARY KEY,
  name VARCHAR(120) NOT NULL UNIQUE,
  slug VARCHAR(160) NOT NULL UNIQUE,
  hex VARCHAR(20) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS materials (
  id BIGINT PRIMARY KEY,
  name VARCHAR(120) NOT NULL UNIQUE,
  slug VARCHAR(160) NOT NULL UNIQUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

SET @products_stock_column := (
  SELECT COUNT(*)
  FROM information_schema.columns
  WHERE table_schema = DATABASE()
    AND table_name = 'products'
    AND column_name = 'stock'
);

SET @products_color_column := (
  SELECT COUNT(*)
  FROM information_schema.columns
  WHERE table_schema = DATABASE()
    AND table_name = 'products'
    AND column_name = 'color_id'
);

SET @products_material_column := (
  SELECT COUNT(*)
  FROM information_schema.columns
  WHERE table_schema = DATABASE()
    AND table_name = 'products'
    AND column_name = 'material_id'
);

SET @products_stock_sql := IF(
  @products_stock_column = 0,
  'ALTER TABLE products ADD COLUMN stock INT NOT NULL DEFAULT 10',
  'SELECT 1'
);
PREPARE products_stock_stmt FROM @products_stock_sql;
EXECUTE products_stock_stmt;
DEALLOCATE PREPARE products_stock_stmt;

SET @products_color_sql := IF(
  @products_color_column = 0,
  'ALTER TABLE products ADD COLUMN color_id BIGINT NULL',
  'SELECT 1'
);
PREPARE products_color_stmt FROM @products_color_sql;
EXECUTE products_color_stmt;
DEALLOCATE PREPARE products_color_stmt;

SET @products_material_sql := IF(
  @products_material_column = 0,
  'ALTER TABLE products ADD COLUMN material_id BIGINT NULL',
  'SELECT 1'
);
PREPARE products_material_stmt FROM @products_material_sql;
EXECUTE products_material_stmt;
DEALLOCATE PREPARE products_material_stmt;

INSERT INTO colors (id, name, slug, hex)
SELECT 2001, 'Nero', 'nero', '#111111'
WHERE NOT EXISTS (SELECT 1 FROM colors WHERE slug = 'nero');

INSERT INTO colors (id, name, slug, hex)
SELECT 2002, 'Argento', 'argento', '#c0c0c0'
WHERE NOT EXISTS (SELECT 1 FROM colors WHERE slug = 'argento');

INSERT INTO colors (id, name, slug, hex)
SELECT 2003, 'Bianco', 'bianco', '#f8fafc'
WHERE NOT EXISTS (SELECT 1 FROM colors WHERE slug = 'bianco');

INSERT INTO colors (id, name, slug, hex)
SELECT 2004, 'Blu', 'blu', '#2563eb'
WHERE NOT EXISTS (SELECT 1 FROM colors WHERE slug = 'blu');

INSERT INTO materials (id, name, slug)
SELECT 3001, 'Alluminio', 'alluminio'
WHERE NOT EXISTS (SELECT 1 FROM materials WHERE slug = 'alluminio');

INSERT INTO materials (id, name, slug)
SELECT 3002, 'Plastica', 'plastica'
WHERE NOT EXISTS (SELECT 1 FROM materials WHERE slug = 'plastica');

INSERT INTO materials (id, name, slug)
SELECT 3003, 'Vetro', 'vetro'
WHERE NOT EXISTS (SELECT 1 FROM materials WHERE slug = 'vetro');

INSERT INTO materials (id, name, slug)
SELECT 3004, 'Tessuto', 'tessuto'
WHERE NOT EXISTS (SELECT 1 FROM materials WHERE slug = 'tessuto');

UPDATE products SET stock = 8 WHERE id = 1;
UPDATE products SET stock = 5 WHERE id = 2;
UPDATE products SET stock = 15 WHERE id = 3;
UPDATE products SET stock = 12 WHERE id = 4;
UPDATE products SET stock = 20 WHERE id = 5;
UPDATE products SET stock = 6 WHERE id = 6;
UPDATE products SET stock = 10 WHERE id = 7;
UPDATE products SET stock = 7 WHERE id = 8;
UPDATE products SET stock = 11 WHERE id = 9;

UPDATE products SET color_id = 2001, material_id = 3003 WHERE id = 1;
UPDATE products SET color_id = 2002, material_id = 3001 WHERE id = 2;
UPDATE products SET color_id = 2003, material_id = 3004 WHERE id = 3;
UPDATE products SET color_id = 2001, material_id = 3002 WHERE id = 4;
UPDATE products SET color_id = 2004, material_id = 3002 WHERE id = 5;
UPDATE products SET color_id = 2002, material_id = 3001 WHERE id = 6;
UPDATE products SET color_id = 2003, material_id = 3001 WHERE id = 7;
UPDATE products SET color_id = 2001, material_id = 3002 WHERE id = 8;
UPDATE products SET color_id = 2003, material_id = 3002 WHERE id = 9;
