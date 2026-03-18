const express = require('express');
const cors = require('cors');
const fsSync = require('fs');
const fs = require('fs/promises');
const path = require('path');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const mysql = require('mysql2/promise');

const envPath = path.join(__dirname, '..', '.env');

const loadEnvFile = () => {
  if (!fsSync.existsSync(envPath)) {
    return;
  }

  const envContent = fsSync.readFileSync(envPath, 'utf8');
  for (const line of envContent.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) {
      continue;
    }

    const separatorIndex = trimmed.indexOf('=');
    if (separatorIndex === -1) {
      continue;
    }

    const key = trimmed.slice(0, separatorIndex).trim();
    const value = trimmed.slice(separatorIndex + 1).trim();

    if (key && process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
};

loadEnvFile();

const app = express();
const HOST = process.env.HOST || '127.0.0.1';
const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';
const corsOrigins = (process.env.CORS_ORIGIN || '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

const authConfig = {
  jwtSecret: process.env.JWT_SECRET || (!isProduction ? 'mock-test-secret' : ''),
  passwordPepper: process.env.PASSWORD_PEPPER || (!isProduction ? 'mock-test-pepper' : ''),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '1h',
  bcryptRounds: Math.max(Number(process.env.BCRYPT_ROUNDS) || 10, 10)
};

const imageConfig = {
  providerUrl: process.env.FREE_IMAGE_PROVIDER_URL || 'https://image.pollinations.ai/prompt',
  providerToken: process.env.FREE_IMAGE_PROVIDER_TOKEN || '',
  model: process.env.FREE_IMAGE_MODEL || 'flux',
  width: Math.max(Number(process.env.FREE_IMAGE_WIDTH) || 1024, 256),
  height: Math.max(Number(process.env.FREE_IMAGE_HEIGHT) || 1024, 256)
};

const ROLE = {
  user: 'user',
  admin: 'admin',
  superadmin: 'superadmin'
};

const DISCOUNT_TARGET = {
  product: 'product',
  tag: 'tag'
};

const MANAGER_ROLES = [ROLE.admin, ROLE.superadmin];

const baseDbConfig = {
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'testdb',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  multipleStatements: true
};

const sqlDir = path.join(__dirname, '..', 'sql');
let dbConfig = { ...baseDbConfig };
let pool;
let server;

const appState = {
  bootstrapped: false,
  startedAt: null
};

app.use(cors(corsOrigins.length ? { origin: corsOrigins } : undefined));
app.use(express.json({ limit: '10mb' }));

const logInfo = (message, details) => {
  if (details) {
    console.log(`[INFO] ${message}`, details);
    return;
  }
  console.log(`[INFO] ${message}`);
};

const logError = (message, error) => {
  console.error(`[ERROR] ${message}`, error);
};

const sendError = (res, status, message, code) => (
  res.status(status).json({ message, code })
);

const normalizeString = (value) => typeof value === 'string' ? value.trim() : '';
const normalizeEmail = (value) => normalizeString(value).toLowerCase();
const isEmailFormatValid = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizeEmail(value));
const normalizeOptionalString = (value) => {
  const normalized = normalizeString(value);
  return normalized || null;
};
const mailConfig = {
  mode: normalizeString(process.env.MAIL_MODE).toLowerCase() || (process.env.RESEND_API_KEY ? 'resend' : 'log'),
  resendApiKey: normalizeString(process.env.RESEND_API_KEY),
  from: normalizeString(process.env.MAIL_FROM) || 'onboarding@resend.dev',
  appBaseUrl: normalizeString(process.env.APP_BASE_URL) || 'http://localhost:4200',
  verificationTtlMinutes: Math.max(Number(process.env.EMAIL_VERIFICATION_TTL_MINUTES) || 10, 1),
  verificationResendCooldownSeconds: Math.max(Number(process.env.EMAIL_VERIFICATION_RESEND_COOLDOWN_SECONDS) || 60, 10),
  verificationMaxAttempts: Math.max(Number(process.env.EMAIL_VERIFICATION_MAX_ATTEMPTS) || 5, 1)
};
const buildVerificationCode = () => String(Math.floor(100000 + Math.random() * 900000));
const hashVerificationCode = (code) => (
  crypto.createHash('sha256').update(`${normalizeString(code)}:${authConfig.passwordPepper}`).digest('hex')
);
const buildVerificationExpiry = () => {
  const expiresAt = new Date();
  expiresAt.setMinutes(expiresAt.getMinutes() + mailConfig.verificationTtlMinutes);
  return expiresAt;
};
const isVerificationExpired = (expiresAt) => !expiresAt || new Date(expiresAt).getTime() <= Date.now();
const getVerificationCooldownRemaining = (sentAt) => {
  if (!sentAt) {
    return 0;
  }

  const remaining = Math.ceil(
    (new Date(sentAt).getTime() + (mailConfig.verificationResendCooldownSeconds * 1000) - Date.now()) / 1000
  );
  return remaining > 0 ? remaining : 0;
};
const normalizeIdArray = (value) => {
  const source = Array.isArray(value) ? value : [];
  return [...new Set(source
    .map((entry) => Number(entry))
    .filter((entry) => Number.isInteger(entry) && entry > 0))];
};
const buildSlug = (value) => normalizeString(value)
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/^-+|-+$/g, '');

const applyPasswordPepper = (password) => `${normalizeString(password)}${authConfig.passwordPepper}`;

const buildDefaultProfileImage = (name) => (
  `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=f97316&color=fff`
);

const sendVerificationEmail = async (email, username, code) => {
  const verificationUrl = `${mailConfig.appBaseUrl.replace(/\/+$/, '')}/verify-email?email=${encodeURIComponent(email)}`;
  const html = `
    <div style="font-family:Arial,sans-serif;line-height:1.6;color:#111827">
      <h2 style="margin-bottom:12px">Ciao ${username},</h2>
      <p>Per attivare il tuo account usa questo codice di verifica:</p>
      <p style="font-size:32px;font-weight:700;letter-spacing:6px;margin:18px 0;color:#c2410c">${code}</p>
      <p>Il codice scade tra ${mailConfig.verificationTtlMinutes} minuti.</p>
      <p>Pagina di verifica: <a href="${verificationUrl}">${verificationUrl}</a></p>
    </div>
  `;

  if (mailConfig.mode !== 'resend') {
    logInfo('Codice verifica email generato in modalita log', { email, username, code });
    return { devCode: code };
  }

  if (!mailConfig.resendApiKey) {
    throw new Error('RESEND_API_KEY non configurata');
  }

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${mailConfig.resendApiKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      from: mailConfig.from,
      to: [email],
      subject: 'Verifica il tuo account',
      html
    })
  });

  if (!response.ok) {
    const errorBody = await response.text();
    throw new Error(`Invio email fallito: ${response.status} ${errorBody}`);
  }

  return {};
};

const mapUser = (row) => ({
  id: row.id,
  username: row.username,
  email: row.email,
  role: row.role,
  profileImage: row.profile_image,
  createdAt: row.created_at,
  emailVerified: Boolean(row.email_verified ?? 1),
  averageRating: Number(row.average_rating ?? 0),
  reviewCount: Number(row.review_count ?? 0)
});

const mapTag = (row) => ({
  id: row.id,
  name: row.name,
  slug: row.slug,
  createdAt: row.created_at
});

const mapAttribute = (row) => ({
  id: row.id,
  name: row.name,
  slug: row.slug,
  hex: row.hex ?? null,
  createdAt: row.created_at
});

const validateCredentials = (identifier, password) => {
  const normalizedIdentifier = normalizeString(identifier);
  const normalizedPassword = normalizeString(password);

  if (!normalizedIdentifier || !normalizedPassword) {
    return { message: 'Email o username e password sono obbligatori' };
  }

  if (normalizedIdentifier.length < 3) {
    return { message: 'Email o username deve contenere almeno 3 caratteri' };
  }

  if (normalizedPassword.length < 4) {
    return { message: 'La password deve contenere almeno 4 caratteri' };
  }

  return {
    identifier: normalizedIdentifier,
    password: normalizedPassword
  };
};

const validateRegistration = (username, email, password) => {
  const normalizedUsername = normalizeString(username);
  const normalizedEmail = normalizeEmail(email);
  const normalizedPassword = normalizeString(password);

  if (!normalizedUsername || !normalizedEmail || !normalizedPassword) {
    return { message: 'Username, email e password sono obbligatori' };
  }

  if (normalizedUsername.length < 3) {
    return { message: 'Lo username deve contenere almeno 3 caratteri' };
  }

  if (normalizedEmail.length < 3) {
    return { message: 'L email deve contenere almeno 3 caratteri' };
  }

  if (!isEmailFormatValid(normalizedEmail)) {
    return { message: 'Inserisci un indirizzo email valido' };
  }

  if (normalizedPassword.length < 6) {
    return { message: 'La password deve contenere almeno 6 caratteri' };
  }

  return {
    username: normalizedUsername,
    email: normalizedEmail,
    password: normalizedPassword
  };
};

const validateProfileUpdate = (username, email, profileImage) => {
  const normalizedUsername = normalizeString(username);
  const normalizedEmail = normalizeEmail(email);
  const normalizedProfileImage = normalizeString(profileImage);

  if (!normalizedUsername || !normalizedEmail) {
    return { message: 'Username ed email sono obbligatori' };
  }

  if (normalizedUsername.length < 3) {
    return { message: 'Lo username deve contenere almeno 3 caratteri' };
  }

  if (!isEmailFormatValid(normalizedEmail)) {
    return { message: 'Inserisci un indirizzo email valido' };
  }

  return {
    username: normalizedUsername,
    email: normalizedEmail,
    profileImage: normalizedProfileImage || buildDefaultProfileImage(normalizedUsername)
  };
};

