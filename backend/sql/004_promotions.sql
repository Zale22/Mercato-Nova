CREATE TABLE IF NOT EXISTS tags (
  id BIGINT PRIMARY KEY,
  name VARCHAR(120) NOT NULL UNIQUE,
  slug VARCHAR(160) NOT NULL UNIQUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS product_tags (
  product_id BIGINT NOT NULL,
  tag_id BIGINT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (product_id, tag_id),
  CONSTRAINT fk_product_tags_product FOREIGN KEY (product_id) REFERENCES products (id) ON DELETE CASCADE,
  CONSTRAINT fk_product_tags_tag FOREIGN KEY (tag_id) REFERENCES tags (id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS discounts (
  id BIGINT PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  target_type VARCHAR(20) NOT NULL,
  target_id BIGINT NOT NULL,
  percentage DECIMAL(5, 2) NOT NULL,
  starts_at DATETIME NULL,
  ends_at DATETIME NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_by BIGINT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_discounts_created_by FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE SET NULL
);

SET @tags_slug_column := (
  SELECT COUNT(*)
  FROM information_schema.columns
  WHERE table_schema = DATABASE()
    AND table_name = 'tags'
    AND column_name = 'slug'
);

SET @discounts_is_active_column := (
  SELECT COUNT(*)
  FROM information_schema.columns
  WHERE table_schema = DATABASE()
    AND table_name = 'discounts'
    AND column_name = 'is_active'
);

SET @tags_slug_sql := IF(
  @tags_slug_column = 0,
  'ALTER TABLE tags ADD COLUMN slug VARCHAR(160) NOT NULL UNIQUE',
  'SELECT 1'
);
PREPARE tags_slug_stmt FROM @tags_slug_sql;
EXECUTE tags_slug_stmt;
DEALLOCATE PREPARE tags_slug_stmt;

SET @discounts_is_active_sql := IF(
  @discounts_is_active_column = 0,
  'ALTER TABLE discounts ADD COLUMN is_active TINYINT(1) NOT NULL DEFAULT 1',
  'SELECT 1'
);
PREPARE discounts_is_active_stmt FROM @discounts_is_active_sql;
EXECUTE discounts_is_active_stmt;
DEALLOCATE PREPARE discounts_is_active_stmt;

INSERT INTO tags (id, name, slug)
SELECT 1001, 'Smartphone', 'smartphone'
WHERE NOT EXISTS (SELECT 1 FROM tags WHERE slug = 'smartphone');

INSERT INTO tags (id, name, slug)
SELECT 1002, 'Laptop', 'laptop'
WHERE NOT EXISTS (SELECT 1 FROM tags WHERE slug = 'laptop');

INSERT INTO tags (id, name, slug)
SELECT 1003, 'Audio', 'audio'
WHERE NOT EXISTS (SELECT 1 FROM tags WHERE slug = 'audio');

INSERT INTO tags (id, name, slug)
SELECT 1004, 'Wearable', 'wearable'
WHERE NOT EXISTS (SELECT 1 FROM tags WHERE slug = 'wearable');

INSERT INTO tags (id, name, slug)
SELECT 1005, 'Gaming', 'gaming'
WHERE NOT EXISTS (SELECT 1 FROM tags WHERE slug = 'gaming');

INSERT INTO product_tags (product_id, tag_id)
SELECT 1, 1001
WHERE EXISTS (SELECT 1 FROM products WHERE id = 1)
  AND EXISTS (SELECT 1 FROM tags WHERE id = 1001)
  AND NOT EXISTS (SELECT 1 FROM product_tags WHERE product_id = 1 AND tag_id = 1001);

INSERT INTO product_tags (product_id, tag_id)
SELECT 2, 1002
WHERE EXISTS (SELECT 1 FROM products WHERE id = 2)
  AND EXISTS (SELECT 1 FROM tags WHERE id = 1002)
  AND NOT EXISTS (SELECT 1 FROM product_tags WHERE product_id = 2 AND tag_id = 1002);

INSERT INTO product_tags (product_id, tag_id)
SELECT 3, 1003
WHERE EXISTS (SELECT 1 FROM products WHERE id = 3)
  AND EXISTS (SELECT 1 FROM tags WHERE id = 1003)
  AND NOT EXISTS (SELECT 1 FROM product_tags WHERE product_id = 3 AND tag_id = 1003);

INSERT INTO product_tags (product_id, tag_id)
SELECT 4, 1004
WHERE EXISTS (SELECT 1 FROM products WHERE id = 4)
  AND EXISTS (SELECT 1 FROM tags WHERE id = 1004)
  AND NOT EXISTS (SELECT 1 FROM product_tags WHERE product_id = 4 AND tag_id = 1004);

INSERT INTO product_tags (product_id, tag_id)
SELECT 5, 1003
WHERE EXISTS (SELECT 1 FROM products WHERE id = 5)
  AND EXISTS (SELECT 1 FROM tags WHERE id = 1003)
  AND NOT EXISTS (SELECT 1 FROM product_tags WHERE product_id = 5 AND tag_id = 1003);

INSERT INTO product_tags (product_id, tag_id)
SELECT 6, 1001
WHERE EXISTS (SELECT 1 FROM products WHERE id = 6)
  AND EXISTS (SELECT 1 FROM tags WHERE id = 1001)
  AND NOT EXISTS (SELECT 1 FROM product_tags WHERE product_id = 6 AND tag_id = 1001);

INSERT INTO product_tags (product_id, tag_id)
SELECT 7, 1001
WHERE EXISTS (SELECT 1 FROM products WHERE id = 7)
  AND EXISTS (SELECT 1 FROM tags WHERE id = 1001)
  AND NOT EXISTS (SELECT 1 FROM product_tags WHERE product_id = 7 AND tag_id = 1001);

INSERT INTO product_tags (product_id, tag_id)
SELECT 8, 1005
WHERE EXISTS (SELECT 1 FROM products WHERE id = 8)
  AND EXISTS (SELECT 1 FROM tags WHERE id = 1005)
  AND NOT EXISTS (SELECT 1 FROM product_tags WHERE product_id = 8 AND tag_id = 1005);

INSERT INTO product_tags (product_id, tag_id)
SELECT 9, 1001
WHERE EXISTS (SELECT 1 FROM products WHERE id = 9)
  AND EXISTS (SELECT 1 FROM tags WHERE id = 1001)
  AND NOT EXISTS (SELECT 1 FROM product_tags WHERE product_id = 9 AND tag_id = 1001);
