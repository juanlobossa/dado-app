const { z } = require('zod');
const authService = require('../services/auth.service');
const { logActivity } = require('../services/activity.service');

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(4),
});

const userSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  name: z.string().min(2),
  phone: z.string().optional().nullable(),
  role: z.enum(['ADMIN', 'SELLER', 'CLIENT']).optional(),
});

const userUpdateSchema = z.object({
  email: z.string().email().optional(),
  password: z.string().min(6).optional(),
  name: z.string().min(2).optional(),
  phone: z.string().optional().nullable(),
  role: z.enum(['ADMIN', 'SELLER', 'CLIENT']).optional(),
  active: z.boolean().optional(),
});

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  name: z.string().min(2),
  phone: z.string().optional().nullable(),
});

async function login(req, res, next) {
  try {
    const data = loginSchema.parse(req.body);
    const result = await authService.login(data.email, data.password);
    await logActivity({ userId: result.user.id, action: 'LOGIN', entity: 'User', entityId: result.user.id });
    res.json(result);
  } catch (e) { next(e); }
}

async function me(req, res) {
  res.json({ user: req.user });
}

async function listUsers(_req, res, next) {
  try { res.json(await authService.listUsers()); } catch (e) { next(e); }
}

async function createUser(req, res, next) {
  try {
    const data = userSchema.parse(req.body);
    const user = await authService.createUser(data);
    await logActivity({ userId: req.user.id, action: 'CREATE', entity: 'User', entityId: user.id });
    res.status(201).json(user);
  } catch (e) { next(e); }
}

async function updateUser(req, res, next) {
  try {
    const id = Number(req.params.id);
    const data = userUpdateSchema.parse(req.body);
    const user = await authService.updateUser(id, data);
    await logActivity({ userId: req.user.id, action: 'UPDATE', entity: 'User', entityId: id });
    res.json(user);
  } catch (e) { next(e); }
}

async function deleteUser(req, res, next) {
  try {
    const id = Number(req.params.id);
    await authService.deleteUser(id);
    await logActivity({ userId: req.user.id, action: 'DELETE', entity: 'User', entityId: id });
    res.json({ ok: true });
  } catch (e) { next(e); }
}

/** Auto-registro público: solo crea cuentas con rol CLIENT. */
async function register(req, res, next) {
  try {
    const data = registerSchema.parse(req.body);
    const user = await authService.createUser({ ...data, role: 'CLIENT' });
    await logActivity({ userId: user.id, action: 'REGISTER', entity: 'User', entityId: user.id });
    // Login automático tras registro
    const loginResult = await authService.login(data.email, data.password);
    res.status(201).json(loginResult);
  } catch (e) { next(e); }
}

async function uploadAvatar(req, res, next) {
  try {
    const id = Number(req.params.id);
    // Solo el admin o el propio usuario pueden cambiar su avatar
    if (req.user.role !== 'ADMIN' && req.user.id !== id) {
      return res.status(403).json({ error: 'No autorizado' });
    }
    if (!req.file) return res.status(400).json({ error: 'Archivo requerido' });
    const avatarPath = `/uploads/${req.file.filename}`;
    const user = await authService.setAvatar(id, avatarPath);
    await logActivity({ userId: req.user.id, action: 'UPDATE_AVATAR', entity: 'User', entityId: id });
    res.json(user);
  } catch (e) { next(e); }
}

module.exports = { login, register, me, listUsers, createUser, updateUser, deleteUser, uploadAvatar };