const validateManagedAccount = (username, email, password, role) => {
  const registration = validateRegistration(username, email, password);
  if (registration.message) {
    return registration;
  }

  const normalizedRole = normalizeString(role);
  if (![ROLE.user, ROLE.admin].includes(normalizedRole)) {
    return { message: 'Il ruolo deve essere user o admin' };
  }

  return {
    ...registration,
    role: normalizedRole
  };
};

const validateProductPayload = (payload) => {
  const name = normalizeString(payload.name);
  const description = normalizeString(payload.description);
  const image = normalizeString(payload.image);
  const price = Number(payload.price);
  const stock = Number(payload.stock);
  const tagIds = normalizeIdArray(payload.tagIds);
  const colorId = payload.colorId ? Number(payload.colorId) : null;
  const materialId = payload.materialId ? Number(payload.materialId) : null;

  if (!name || !description || !image || Number.isNaN(price)) {
    return { message: 'Nome, descrizione, prezzo e immagine sono obbligatori' };
  }

  if (name.length < 3) {
    return { message: 'Il nome deve contenere almeno 3 caratteri' };
  }

  if (description.length < 10) {
    return { message: 'La descrizione deve contenere almeno 10 caratteri' };
  }

  if (image.length < 10) {
    return { message: 'L immagine del prodotto non e valida' };
  }

  if (price <= 0) {
    return { message: 'Il prezzo deve essere maggiore di zero' };
  }

  if (!Number.isInteger(stock) || stock < 0) {
    return { message: 'Lo stock deve essere un numero intero maggiore o uguale a zero' };
  }

  if (!colorId || !materialId) {
    return { message: 'Colore e materiale sono obbligatori' };
  }

  return {
    product: {
      name,
      description,
      image,
      price: Number(price.toFixed(2)),
      stock,
      tagIds,
      colorId,
      materialId
    }
  };
};

const validateImageGenerationPayload = (payload) => {
  const name = normalizeString(payload.name);
  const description = normalizeString(payload.description);

  if (!name || !description) {
    return { message: 'Nome e descrizione sono obbligatori per generare l immagine' };
  }

  if (name.length < 3) {
    return { message: 'Il nome deve contenere almeno 3 caratteri' };
  }

  if (description.length < 10) {
    return { message: 'La descrizione deve contenere almeno 10 caratteri' };
  }

  return { name, description };
};

const validateTagPayload = (payload) => {
  const name = normalizeString(payload.name);
  if (name.length < 2) {
    return { message: 'Il tag deve contenere almeno 2 caratteri' };
  }

  const slug = buildSlug(payload.slug || name);
  if (slug.length < 2) {
    return { message: 'Lo slug del tag non e valido' };
  }

  return { tag: { name, slug } };
};

const validateDiscountPayload = (payload) => {
  const targetType = normalizeString(payload.targetType);
  const targetIds = normalizeIdArray(payload.targetIds);
  const percentage = Number(payload.percentage);
  const name = normalizeOptionalString(payload.name);
  const startsAt = normalizeOptionalString(payload.startsAt);
  const endsAt = normalizeOptionalString(payload.endsAt);
  const isActive = payload.isActive === undefined ? true : Boolean(payload.isActive);

  if (![DISCOUNT_TARGET.product, DISCOUNT_TARGET.tag].includes(targetType)) {
    return { message: 'Il targetType deve essere product o tag' };
  }

  if (!targetIds.length) {
    return { message: 'Seleziona almeno un elemento a cui applicare lo sconto' };
  }

  if (Number.isNaN(percentage) || percentage <= 0 || percentage > 90) {
    return { message: 'La percentuale di sconto deve essere compresa tra 0.01 e 90' };
  }

  if (startsAt && Number.isNaN(Date.parse(startsAt))) {
    return { message: 'La data di inizio non e valida' };
  }

  if (endsAt && Number.isNaN(Date.parse(endsAt))) {
    return { message: 'La data di fine non e valida' };
  }

  if (startsAt && endsAt && new Date(startsAt) > new Date(endsAt)) {
    return { message: 'La data di fine deve essere successiva alla data di inizio' };
  }

  return {
    discount: {
      name,
      targetType,
      targetIds,
      percentage: Number(percentage.toFixed(2)),
      startsAt,
      endsAt,
      isActive
    }
  };
};

const validateAttributePayload = (payload, type) => {
  const name = normalizeString(payload.name);
  if (name.length < 2) {
    return { message: `${type} deve contenere almeno 2 caratteri` };
  }

  const slug = buildSlug(payload.slug || name);
  if (slug.length < 2) {
    return { message: `Lo slug di ${type} non e valido` };
  }

  return {
    attribute: {
      name,
      slug,
      hex: normalizeOptionalString(payload.hex)
    }
  };
};

const validateReviewPayload = (payload) => {
  const rating = Number(payload.rating);
  const comment = normalizeOptionalString(payload.comment);

  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return { message: 'La valutazione deve essere un numero intero tra 1 e 5' };
  }

  if (comment && comment.length > 1200) {
    return { message: 'Il commento non puo superare 1200 caratteri' };
  }

  return {
    review: {
      rating,
      comment
    }
  };
};

const validateCheckoutPayload = (payload) => {
  const items = Array.isArray(payload.items) ? payload.items : [];
  const customerName = normalizeString(payload.customerName);
  const email = normalizeEmail(payload.email);
  const address = normalizeString(payload.address);
  const city = normalizeString(payload.city);
  const zipCode = normalizeString(payload.zipCode);
  const paymentMethod = normalizeString(payload.paymentMethod);
  const notes = normalizeString(payload.notes);

  const normalizedItems = items.map((item) => ({
    productId: Number(item.productId),
    quantity: Number(item.quantity)
  })).filter((item) => Number.isInteger(item.productId) && item.productId > 0 && Number.isInteger(item.quantity) && item.quantity > 0);

  if (!customerName || !email || !address || !city || !zipCode || !paymentMethod) {
    return { message: 'I dati del checkout sono obbligatori' };
  }

  if (!normalizedItems.length) {
    return { message: 'Il carrello e vuoto o non valido' };
  }

  return {
    checkout: {
      customerName,
      email,
      address,
      city,
      zipCode,
      paymentMethod,
      notes,
      items: normalizedItems
    }
  };
};

const ensureSecurityConfig = () => {
  if (!authConfig.jwtSecret || !authConfig.passwordPepper) {
    throw new Error('JWT_SECRET e PASSWORD_PEPPER sono obbligatori in questo ambiente');
  }
};

const hashPassword = async (password) => (
  bcrypt.hash(applyPasswordPepper(password), authConfig.bcryptRounds)
);

const verifyPassword = async (password, passwordHash) => {
  const pepperedPassword = applyPasswordPepper(password);
  const matchesPepperedHash = await bcrypt.compare(pepperedPassword, passwordHash);

  if (matchesPepperedHash) {
    return { valid: true, needsUpgrade: false };
  }

  const matchesLegacyHash = await bcrypt.compare(normalizeString(password), passwordHash);
  return {
    valid: matchesLegacyHash,
    needsUpgrade: matchesLegacyHash
  };
};

const buildProductImagePrompt = ({ name, description }) => (
  [
    'Create a polished ecommerce product image.',
    `Product name: ${name}.`,
    `Product description: ${description}.`,
    'Style: premium catalog photo, clean studio lighting, centered subject, realistic materials, modern commercial look.',
    'Do not include text, labels, watermarks, logos, UI elements, price tags, or multiple unrelated objects.',
    'Use a clean background that fits an online product catalog.'
  ].join(' ')
);

const generateProductImage = async ({ name, description }) => {
  const prompt = buildProductImagePrompt({ name, description });
  const requestUrl = new URL(`${imageConfig.providerUrl.replace(/\/$/, '')}/${encodeURIComponent(prompt)}`);
  requestUrl.searchParams.set('model', imageConfig.model);
  requestUrl.searchParams.set('width', String(imageConfig.width));
  requestUrl.searchParams.set('height', String(imageConfig.height));
  requestUrl.searchParams.set('nologo', 'true');

  const headers = {};
  if (imageConfig.providerToken) {
    headers.Authorization = `Bearer ${imageConfig.providerToken}`;
  }

  const response = await fetch(requestUrl, { headers });

  if (!response.ok) {
    const bodyText = await response.text();
    const error = new Error(bodyText || 'Generazione immagine non riuscita');
    error.code = 'IMAGE_PROVIDER_ERROR';
    throw error;
  }

  const contentType = response.headers.get('content-type') || 'image/jpeg';
  if (!contentType.startsWith('image/')) {
    const error = new Error(`Il provider ha restituito un contenuto non immagine: ${contentType}`);
    error.code = 'IMAGE_PROVIDER_INVALID_CONTENT_TYPE';
    throw error;
  }

  const imageBuffer = Buffer.from(await response.arrayBuffer());

  if (!imageBuffer.length) {
    const error = new Error('Il provider non ha restituito un immagine valida');
    error.code = 'IMAGE_PROVIDER_INVALID_RESPONSE';
    throw error;
  }

  return `data:${contentType};base64,${imageBuffer.toString('base64')}`;
};

const initializeDatabase = async () => {
  logInfo('Bootstrap database iniziato');
  const sqlFiles = (await fs.readdir(sqlDir))
    .filter((file) => file.endsWith('.sql'))
    .sort();

  for (const file of sqlFiles) {
    const sql = await fs.readFile(path.join(sqlDir, file), 'utf8');
    if (sql.trim()) {
      logInfo(`Esecuzione script SQL ${file}`);
      await pool.query(sql);
    }
  }

  appState.bootstrapped = true;
  logInfo('Bootstrap database completato');
};

const resolveDatabaseConnection = async () => {
  logInfo('Connessione MySQL in corso', {
    host: baseDbConfig.host,
    port: baseDbConfig.port,
    database: baseDbConfig.database
  });
  pool = mysql.createPool(baseDbConfig);
  const connection = await pool.getConnection();
  await connection.ping();
  connection.release();
  dbConfig = { ...baseDbConfig };
  logInfo('Connessione MySQL verificata');
};

