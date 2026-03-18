INSERT INTO roles (id, name, description)
SELECT 1, 'user', 'Utente standard del catalogo'
WHERE NOT EXISTS (SELECT 1 FROM roles WHERE id = 1 OR name = 'user');

INSERT INTO roles (id, name, description)
SELECT 2, 'admin', 'Gestore del catalogo prodotti e account'
WHERE NOT EXISTS (SELECT 1 FROM roles WHERE id = 2 OR name = 'admin');

INSERT INTO roles (id, name, description)
SELECT 3, 'superadmin', 'Amministratore completo del sistema'
WHERE NOT EXISTS (SELECT 1 FROM roles WHERE id = 3 OR name = 'superadmin');

UPDATE users
SET email = LOWER(username)
WHERE (email IS NULL OR email = '')
  AND username IS NOT NULL
  AND username <> '';

UPDATE users
SET role_id = 1
WHERE role_id IS NULL;

UPDATE users
SET profile_image = COALESCE(profile_image, CONCAT('https://ui-avatars.com/api/?name=', REPLACE(username, ' ', '+'), '&background=f97316&color=fff'))
WHERE username IS NOT NULL
  AND username <> '';

UPDATE users
SET username = 'alessio',
    email = 'alessio',
    password = '$2b$10$zpDsWHuT/CPEgIDT99mhy./.I8OPZlEYrFe6qdbyI9CwQ9Nah3cRi',
    role_id = 3,
    profile_image = COALESCE(profile_image, 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=500&q=80')
WHERE username = 'alessio' OR email = 'alessio';

UPDATE users
SET username = 'catalog-admin',
    email = 'admin@example.com',
    password = '$2b$10$h8bD7ITM4.0k9hd5w8Ot3O6Ri85Z5U3e0TE2A7n8M8Ab8m4a7lG0G',
    role_id = 2,
    profile_image = COALESCE(profile_image, 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=500&q=80')
WHERE username = 'catalog-admin' OR email = 'admin@example.com';

INSERT INTO users (id, username, email, password, role_id, profile_image)
SELECT 1773677298133, 'testuser', 'testuser@example.com', '$2b$10$O9n7Hn4t7CL1a4Qqafp2pOnfbjeRmnRVmoOSI8ym6yLlmTRL0rOha', 1,
       'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=500&q=80'
WHERE NOT EXISTS (SELECT 1 FROM users WHERE username = 'testuser' OR email = 'testuser@example.com');

UPDATE users
SET username = 'user',
    email = 'user',
    password = '$2b$10$zxm/6iEVb9rNFBiT33R2DOupbRVndQsWBwfnJm.81N46DYXaiTaTW',
    role_id = 1,
    profile_image = COALESCE(profile_image, 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=500&q=80')
WHERE username = 'user' OR email = 'user';

INSERT INTO users (id, username, email, password, role_id, profile_image)
SELECT 1773765000002, 'user', 'user', '$2b$10$zxm/6iEVb9rNFBiT33R2DOupbRVndQsWBwfnJm.81N46DYXaiTaTW', 1,
       'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=500&q=80'
WHERE NOT EXISTS (SELECT 1 FROM users WHERE username = 'user' OR email = 'user');

INSERT INTO users (id, username, email, password, role_id, profile_image)
SELECT 1773765000000, 'alessio', 'alessio', '$2b$10$zpDsWHuT/CPEgIDT99mhy./.I8OPZlEYrFe6qdbyI9CwQ9Nah3cRi', 3,
       'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=500&q=80'
WHERE NOT EXISTS (SELECT 1 FROM users WHERE username = 'alessio' OR email = 'alessio');

INSERT INTO users (id, username, email, password, role_id, profile_image)
SELECT 1773765000001, 'catalog-admin', 'admin@example.com', '$2b$10$h8bD7ITM4.0k9hd5w8Ot3O6Ri85Z5U3e0TE2A7n8M8Ab8m4a7lG0G', 2,
       'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=500&q=80'
WHERE NOT EXISTS (SELECT 1 FROM users WHERE username = 'catalog-admin' OR email = 'admin@example.com');

INSERT INTO products (id, name, description, price, image)
SELECT 1, 'Smartphone X', 'Un potente smartphone di ultima generazione con fotocamera avanzata e display OLED immersivo.', 799.99,
       'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&w=900&q=80'
WHERE NOT EXISTS (SELECT 1 FROM products WHERE id = 1);

INSERT INTO products (id, name, description, price, image)
SELECT 2, 'Laptop Pro', 'Notebook premium per lavoro creativo, multitasking e sessioni di gaming impegnative.', 1299.00,
       'https://images.unsplash.com/photo-1496181133206-80ce9b88a853?auto=format&fit=crop&w=900&q=80'
WHERE NOT EXISTS (SELECT 1 FROM products WHERE id = 2);

INSERT INTO products (id, name, description, price, image)
SELECT 3, 'Cuffie Wireless', 'Cuffie over-ear con cancellazione del rumore e autonomia pensata per tutta la giornata.', 199.50,
       'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=900&q=80'
WHERE NOT EXISTS (SELECT 1 FROM products WHERE id = 3);

INSERT INTO products (id, name, description, price, image)
SELECT 4, 'Smartwatch Orbit', 'Smartwatch sportivo con GPS, sensore cardiaco e notifiche intelligenti.', 249.00,
       'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=900&q=80'
WHERE NOT EXISTS (SELECT 1 FROM products WHERE id = 4);

INSERT INTO products (id, name, description, price, image)
SELECT 5, 'Speaker Beam', 'Speaker bluetooth compatto con bassi profondi e design da salotto moderno.', 119.90,
       'https://images.unsplash.com/photo-1545454675-3531b543be5d?auto=format&fit=crop&w=900&q=80'
WHERE NOT EXISTS (SELECT 1 FROM products WHERE id = 5);

INSERT INTO products (id, name, description, price, image)
SELECT 6, 'Camera Snap', 'Mirrorless leggera per creators, con autofocus rapido e video 4K fluidi.', 899.00,
       'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=900&q=80'
WHERE NOT EXISTS (SELECT 1 FROM products WHERE id = 6);

INSERT INTO products (id, name, description, price, image)
SELECT 7, 'Tablet Air', 'Tablet sottile con penna digitale, perfetto per note, studio e contenuti multimediali.', 549.99,
       'https://images.unsplash.com/photo-1544244015-0df4b3ffc6b0?auto=format&fit=crop&w=900&q=80'
WHERE NOT EXISTS (SELECT 1 FROM products WHERE id = 7);

INSERT INTO products (id, name, description, price, image)
SELECT 8, 'Console Nova', 'Console domestica con grafica di nuova generazione e giochi esclusivi.', 499.00,
       'https://images.unsplash.com/photo-1606144042614-b2417e99c4e3?auto=format&fit=crop&w=900&q=80'
WHERE NOT EXISTS (SELECT 1 FROM products WHERE id = 8);

INSERT INTO products (id, name, description, price, image)
SELECT 9, 'Router Mesh Max', 'Sistema Wi-Fi mesh tri-band per copertura veloce e stabile in tutta la casa.', 179.00,
       'https://images.unsplash.com/photo-1647427060118-4911c9821b82?auto=format&fit=crop&w=900&q=80'
WHERE NOT EXISTS (SELECT 1 FROM products WHERE id = 9);