const authenticateToken = (req, res, next) => {
  const authHeader = req.headers.authorization;
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return sendError(res, 401, 'Token mancante', 'AUTH_MISSING_TOKEN');
  }

  return jwt.verify(token, authConfig.jwtSecret, (err, user) => {
    if (err) {
      return sendError(res, 403, 'Token non valido o scaduto', 'AUTH_INVALID_TOKEN');
    }

    req.user = user;
    return next();
  });
};

const authorizeRoles = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return sendError(res, 403, 'Permessi insufficienti', 'AUTH_FORBIDDEN');
  }

  return next();
};

const fetchRoleId = async (roleName) => {
  const [roleRows] = await pool.query('SELECT id FROM roles WHERE name = ? LIMIT 1', [roleName]);
  return roleRows[0]?.id;
};

const fetchUserForVerificationByEmail = async (email) => {
  const [rows] = await pool.query(
    `SELECT users.id, users.username, users.email, users.email_verified, users.verification_code_hash,
            users.verification_code_expires_at, users.verification_attempts, users.verification_sent_at
     FROM users
     WHERE users.email = ?
     LIMIT 1`,
    [normalizeEmail(email)]
  );
  return rows[0];
};

const saveVerificationCode = async (executor, userId, code) => {
  const codeHash = hashVerificationCode(code);
  const expiresAt = buildVerificationExpiry();

  await executor.query(
    `UPDATE users
     SET verification_code_hash = ?, verification_code_expires_at = ?, verification_attempts = 0, verification_sent_at = NOW()
     WHERE id = ?`,
    [codeHash, expiresAt, userId]
  );

  return expiresAt;
};

const fetchUserById = async (id) => {
  const [rows] = await pool.query(
    `SELECT users.id, users.username, users.email, users.profile_image, users.created_at, users.email_verified, roles.name AS role,
            COALESCE(review_stats.average_rating, 0) AS average_rating,
            COALESCE(review_stats.review_count, 0) AS review_count
     FROM users
     INNER JOIN roles ON roles.id = users.role_id
     LEFT JOIN (
       SELECT reviews.user_id,
              ROUND(AVG(reviews.rating), 2) AS average_rating,
              COUNT(*) AS review_count
       FROM reviews
       GROUP BY reviews.user_id
     ) AS review_stats ON review_stats.user_id = users.id
     WHERE users.id = ?
     LIMIT 1`,
    [id]
  );
  return rows[0];
};

const fetchAllTags = async () => {
  const [rows] = await pool.query('SELECT id, name, slug, created_at FROM tags ORDER BY name ASC');
  return rows.map(mapTag);
};

const fetchAllColors = async () => {
  const [rows] = await pool.query('SELECT id, name, slug, hex, created_at FROM colors ORDER BY name ASC');
  return rows.map(mapAttribute);
};

const fetchAllMaterials = async () => {
  const [rows] = await pool.query('SELECT id, name, slug, created_at FROM materials ORDER BY name ASC');
  return rows.map(mapAttribute);
};

const fetchDiscountRows = async () => {
  const [rows] = await pool.query(
    `SELECT discounts.id, discounts.name, discounts.target_type, discounts.target_id, discounts.percentage,
            discounts.starts_at, discounts.ends_at, discounts.is_active, discounts.created_at,
            creator.username AS created_by_username,
            products.name AS product_name,
            tags.name AS tag_name
     FROM discounts
     LEFT JOIN users AS creator ON creator.id = discounts.created_by
     LEFT JOIN products ON products.id = discounts.target_id AND discounts.target_type = 'product'
     LEFT JOIN tags ON tags.id = discounts.target_id AND discounts.target_type = 'tag'
     ORDER BY discounts.created_at DESC`
  );
  return rows;
};

const isDiscountActive = (discount, now = new Date()) => {
  if (!discount.is_active) {
    return false;
  }

  if (discount.starts_at && new Date(discount.starts_at) > now) {
    return false;
  }

  if (discount.ends_at && new Date(discount.ends_at) < now) {
    return false;
  }

  return true;
};

const mapDiscount = (row) => ({
  id: row.id,
  name: row.name,
  targetType: row.target_type,
  targetId: row.target_id,
  percentage: Number(row.percentage),
  startsAt: row.starts_at,
  endsAt: row.ends_at,
  isActive: Boolean(row.is_active),
  status: isDiscountActive(row) ? 'active' : 'inactive',
  createdAt: row.created_at,
  createdByUsername: row.created_by_username,
  productName: row.product_name,
  tagName: row.tag_name
});

const applyProductPricing = (productRow, tags, activeDiscounts, color, material, reviewSummary) => {
  const productDiscount = activeDiscounts.find((discount) => (
    discount.target_type === DISCOUNT_TARGET.product && Number(discount.target_id) === Number(productRow.id)
  ));

  const tagDiscount = activeDiscounts.find((discount) => (
    discount.target_type === DISCOUNT_TARGET.tag && tags.some((tag) => Number(tag.id) === Number(discount.target_id))
  ));

  const winningDiscount = productDiscount || tagDiscount || null;
  const originalPrice = Number(productRow.price);
  const discountPercentage = winningDiscount ? Number(winningDiscount.percentage) : 0;
  const finalPrice = Number((originalPrice * (1 - (discountPercentage / 100))).toFixed(2));

  return {
    id: productRow.id,
    name: productRow.name,
    description: productRow.description,
    image: productRow.image,
    price: originalPrice,
    originalPrice,
    finalPrice: winningDiscount ? finalPrice : originalPrice,
    hasActiveDiscount: Boolean(winningDiscount),
    discountPercentage,
    discountSource: winningDiscount ? winningDiscount.target_type : null,
    createdAt: productRow.created_at,
    updatedAt: productRow.updated_at,
    tags,
    stock: Number(productRow.stock ?? 0),
    isAvailable: Number(productRow.stock ?? 0) > 0,
    color,
    material,
    averageRating: Number(reviewSummary?.averageRating ?? 0),
    reviewCount: Number(reviewSummary?.reviewCount ?? 0)
  };
};

const fetchReviewSummaries = async (productIds) => {
  if (!productIds.length) {
    return new Map();
  }

  const placeholders = productIds.map(() => '?').join(', ');
  const [rows] = await pool.query(
    `SELECT product_id,
            ROUND(AVG(rating), 2) AS average_rating,
            COUNT(*) AS review_count
     FROM reviews
     WHERE product_id IN (${placeholders})
     GROUP BY product_id`,
    productIds
  );

  return new Map(rows.map((row) => [
    Number(row.product_id),
    {
      averageRating: Number(row.average_rating ?? 0),
      reviewCount: Number(row.review_count ?? 0)
    }
  ]));
};

const fetchProductReviews = async (productId) => {
  const [rows] = await pool.query(
    `SELECT reviews.id, reviews.product_id, reviews.rating, reviews.comment, reviews.created_at, reviews.updated_at,
            users.id AS user_id, users.username, users.profile_image
     FROM reviews
     INNER JOIN users ON users.id = reviews.user_id
     WHERE reviews.product_id = ?
     ORDER BY reviews.updated_at DESC, reviews.created_at DESC`,
    [productId]
  );

  return rows.map((row) => ({
    id: row.id,
    productId: Number(row.product_id),
    rating: Number(row.rating),
    comment: row.comment || '',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    user: {
      id: Number(row.user_id),
      username: row.username,
      profileImage: row.profile_image
    }
  }));
};

const fetchUserReviews = async (userId) => {
  const [rows] = await pool.query(
    `SELECT reviews.id, reviews.product_id, reviews.rating, reviews.comment, reviews.created_at, reviews.updated_at
     FROM reviews
     WHERE reviews.user_id = ?
     ORDER BY reviews.updated_at DESC, reviews.created_at DESC`,
    [userId]
  );

  return rows.map((row) => ({
    id: Number(row.id),
    productId: Number(row.product_id),
    rating: Number(row.rating),
    comment: row.comment || '',
    createdAt: row.created_at,
    updatedAt: row.updated_at
  }));
};

const fetchDashboardStats = async () => {
  const [
    userTotalsRows,
    userRoleRows,
    productTotalsRows,
    stockRows,
    discountRows,
    wishlistRows,
    reviewRows,
    topWishlistedRows,
    topRatedRows,
    ordersSummaryRows,
    ordersByDayRows,
    reviewsByRatingRows
  ] = await Promise.all([
    pool.query(
      `SELECT COUNT(*) AS total_users,
              SUM(CASE WHEN roles.name = 'admin' THEN 1 ELSE 0 END) AS admin_users,
              SUM(CASE WHEN roles.name = 'superadmin' THEN 1 ELSE 0 END) AS superadmin_users,
              SUM(CASE WHEN roles.name = 'user' THEN 1 ELSE 0 END) AS standard_users
       FROM users
       INNER JOIN roles ON roles.id = users.role_id`
    ),
    pool.query(
      `SELECT roles.name AS role, COUNT(*) AS total
       FROM users
       INNER JOIN roles ON roles.id = users.role_id
       GROUP BY roles.name
       ORDER BY total DESC`
    ),
    pool.query(
      `SELECT COUNT(*) AS total_products,
              SUM(CASE WHEN stock = 0 THEN 1 ELSE 0 END) AS out_of_stock,
              SUM(CASE WHEN stock BETWEEN 1 AND 5 THEN 1 ELSE 0 END) AS low_stock
       FROM products`
    ),
    pool.query(
      `SELECT
         SUM(CASE WHEN stock = 0 THEN 1 ELSE 0 END) AS out_of_stock,
         SUM(CASE WHEN stock BETWEEN 1 AND 5 THEN 1 ELSE 0 END) AS low_stock,
         SUM(CASE WHEN stock > 5 THEN 1 ELSE 0 END) AS healthy_stock
       FROM products`
    ),
    pool.query(
      `SELECT COUNT(*) AS total_discounts,
              SUM(CASE
                    WHEN is_active = 1
                     AND (starts_at IS NULL OR starts_at <= NOW())
                     AND (ends_at IS NULL OR ends_at >= NOW())
                    THEN 1 ELSE 0 END) AS active_discounts
       FROM discounts`
    ),
    pool.query('SELECT COUNT(*) AS total_wishlist_entries FROM wishlists'),
    pool.query('SELECT COUNT(*) AS total_reviews, ROUND(AVG(rating), 2) AS average_rating FROM reviews'),
    pool.query(
      `SELECT products.id, products.name, COUNT(*) AS total
       FROM wishlists
       INNER JOIN products ON products.id = wishlists.product_id
       GROUP BY products.id, products.name
       ORDER BY total DESC, products.name ASC
       LIMIT 5`
    ),
    pool.query(
      `SELECT products.id, products.name,
              ROUND(AVG(reviews.rating), 2) AS average_rating,
              COUNT(*) AS review_count
       FROM reviews
       INNER JOIN products ON products.id = reviews.product_id
       GROUP BY products.id, products.name
       HAVING COUNT(*) > 0
       ORDER BY average_rating DESC, review_count DESC, products.name ASC
       LIMIT 5`
    ),
    pool.query(
      `SELECT COUNT(*) AS total_orders, COALESCE(SUM(total), 0) AS total_revenue
       FROM orders`
    ),
    pool.query(
      `SELECT DATE_FORMAT(created_at, '%Y-%m-%d') AS day,
              COUNT(*) AS total_orders,
              COALESCE(SUM(total), 0) AS revenue
       FROM orders
       WHERE created_at >= DATE_SUB(NOW(), INTERVAL 6 DAY)
       GROUP BY DATE_FORMAT(created_at, '%Y-%m-%d')
       ORDER BY day ASC`
    ),
    pool.query(
      `SELECT rating, COUNT(*) AS total
       FROM reviews
       GROUP BY rating
       ORDER BY rating ASC`
    )
  ]);

  const userTotals = userTotalsRows[0][0] || {};
  const productTotals = productTotalsRows[0][0] || {};
  const stockTotals = stockRows[0][0] || {};
  const discountTotals = discountRows[0][0] || {};
  const wishlistTotals = wishlistRows[0][0] || {};
  const reviewTotals = reviewRows[0][0] || {};
  const ordersTotals = ordersSummaryRows[0][0] || {};

  return {
    summary: {
      totalUsers: Number(userTotals.total_users ?? 0),
      standardUsers: Number(userTotals.standard_users ?? 0),
      adminUsers: Number(userTotals.admin_users ?? 0),
      superadminUsers: Number(userTotals.superadmin_users ?? 0),
      totalProducts: Number(productTotals.total_products ?? 0),
      outOfStockProducts: Number(productTotals.out_of_stock ?? 0),
      lowStockProducts: Number(productTotals.low_stock ?? 0),
      totalDiscounts: Number(discountTotals.total_discounts ?? 0),
      activeDiscounts: Number(discountTotals.active_discounts ?? 0),
      wishlistEntries: Number(wishlistTotals.total_wishlist_entries ?? 0),
      totalReviews: Number(reviewTotals.total_reviews ?? 0),
      averageReviewRating: Number(reviewTotals.average_rating ?? 0),
      totalOrders: Number(ordersTotals.total_orders ?? 0),
      totalRevenue: Number(ordersTotals.total_revenue ?? 0)
    },
    usersByRole: userRoleRows[0].map((row) => ({
      label: row.role,
      value: Number(row.total)
    })),
    stockDistribution: [
      { label: 'Esauriti', value: Number(stockTotals.out_of_stock ?? 0) },
      { label: 'Basso stock', value: Number(stockTotals.low_stock ?? 0) },
      { label: 'Stock ok', value: Number(stockTotals.healthy_stock ?? 0) }
    ],
    topWishlistedProducts: topWishlistedRows[0].map((row) => ({
      id: Number(row.id),
      name: row.name,
      value: Number(row.total)
    })),
    topRatedProducts: topRatedRows[0].map((row) => ({
      id: Number(row.id),
      name: row.name,
      averageRating: Number(row.average_rating ?? 0),
      reviewCount: Number(row.review_count ?? 0)
    })),
    ordersByDay: ordersByDayRows[0].map((row) => ({
      day: row.day,
      totalOrders: Number(row.total_orders),
      revenue: Number(row.revenue)
    })),
    reviewsByRating: reviewsByRatingRows[0].map((row) => ({
      rating: Number(row.rating),
      total: Number(row.total)
    }))
  };
};

const fetchProductsWithPricing = async (options = {}) => {
  const search = normalizeString(options.search);
  const tagIds = normalizeIdArray(options.tagIds);
  const colorIds = normalizeIdArray(options.colorIds);
  const materialIds = normalizeIdArray(options.materialIds);
  const onlyDiscounted = options.onlyDiscounted === true;

  const [productRows] = await pool.query(
    `SELECT products.id, products.name, products.description, products.price, products.image,
            products.stock, products.color_id, products.material_id,
            products.created_at, products.updated_at
     FROM products
     ORDER BY products.updated_at DESC, products.id DESC`
  );

  if (!productRows.length) {
    return [];
  }

  const productIds = productRows.map((row) => row.id);
  const placeholders = productIds.map(() => '?').join(', ');

  const [tagRows] = await pool.query(
    `SELECT product_tags.product_id, tags.id, tags.name, tags.slug
     FROM product_tags
     INNER JOIN tags ON tags.id = product_tags.tag_id
     WHERE product_tags.product_id IN (${placeholders})
     ORDER BY tags.name ASC`,
    productIds
  );

  const [colorRows] = await pool.query(
    `SELECT id, name, slug, hex
     FROM colors
     WHERE id IN (
      SELECT DISTINCT color_id
      FROM products
      WHERE id IN (${placeholders}) AND color_id IS NOT NULL
     )`,
    productIds
  );

  const [materialRows] = await pool.query(
    `SELECT id, name, slug
     FROM materials
     WHERE id IN (
      SELECT DISTINCT material_id
      FROM products
      WHERE id IN (${placeholders}) AND material_id IS NOT NULL
     )`,
    productIds
  );

  const reviewSummaryByProductId = await fetchReviewSummaries(productIds);

  const discountRows = await fetchDiscountRows();
  const activeDiscounts = discountRows.filter((discount) => isDiscountActive(discount));

  const tagsByProductId = new Map();
  for (const row of tagRows) {
    const productTags = tagsByProductId.get(row.product_id) || [];
    productTags.push({ id: row.id, name: row.name, slug: row.slug });
    tagsByProductId.set(row.product_id, productTags);
  }

  const colorsById = new Map(colorRows.map((row) => [Number(row.id), { id: row.id, name: row.name, slug: row.slug, hex: row.hex ?? null }]));
  const materialsById = new Map(materialRows.map((row) => [Number(row.id), { id: row.id, name: row.name, slug: row.slug }]));

  let products = productRows.map((row) => applyProductPricing(
    row,
    tagsByProductId.get(row.id) || [],
    activeDiscounts,
    colorsById.get(Number(row.color_id)) || null,
    materialsById.get(Number(row.material_id)) || null,
    reviewSummaryByProductId.get(Number(row.id)) || null
  ));

  if (search) {
    const lowerSearch = search.toLowerCase();
    products = products.filter((product) => (
      product.name.toLowerCase().includes(lowerSearch)
      || product.description.toLowerCase().includes(lowerSearch)
      || product.tags.some((tag) => tag.name.toLowerCase().includes(lowerSearch))
    ));
  }

  if (tagIds.length) {
    products = products.filter((product) => (
      tagIds.every((tagId) => product.tags.some((tag) => Number(tag.id) === tagId))
    ));
  }

  if (colorIds.length) {
    products = products.filter((product) => product.color && colorIds.includes(Number(product.color.id)));
  }

  if (materialIds.length) {
    products = products.filter((product) => product.material && materialIds.includes(Number(product.material.id)));
  }

  if (onlyDiscounted) {
    products = products.filter((product) => product.hasActiveDiscount);
  }

  return products;
};

const ensureProductExists = async (productId) => {
  const [rows] = await pool.query('SELECT id FROM products WHERE id = ? LIMIT 1', [productId]);
  return Boolean(rows[0]);
};

const hasUserPurchasedProduct = async (userId, productId) => {
  const [rows] = await pool.query(
    `SELECT 1
     FROM orders
     INNER JOIN order_items ON order_items.order_id = orders.id
     WHERE orders.user_id = ? AND order_items.product_id = ?
     LIMIT 1`,
    [userId, productId]
  );

  return Boolean(rows[0]);
};

const ensureTagIdsExist = async (tagIds) => {
  if (!tagIds.length) {
    return true;
  }

  const placeholders = tagIds.map(() => '?').join(', ');
  const [rows] = await pool.query(`SELECT id FROM tags WHERE id IN (${placeholders})`, tagIds);
  return rows.length === tagIds.length;
};

const ensureAttributeExists = async (tableName, id) => {
  const [rows] = await pool.query(`SELECT id FROM ${tableName} WHERE id = ? LIMIT 1`, [id]);
  return Boolean(rows[0]);
};

const fetchCatalogFilters = async () => {
  const [tags, colors, materials] = await Promise.all([
    pool.query(
      `SELECT DISTINCT tags.id, tags.name, tags.slug, tags.created_at
       FROM tags
       INNER JOIN product_tags ON product_tags.tag_id = tags.id
       ORDER BY tags.name ASC`
    ),
    pool.query(
      `SELECT DISTINCT colors.id, colors.name, colors.slug, colors.hex, colors.created_at
       FROM colors
       INNER JOIN products ON products.color_id = colors.id
       ORDER BY colors.name ASC`
    ),
    pool.query(
      `SELECT DISTINCT materials.id, materials.name, materials.slug, materials.created_at
       FROM materials
       INNER JOIN products ON products.material_id = materials.id
       ORDER BY materials.name ASC`
    )
  ]);

  return {
    tags: tags[0].map(mapTag),
    colors: colors[0].map(mapAttribute),
    materials: materials[0].map(mapAttribute)
  };
};

const syncProductTags = async (connection, productId, tagIds) => {
  await connection.query('DELETE FROM product_tags WHERE product_id = ?', [productId]);

  if (!tagIds.length) {
    return;
  }

  const values = tagIds.map((tagId) => [productId, tagId]);
  await connection.query('INSERT INTO product_tags (product_id, tag_id) VALUES ?', [values]);
};

app.get('/api/health', async (_req, res) => {
  try {
    if (!appState.bootstrapped) {
      return sendError(res, 503, 'Bootstrap database non completato', 'APP_BOOTSTRAPPING');
    }

    await pool.query('SELECT 1');
    return res.json({
      status: 'ok',
      db: 'ok',
      bootstrapped: appState.bootstrapped,
      startedAt: appState.startedAt
    });
  } catch (error) {
    logError('Health check fallito', error);
    return sendError(res, 503, 'Database non raggiungibile', 'DB_UNAVAILABLE');
  }
});

app.post('/api/register', async (req, res) => {
  const validation = validateRegistration(req.body.username, req.body.email, req.body.password);
  if (validation.message) {
    return sendError(res, 400, validation.message, 'VALIDATION_ERROR');
  }

  let connection;
  try {
    connection = await pool.getConnection();
    await connection.beginTransaction();

    const [existingUsers] = await connection.query(
      'SELECT id FROM users WHERE username = ? OR email = ?',
      [validation.username, validation.email]
    );

    if (existingUsers.length) {
      await connection.rollback();
      return sendError(res, 400, 'Username o email gia esistenti', 'USER_DUPLICATE');
    }

    const roleId = await fetchRoleId(ROLE.user);
    const hashedPassword = await hashPassword(validation.password);
    const profileImage = buildDefaultProfileImage(validation.username);
    const userId = Date.now();
    const verificationCode = buildVerificationCode();

    await connection.query(
      `INSERT INTO users
       (id, username, email, password, role_id, profile_image, email_verified, verification_code_hash, verification_code_expires_at, verification_attempts, verification_sent_at)
       VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, 0, NOW())`,
      [userId, validation.username, validation.email, hashedPassword, roleId, profileImage, hashVerificationCode(verificationCode), buildVerificationExpiry()]
    );

    const emailResult = await sendVerificationEmail(validation.email, validation.username, verificationCode);
    await connection.commit();

    return res.status(201).json({
      message: 'Registrazione completata. Verifica la tua email con il codice ricevuto.',
      verificationRequired: true,
      email: validation.email,
      ...(emailResult.devCode ? { devCode: emailResult.devCode } : {})
    });
  } catch (error) {
    logError('Errore durante la registrazione', error);
    if (connection) {
      await connection.rollback();
    }
    return sendError(res, 500, 'Errore interno del server', 'SERVER_ERROR');
  } finally {
    connection?.release();
  }
});

app.post('/api/verify-email', async (req, res) => {
  const email = normalizeEmail(req.body.email);
  const code = normalizeString(req.body.code);

  if (!email || !code) {
    return sendError(res, 400, 'Email e codice sono obbligatori', 'VALIDATION_ERROR');
  }

  try {
    const user = await fetchUserForVerificationByEmail(email);

    if (!user) {
      return sendError(res, 404, 'Account non trovato', 'USER_NOT_FOUND');
    }

    if (Boolean(user.email_verified)) {
      return res.json({ success: true, message: 'Email gia verificata' });
    }

    if (!user.verification_code_hash || isVerificationExpired(user.verification_code_expires_at)) {
      return sendError(res, 400, 'Codice scaduto. Richiedine uno nuovo.', 'VERIFICATION_CODE_EXPIRED');
    }

    if (Number(user.verification_attempts ?? 0) >= mailConfig.verificationMaxAttempts) {
      return sendError(res, 429, 'Troppi tentativi. Richiedi un nuovo codice.', 'VERIFICATION_CODE_RATE_LIMITED');
    }

    if (hashVerificationCode(code) !== user.verification_code_hash) {
      await pool.query(
        'UPDATE users SET verification_attempts = verification_attempts + 1 WHERE id = ?',
        [user.id]
      );
      return sendError(res, 400, 'Codice non valido', 'VERIFICATION_CODE_INVALID');
    }

    await pool.query(
      `UPDATE users
       SET email_verified = 1, verification_code_hash = NULL, verification_code_expires_at = NULL,
           verification_attempts = 0, verification_sent_at = NULL
       WHERE id = ?`,
      [user.id]
    );

    return res.json({ success: true, message: 'Email verificata con successo' });
  } catch (error) {
    logError('Errore durante la verifica email', error);
    return sendError(res, 500, 'Errore interno del server', 'SERVER_ERROR');
  }
});

app.post('/api/resend-verification-code', async (req, res) => {
  const email = normalizeEmail(req.body.email);
  if (!email) {
    return sendError(res, 400, 'Email obbligatoria', 'VALIDATION_ERROR');
  }

  let connection;
  try {
    const user = await fetchUserForVerificationByEmail(email);
    if (!user) {
      return sendError(res, 404, 'Account non trovato', 'USER_NOT_FOUND');
    }

    if (Boolean(user.email_verified)) {
      return sendError(res, 400, 'Questo account e gia verificato', 'EMAIL_ALREADY_VERIFIED');
    }

    const cooldownRemaining = getVerificationCooldownRemaining(user.verification_sent_at);
    if (cooldownRemaining > 0) {
      return sendError(
        res,
        429,
        `Attendi ${cooldownRemaining} secondi prima di richiedere un nuovo codice`,
        'VERIFICATION_CODE_RATE_LIMITED'
      );
    }

    connection = await pool.getConnection();
    await connection.beginTransaction();

    const verificationCode = buildVerificationCode();
    await saveVerificationCode(connection, user.id, verificationCode);
    const emailResult = await sendVerificationEmail(user.email, user.username, verificationCode);

    await connection.commit();

    return res.json({
      resent: true,
      message: 'Nuovo codice inviato con successo',
      email: user.email,
      ...(emailResult.devCode ? { devCode: emailResult.devCode } : {})
    });
  } catch (error) {
    logError('Errore durante il reinvio del codice email', error);
    if (connection) {
      await connection.rollback();
    }
    return sendError(res, 500, 'Errore interno del server', 'SERVER_ERROR');
  } finally {
    connection?.release();
  }
});

app.post('/api/login', async (req, res) => {
  const validation = validateCredentials(req.body.identifier ?? req.body.username, req.body.password);
  if (validation.message) {
    return sendError(res, 400, validation.message, 'VALIDATION_ERROR');
  }

  try {
    const [rows] = await pool.query(
      `SELECT users.id, users.username, users.email, users.password, users.profile_image, users.email_verified, roles.name AS role
       FROM users
       INNER JOIN roles ON roles.id = users.role_id
       WHERE users.username = ? OR users.email = ?
       LIMIT 1`,
      [validation.identifier, validation.identifier]
    );

    const user = rows[0];
    if (!user) {
      return sendError(res, 401, 'Credenziali non valide', 'AUTH_INVALID_CREDENTIALS');
    }

    const passwordCheck = await verifyPassword(validation.password, user.password);
    if (!passwordCheck.valid) {
      return sendError(res, 401, 'Credenziali non valide', 'AUTH_INVALID_CREDENTIALS');
    }

    if (passwordCheck.needsUpgrade) {
      const upgradedHash = await hashPassword(validation.password);
      await pool.query('UPDATE users SET password = ? WHERE id = ?', [upgradedHash, user.id]);
    }

    if (!Boolean(user.email_verified)) {
      return res.status(403).json({
        message: 'Verifica prima la tua email per accedere.',
        code: 'AUTH_EMAIL_NOT_VERIFIED',
        email: user.email
      });
    }

    const token = jwt.sign(
      { id: user.id, username: user.username, role: user.role },
      authConfig.jwtSecret,
      { expiresIn: authConfig.jwtExpiresIn }
    );

    return res.json({
      token,
      username: user.username,
      email: user.email,
      role: user.role,
      profileImage: user.profile_image
    });
  } catch (error) {
    logError('Errore durante il login', error);
    return sendError(res, 500, 'Errore interno del server', 'SERVER_ERROR');
  }
});

app.get('/api/me', authenticateToken, async (req, res) => {
  try {
    const user = await fetchUserById(req.user.id);
    return res.json(mapUser(user));
  } catch (error) {
    logError('Errore durante il caricamento del profilo', error);
    return sendError(res, 500, 'Errore interno del server', 'SERVER_ERROR');
  }
});

app.put('/api/me', authenticateToken, async (req, res) => {
  const validation = validateProfileUpdate(req.body.username, req.body.email, req.body.profileImage);
  if (validation.message) {
    return sendError(res, 400, validation.message, 'VALIDATION_ERROR');
  }

  try {
    const [existingUsers] = await pool.query(
      'SELECT id FROM users WHERE (username = ? OR email = ?) AND id <> ?',
      [validation.username, validation.email, req.user.id]
    );

    if (existingUsers.length) {
      return sendError(res, 400, 'Username o email gia esistenti', 'USER_DUPLICATE');
    }

    await pool.query(
      'UPDATE users SET username = ?, email = ?, profile_image = ? WHERE id = ?',
      [validation.username, validation.email, validation.profileImage, req.user.id]
    );

    const updatedUser = await fetchUserById(req.user.id);
    return res.json(mapUser(updatedUser));
  } catch (error) {
    logError('Errore durante l aggiornamento del profilo', error);
    return sendError(res, 500, 'Errore interno del server', 'SERVER_ERROR');
  }
});

app.get('/api/users', authenticateToken, authorizeRoles(...MANAGER_ROLES), async (req, res) => {
  const page = Math.max(Number(req.query.page) || 1, 1);
  const pageSize = Math.min(Math.max(Number(req.query.pageSize) || 5, 1), 25);
  const offset = (page - 1) * pageSize;

  try {
    const [rows] = await pool.query(
      `SELECT users.id, users.username, users.email, users.profile_image, users.created_at, users.email_verified, roles.name AS role,
              COALESCE(review_stats.average_rating, 0) AS average_rating,
              COALESCE(review_stats.review_count, 0) AS review_count
       FROM users
       INNER JOIN roles ON roles.id = users.role_id
       LEFT JOIN (
         SELECT reviews.user_id,
                ROUND(AVG(reviews.rating), 2) AS average_rating,
                COUNT(*) AS review_count
         FROM reviews
         GROUP BY reviews.user_id
       ) AS review_stats ON review_stats.user_id = users.id
       WHERE roles.name IN (?, ?)
       ORDER BY users.created_at DESC
       LIMIT ? OFFSET ?`,
      [ROLE.user, ROLE.admin, pageSize, offset]
    );

    const [countRows] = await pool.query(
      `SELECT COUNT(*) AS total
       FROM users
       INNER JOIN roles ON roles.id = users.role_id
       WHERE roles.name IN (?, ?)`,
      [ROLE.user, ROLE.admin]
    );

    return res.json({
      items: rows.map(mapUser),
      page,
      pageSize,
      total: countRows[0].total,
      totalPages: Math.max(Math.ceil(countRows[0].total / pageSize), 1)
    });
  } catch (error) {
    logError('Errore durante il caricamento utenti', error);
    return sendError(res, 500, 'Errore interno del server', 'SERVER_ERROR');
  }
});

app.post('/api/users', authenticateToken, authorizeRoles(...MANAGER_ROLES), async (req, res) => {
  const validation = validateManagedAccount(req.body.username, req.body.email, req.body.password, req.body.role);
  if (validation.message) {
    return sendError(res, 400, validation.message, 'VALIDATION_ERROR');
  }

  try {
    const [existingUsers] = await pool.query(
      'SELECT id FROM users WHERE username = ? OR email = ?',
      [validation.username, validation.email]
    );

    if (existingUsers.length) {
      return sendError(res, 400, 'Username o email gia esistenti', 'USER_DUPLICATE');
    }

    const roleId = await fetchRoleId(validation.role);
    const hashedPassword = await hashPassword(validation.password);
    const profileImage = buildDefaultProfileImage(validation.username);

    await pool.query(
      `INSERT INTO users
       (id, username, email, password, role_id, profile_image, email_verified, verification_code_hash, verification_code_expires_at, verification_attempts, verification_sent_at)
       VALUES (?, ?, ?, ?, ?, ?, 1, NULL, NULL, 0, NULL)`,
      [Date.now(), validation.username, validation.email, hashedPassword, roleId, profileImage]
    );

    return res.status(201).json({ message: 'Account creato con successo' });
  } catch (error) {
    logError('Errore durante la creazione account', error);
    return sendError(res, 500, 'Errore interno del server', 'SERVER_ERROR');
  }
});

app.delete('/api/users/:id', authenticateToken, authorizeRoles(...MANAGER_ROLES), async (req, res) => {
  const userId = Number(req.params.id);

  if (userId === req.user.id) {
    return sendError(res, 400, 'Non puoi eliminare il tuo account corrente', 'USER_DELETE_SELF');
  }

  try {
    const [rows] = await pool.query(
      `SELECT users.id, roles.name AS role
       FROM users
       INNER JOIN roles ON roles.id = users.role_id
       WHERE users.id = ?
       LIMIT 1`,
      [userId]
    );

    const targetUser = rows[0];
    if (!targetUser) {
      return sendError(res, 404, 'Utente non trovato', 'USER_NOT_FOUND');
    }

    if (targetUser.role === ROLE.superadmin) {
      return sendError(res, 403, 'Non puoi eliminare un superadmin', 'USER_DELETE_FORBIDDEN');
    }

    await pool.query('DELETE FROM users WHERE id = ?', [userId]);
    return res.json({ message: 'Account eliminato con successo' });
  } catch (error) {
    logError('Errore durante l eliminazione account', error);
    return sendError(res, 500, 'Errore interno del server', 'SERVER_ERROR');
  }
});

app.get('/api/wishlist', authenticateToken, authorizeRoles(ROLE.user), async (req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT product_id FROM wishlists WHERE user_id = ? ORDER BY created_at DESC',
      [req.user.id]
    );
    const productIds = rows.map((row) => Number(row.product_id));
    const products = await fetchProductsWithPricing();
    const wishlistItems = products.filter((product) => productIds.includes(Number(product.id)));

    return res.json({
      ids: productIds,
      items: productIds
        .map((id) => wishlistItems.find((product) => Number(product.id) === id))
        .filter(Boolean)
    });
  } catch (error) {
    logError('Errore durante il caricamento wishlist', error);
    return sendError(res, 500, 'Errore interno del server', 'SERVER_ERROR');
  }
});

app.post('/api/wishlist/:productId', authenticateToken, authorizeRoles(ROLE.user), async (req, res) => {
  const productId = Number(req.params.productId);

  if (!Number.isInteger(productId) || !(await ensureProductExists(productId))) {
    return sendError(res, 404, 'Prodotto non trovato', 'PRODUCT_NOT_FOUND');
  }

  try {
    await pool.query(
      'INSERT IGNORE INTO wishlists (user_id, product_id) VALUES (?, ?)',
      [req.user.id, productId]
    );
    return res.status(201).json({ message: 'Prodotto aggiunto alla wishlist' });
  } catch (error) {
    logError('Errore durante aggiunta wishlist', error);
    return sendError(res, 500, 'Errore interno del server', 'SERVER_ERROR');
  }
});

app.delete('/api/wishlist/:productId', authenticateToken, authorizeRoles(ROLE.user), async (req, res) => {
  const productId = Number(req.params.productId);

  try {
    await pool.query(
      'DELETE FROM wishlists WHERE user_id = ? AND product_id = ?',
      [req.user.id, productId]
    );
    return res.json({ message: 'Prodotto rimosso dalla wishlist' });
  } catch (error) {
    logError('Errore durante rimozione wishlist', error);
    return sendError(res, 500, 'Errore interno del server', 'SERVER_ERROR');
  }
});

app.get('/api/my-reviews', authenticateToken, authorizeRoles(ROLE.user), async (req, res) => {
  try {
    return res.json(await fetchUserReviews(req.user.id));
  } catch (error) {
    logError('Errore durante il caricamento recensioni utente', error);
    return sendError(res, 500, 'Errore interno del server', 'SERVER_ERROR');
  }
});

app.get('/api/products/:id/reviews', async (req, res) => {
  const productId = Number(req.params.id);
  if (!Number.isInteger(productId) || !(await ensureProductExists(productId))) {
    return sendError(res, 404, 'Prodotto non trovato', 'PRODUCT_NOT_FOUND');
  }

  try {
    const reviews = await fetchProductReviews(productId);
    const averageRating = reviews.length
      ? Number((reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length).toFixed(2))
      : 0;

    return res.json({
      averageRating,
      reviewCount: reviews.length,
      items: reviews
    });
  } catch (error) {
    logError('Errore durante il caricamento recensioni', error);
    return sendError(res, 500, 'Errore interno del server', 'SERVER_ERROR');
  }
});

app.post('/api/products/:id/reviews', authenticateToken, authorizeRoles(ROLE.user), async (req, res) => {
  const productId = Number(req.params.id);
  const validation = validateReviewPayload(req.body);

  if (!Number.isInteger(productId) || !(await ensureProductExists(productId))) {
    return sendError(res, 404, 'Prodotto non trovato', 'PRODUCT_NOT_FOUND');
  }

  if (validation.message) {
    return sendError(res, 400, validation.message, 'VALIDATION_ERROR');
  }

  if (!(await hasUserPurchasedProduct(req.user.id, productId))) {
    return sendError(res, 403, 'Puoi recensire solo articoli che hai acquistato', 'REVIEW_PURCHASE_REQUIRED');
  }

  try {
    const [existingRows] = await pool.query(
      'SELECT id FROM reviews WHERE user_id = ? AND product_id = ? LIMIT 1',
      [req.user.id, productId]
    );

    if (existingRows.length) {
      await pool.query(
        'UPDATE reviews SET rating = ?, comment = ? WHERE id = ?',
        [validation.review.rating, validation.review.comment, existingRows[0].id]
      );
    } else {
      await pool.query(
        'INSERT INTO reviews (id, user_id, product_id, rating, comment) VALUES (?, ?, ?, ?, ?)',
        [Date.now(), req.user.id, productId, validation.review.rating, validation.review.comment]
      );
    }

    const reviews = await fetchProductReviews(productId);
    const averageRating = reviews.length
      ? Number((reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length).toFixed(2))
      : 0;

    return res.status(201).json({
      averageRating,
      reviewCount: reviews.length,
      items: reviews
    });
  } catch (error) {
    logError('Errore durante il salvataggio recensione', error);
    return sendError(res, 500, 'Errore interno del server', 'SERVER_ERROR');
  }
});

app.delete('/api/reviews/:id', authenticateToken, authorizeRoles(...MANAGER_ROLES), async (req, res) => {
  const reviewId = Number(req.params.id);

  try {
    const [result] = await pool.query('DELETE FROM reviews WHERE id = ?', [reviewId]);
    if (!result.affectedRows) {
      return sendError(res, 404, 'Recensione non trovata', 'REVIEW_NOT_FOUND');
    }
    return res.json({ message: 'Recensione eliminata con successo' });
  } catch (error) {
    logError('Errore durante eliminazione recensione', error);
    return sendError(res, 500, 'Errore interno del server', 'SERVER_ERROR');
  }
});

app.get('/api/tags', async (_req, res) => {
  try {
    const tags = await fetchAllTags();
    return res.json(tags);
  } catch (error) {
    logError('Errore durante il caricamento dei tag', error);
    return sendError(res, 500, 'Errore interno del server', 'SERVER_ERROR');
  }
});

app.post('/api/tags', authenticateToken, authorizeRoles(...MANAGER_ROLES), async (req, res) => {
  const validation = validateTagPayload(req.body);
  if (validation.message) {
    return sendError(res, 400, validation.message, 'VALIDATION_ERROR');
  }

  try {
    const [existingRows] = await pool.query(
      'SELECT id FROM tags WHERE name = ? OR slug = ? LIMIT 1',
      [validation.tag.name, validation.tag.slug]
    );

    if (existingRows.length) {
      return sendError(res, 400, 'Esiste gia un tag con questo nome o slug', 'TAG_DUPLICATE');
    }

    const tagId = Date.now();
    await pool.query(
      'INSERT INTO tags (id, name, slug) VALUES (?, ?, ?)',
      [tagId, validation.tag.name, validation.tag.slug]
    );

    return res.status(201).json({ id: tagId, ...validation.tag });
  } catch (error) {
    logError('Errore durante la creazione del tag', error);
    return sendError(res, 500, 'Errore interno del server', 'SERVER_ERROR');
  }
});

app.put('/api/tags/:id', authenticateToken, authorizeRoles(...MANAGER_ROLES), async (req, res) => {
  const validation = validateTagPayload(req.body);
  if (validation.message) {
    return sendError(res, 400, validation.message, 'VALIDATION_ERROR');
  }

  const tagId = Number(req.params.id);

  try {
    const [existingRows] = await pool.query(
      'SELECT id FROM tags WHERE (name = ? OR slug = ?) AND id <> ? LIMIT 1',
      [validation.tag.name, validation.tag.slug, tagId]
    );

    if (existingRows.length) {
      return sendError(res, 400, 'Esiste gia un tag con questo nome o slug', 'TAG_DUPLICATE');
    }

    const [result] = await pool.query(
      'UPDATE tags SET name = ?, slug = ? WHERE id = ?',
      [validation.tag.name, validation.tag.slug, tagId]
    );

    if (!result.affectedRows) {
      return sendError(res, 404, 'Tag non trovato', 'TAG_NOT_FOUND');
    }

    return res.json({ id: tagId, ...validation.tag });
  } catch (error) {
    logError('Errore durante l aggiornamento del tag', error);
    return sendError(res, 500, 'Errore interno del server', 'SERVER_ERROR');
  }
});

app.delete('/api/tags/:id', authenticateToken, authorizeRoles(...MANAGER_ROLES), async (req, res) => {
  const tagId = Number(req.params.id);

  try {
    const [result] = await pool.query('DELETE FROM tags WHERE id = ?', [tagId]);
    if (!result.affectedRows) {
      return sendError(res, 404, 'Tag non trovato', 'TAG_NOT_FOUND');
    }

    return res.json({ message: 'Tag eliminato con successo' });
  } catch (error) {
    logError('Errore durante l eliminazione del tag', error);
    return sendError(res, 500, 'Errore interno del server', 'SERVER_ERROR');
  }
});

app.get('/api/colors', async (_req, res) => {
  try {
    return res.json(await fetchAllColors());
  } catch (error) {
    logError('Errore durante il caricamento dei colori', error);
    return sendError(res, 500, 'Errore interno del server', 'SERVER_ERROR');
  }
});

app.post('/api/colors', authenticateToken, authorizeRoles(...MANAGER_ROLES), async (req, res) => {
  const validation = validateAttributePayload(req.body, 'Il colore');
  if (validation.message) {
    return sendError(res, 400, validation.message, 'VALIDATION_ERROR');
  }

  try {
    const [existingRows] = await pool.query(
      'SELECT id FROM colors WHERE name = ? OR slug = ? LIMIT 1',
      [validation.attribute.name, validation.attribute.slug]
    );
    if (existingRows.length) {
      return sendError(res, 400, 'Esiste gia un colore con questo nome o slug', 'ATTRIBUTE_DUPLICATE');
    }

    const colorId = Date.now();
    await pool.query(
      'INSERT INTO colors (id, name, slug, hex) VALUES (?, ?, ?, ?)',
      [colorId, validation.attribute.name, validation.attribute.slug, validation.attribute.hex]
    );

    return res.status(201).json({ id: colorId, ...validation.attribute });
  } catch (error) {
    logError('Errore durante la creazione del colore', error);
    return sendError(res, 500, 'Errore interno del server', 'SERVER_ERROR');
  }
});

app.get('/api/materials', async (_req, res) => {
  try {
    return res.json(await fetchAllMaterials());
  } catch (error) {
    logError('Errore durante il caricamento dei materiali', error);
    return sendError(res, 500, 'Errore interno del server', 'SERVER_ERROR');
  }
});

app.post('/api/materials', authenticateToken, authorizeRoles(...MANAGER_ROLES), async (req, res) => {
  const validation = validateAttributePayload(req.body, 'Il materiale');
  if (validation.message) {
    return sendError(res, 400, validation.message, 'VALIDATION_ERROR');
  }

  try {
    const [existingRows] = await pool.query(
      'SELECT id FROM materials WHERE name = ? OR slug = ? LIMIT 1',
      [validation.attribute.name, validation.attribute.slug]
    );
    if (existingRows.length) {
      return sendError(res, 400, 'Esiste gia un materiale con questo nome o slug', 'ATTRIBUTE_DUPLICATE');
    }

    const materialId = Date.now();
    await pool.query(
      'INSERT INTO materials (id, name, slug) VALUES (?, ?, ?)',
      [materialId, validation.attribute.name, validation.attribute.slug]
    );

    return res.status(201).json({ id: materialId, ...validation.attribute });
  } catch (error) {
    logError('Errore durante la creazione del materiale', error);
    return sendError(res, 500, 'Errore interno del server', 'SERVER_ERROR');
  }
});

app.get('/api/catalog-filters', async (_req, res) => {
  try {
    return res.json(await fetchCatalogFilters());
  } catch (error) {
    logError('Errore durante il caricamento dei filtri catalogo', error);
    return sendError(res, 500, 'Errore interno del server', 'SERVER_ERROR');
  }
});

app.get('/api/products', async (req, res) => {
  try {
    const tagIds = normalizeIdArray((req.query.tagIds || '').toString().split(',').filter(Boolean));
    const colorIds = normalizeIdArray((req.query.colorIds || '').toString().split(',').filter(Boolean));
    const materialIds = normalizeIdArray((req.query.materialIds || '').toString().split(',').filter(Boolean));
    const products = await fetchProductsWithPricing({
      search: req.query.q,
      tagIds,
      colorIds,
      materialIds,
      onlyDiscounted: req.query.discounted === 'true'
    });
    return res.json(products);
  } catch (error) {
    logError('Errore durante il caricamento dei prodotti', error);
    return sendError(res, 500, 'Errore interno del server', 'SERVER_ERROR');
  }
});

app.post('/api/products/generate-image', authenticateToken, authorizeRoles(...MANAGER_ROLES), async (req, res) => {
  const validation = validateImageGenerationPayload(req.body);
  if (validation.message) {
    return sendError(res, 400, validation.message, 'VALIDATION_ERROR');
  }

  try {
    const image = await generateProductImage(validation);
    return res.json({ image });
  } catch (error) {
    logError('Errore durante la generazione immagine prodotto', error);
    return sendError(res, 502, error.message || 'Generazione immagine non riuscita', error.code || 'IMAGE_PROVIDER_ERROR');
  }
});

app.post('/api/products', authenticateToken, authorizeRoles(...MANAGER_ROLES), async (req, res) => {
  const validation = validateProductPayload(req.body);
  if (validation.message) {
    return sendError(res, 400, validation.message, 'VALIDATION_ERROR');
  }

  if (!(await ensureTagIdsExist(validation.product.tagIds))) {
    return sendError(res, 400, 'Uno o piu tag selezionati non esistono', 'TAG_NOT_FOUND');
  }

  if (!(await ensureAttributeExists('colors', validation.product.colorId)) || !(await ensureAttributeExists('materials', validation.product.materialId))) {
    return sendError(res, 400, 'Colore o materiale non validi', 'ATTRIBUTE_NOT_FOUND');
  }

  const productId = Date.now();
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();
    await connection.query(
      'INSERT INTO products (id, name, description, price, image, stock, color_id, material_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [
        productId,
        validation.product.name,
        validation.product.description,
        validation.product.price,
        validation.product.image,
        validation.product.stock,
        validation.product.colorId,
        validation.product.materialId
      ]
    );

    await syncProductTags(connection, productId, validation.product.tagIds);
    await connection.commit();

    const products = await fetchProductsWithPricing();
    const createdProduct = products.find((product) => Number(product.id) === productId);
    return res.status(201).json(createdProduct);
  } catch (error) {
    await connection.rollback();
    logError('Errore durante la creazione del prodotto', error);
    return sendError(res, 500, 'Errore interno del server', 'SERVER_ERROR');
  } finally {
    connection.release();
  }
});

app.put('/api/products/:id', authenticateToken, authorizeRoles(...MANAGER_ROLES), async (req, res) => {
  const validation = validateProductPayload(req.body);
  if (validation.message) {
    return sendError(res, 400, validation.message, 'VALIDATION_ERROR');
  }

  if (!(await ensureTagIdsExist(validation.product.tagIds))) {
    return sendError(res, 400, 'Uno o piu tag selezionati non esistono', 'TAG_NOT_FOUND');
  }

  if (!(await ensureAttributeExists('colors', validation.product.colorId)) || !(await ensureAttributeExists('materials', validation.product.materialId))) {
    return sendError(res, 400, 'Colore o materiale non validi', 'ATTRIBUTE_NOT_FOUND');
  }

  const productId = Number(req.params.id);
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();
    const [result] = await connection.query(
      'UPDATE products SET name = ?, description = ?, price = ?, image = ?, stock = ?, color_id = ?, material_id = ? WHERE id = ?',
      [
        validation.product.name,
        validation.product.description,
        validation.product.price,
        validation.product.image,
        validation.product.stock,
        validation.product.colorId,
        validation.product.materialId,
        productId
      ]
    );

    if (!result.affectedRows) {
      await connection.rollback();
      return sendError(res, 404, 'Prodotto non trovato', 'PRODUCT_NOT_FOUND');
    }

    await syncProductTags(connection, productId, validation.product.tagIds);
    await connection.commit();

    const products = await fetchProductsWithPricing();
    const updatedProduct = products.find((product) => Number(product.id) === productId);
    return res.json(updatedProduct);
  } catch (error) {
    await connection.rollback();
    logError('Errore durante l aggiornamento del prodotto', error);
    return sendError(res, 500, 'Errore interno del server', 'SERVER_ERROR');
  } finally {
    connection.release();
  }
});

app.delete('/api/products/:id', authenticateToken, authorizeRoles(...MANAGER_ROLES), async (req, res) => {
  const productId = Number(req.params.id);

  try {
    const [result] = await pool.query('DELETE FROM products WHERE id = ?', [productId]);

    if (!result.affectedRows) {
      return sendError(res, 404, 'Prodotto non trovato', 'PRODUCT_NOT_FOUND');
    }

    return res.json({ message: 'Prodotto eliminato con successo' });
  } catch (error) {
    logError('Errore durante l eliminazione del prodotto', error);
    return sendError(res, 500, 'Errore interno del server', 'SERVER_ERROR');
  }
});

app.post('/api/checkout', authenticateToken, authorizeRoles(ROLE.user), async (req, res) => {
  const validation = validateCheckoutPayload(req.body);
  if (validation.message) {
    return sendError(res, 400, validation.message, 'VALIDATION_ERROR');
  }

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const productIds = validation.checkout.items.map((item) => item.productId);
    const placeholders = productIds.map(() => '?').join(', ');
    const [rows] = await connection.query(
      `SELECT id, name, price, stock
       FROM products
       WHERE id IN (${placeholders})
       FOR UPDATE`,
      productIds
    );

    if (rows.length !== productIds.length) {
      await connection.rollback();
      return sendError(res, 400, 'Uno o piu prodotti non sono piu disponibili', 'PRODUCT_NOT_FOUND');
    }

    const productById = new Map(rows.map((row) => [Number(row.id), row]));
    let total = 0;
    const orderId = Date.now();
    const orderCode = `MOCK-${orderId}`;

    for (const item of validation.checkout.items) {
      const product = productById.get(item.productId);
      if (!product || Number(product.stock) < item.quantity) {
        await connection.rollback();
        return sendError(res, 409, `Stock insufficiente per il prodotto ${product?.name || item.productId}`, 'PRODUCT_STOCK_UNAVAILABLE');
      }

      total += Number(product.price) * item.quantity;
      await connection.query(
        'UPDATE products SET stock = stock - ? WHERE id = ?',
        [item.quantity, item.productId]
      );
    }

    await connection.query(
      `INSERT INTO orders
       (id, user_id, order_code, customer_name, email, address, city, zip_code, payment_method, notes, total)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        orderId,
        req.user.id,
        orderCode,
        validation.checkout.customerName,
        validation.checkout.email,
        validation.checkout.address,
        validation.checkout.city,
        validation.checkout.zipCode,
        validation.checkout.paymentMethod,
        validation.checkout.notes,
        Number(total.toFixed(2))
      ]
    );

    const orderItemsValues = validation.checkout.items.map((item, index) => {
      const product = productById.get(item.productId);
      return [
        orderId + index + 1,
        orderId,
        item.productId,
        item.quantity,
        Number(product.price)
      ];
    });

    await connection.query(
      'INSERT INTO order_items (id, order_id, product_id, quantity, unit_price) VALUES ?',
      [orderItemsValues]
    );

    await connection.commit();

    return res.status(201).json({
      orderId: orderCode,
      total: Number(total.toFixed(2)),
      createdAt: new Date().toISOString(),
      ...validation.checkout
    });
  } catch (error) {
    await connection.rollback();
    logError('Errore durante il checkout mock', error);
    return sendError(res, 500, 'Errore interno del server', 'SERVER_ERROR');
  } finally {
    connection.release();
  }
});

app.get('/api/admin/dashboard', authenticateToken, authorizeRoles(...MANAGER_ROLES), async (_req, res) => {
  try {
    return res.json(await fetchDashboardStats());
  } catch (error) {
    logError('Errore durante il caricamento dashboard admin', error);
    return sendError(res, 500, 'Errore interno del server', 'SERVER_ERROR');
  }
});

app.get('/api/discounts', authenticateToken, authorizeRoles(...MANAGER_ROLES), async (req, res) => {
  try {
    const search = normalizeString(req.query.q);
    const targetType = normalizeString(req.query.targetType);
    const status = normalizeString(req.query.status);
    const discountRows = await fetchDiscountRows();

    let discounts = discountRows.map(mapDiscount);

    if ([DISCOUNT_TARGET.product, DISCOUNT_TARGET.tag].includes(targetType)) {
      discounts = discounts.filter((discount) => discount.targetType === targetType);
    }

    if (status === 'active' || status === 'inactive') {
      discounts = discounts.filter((discount) => discount.status === status);
    }

    if (search) {
      const lowerSearch = search.toLowerCase();
      discounts = discounts.filter((discount) => (
        (discount.name || '').toLowerCase().includes(lowerSearch)
        || (discount.productName || '').toLowerCase().includes(lowerSearch)
        || (discount.tagName || '').toLowerCase().includes(lowerSearch)
      ));
    }

    return res.json(discounts);
  } catch (error) {
    logError('Errore durante il caricamento degli sconti', error);
    return sendError(res, 500, 'Errore interno del server', 'SERVER_ERROR');
  }
});

app.post('/api/discounts', authenticateToken, authorizeRoles(...MANAGER_ROLES), async (req, res) => {
  const validation = validateDiscountPayload(req.body);
  if (validation.message) {
    return sendError(res, 400, validation.message, 'VALIDATION_ERROR');
  }

  const entityExists = validation.discount.targetType === DISCOUNT_TARGET.product
    ? await Promise.all(validation.discount.targetIds.map((id) => ensureProductExists(id)))
    : await Promise.all(validation.discount.targetIds.map(async (id) => {
      const [rows] = await pool.query('SELECT id FROM tags WHERE id = ? LIMIT 1', [id]);
      return Boolean(rows[0]);
    }));

  if (entityExists.some((entry) => !entry)) {
    return sendError(res, 400, 'Uno o piu elementi selezionati non esistono', 'DISCOUNT_TARGET_NOT_FOUND');
  }

  try {
    const values = validation.discount.targetIds.map((targetId, index) => ([
      Date.now() + index,
      validation.discount.name || `Sconto ${validation.discount.percentage}%`,
      validation.discount.targetType,
      targetId,
      validation.discount.percentage,
      validation.discount.startsAt,
      validation.discount.endsAt,
      validation.discount.isActive ? 1 : 0,
      req.user.id
    ]));

    await pool.query(
      `INSERT INTO discounts
       (id, name, target_type, target_id, percentage, starts_at, ends_at, is_active, created_by)
       VALUES ?`,
      [values]
    );

    const discounts = (await fetchDiscountRows()).map(mapDiscount);
    return res.status(201).json(discounts.slice(0, values.length));
  } catch (error) {
    logError('Errore durante la creazione dello sconto', error);
    return sendError(res, 500, 'Errore interno del server', 'SERVER_ERROR');
  }
});

app.patch('/api/discounts/:id/deactivate', authenticateToken, authorizeRoles(ROLE.superadmin), async (req, res) => {
  const discountId = Number(req.params.id);

  try {
    const [result] = await pool.query(
      'UPDATE discounts SET is_active = 0 WHERE id = ?',
      [discountId]
    );

    if (!result.affectedRows) {
      return sendError(res, 404, 'Sconto non trovato', 'DISCOUNT_NOT_FOUND');
    }

    return res.json({ message: 'Sconto disattivato con successo' });
  } catch (error) {
    logError('Errore durante la disattivazione dello sconto', error);
    return sendError(res, 500, 'Errore interno del server', 'SERVER_ERROR');
  }
});

app.delete('/api/discounts/:id', authenticateToken, authorizeRoles(ROLE.superadmin), async (req, res) => {
  const discountId = Number(req.params.id);

  try {
    const [result] = await pool.query('DELETE FROM discounts WHERE id = ?', [discountId]);
    if (!result.affectedRows) {
      return sendError(res, 404, 'Sconto non trovato', 'DISCOUNT_NOT_FOUND');
    }

    return res.json({ message: 'Sconto eliminato con successo' });
  } catch (error) {
    logError('Errore durante l eliminazione dello sconto', error);
    return sendError(res, 500, 'Errore interno del server', 'SERVER_ERROR');
  }
});

app.get('/', (_req, res) => {
  res.send('API E-Commerce attiva');
});

process.on('uncaughtException', (error) => {
  logError('uncaughtException', error);
});

process.on('unhandledRejection', (error) => {
  logError('unhandledRejection', error);
});

const startHttpServer = async () => new Promise((resolve, reject) => {
  server = app.listen(PORT, HOST, () => {
    appState.startedAt = new Date().toISOString();
    logInfo(`Server in esecuzione su http://${HOST}:${PORT}`);
    logInfo(`MySQL connesso a ${dbConfig.database} su ${dbConfig.host}:${dbConfig.port}`);
    resolve(server);
  });

  server.on('error', (error) => {
    logError('Errore durante il bind HTTP', error);
    reject(error);
  });
});

const startServer = async () => {
  try {
    ensureSecurityConfig();
    await resolveDatabaseConnection();
    await initializeDatabase();
    await startHttpServer();
  } catch (error) {
    logError('Avvio backend fallito', error);
    process.exit(1);
  }
};

startServer();
