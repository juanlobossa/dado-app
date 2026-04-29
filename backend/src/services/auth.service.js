const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const prisma = require('../config/db');
const { JWT_SECRET } = require('../middleware/auth');
const { HttpError } = require('../middleware/error');

const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '8h';

async function login(email, password) {
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !user.active) throw new HttpError(401, 'Credenciales inválidas');
  const ok = await bcrypt.compare(password, user.password);
  if (!ok) throw new HttpError(401, 'Credenciales inválidas');

  const payload = { id: user.id, email: user.email, role: user.role, name: user.name, avatar: user.avatar };
  const token = jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
  return { token, user: payload };
}

async function createUser({ email, password, name, role, phone }) {
  const exists = await prisma.user.findUnique({ where: { email } });
  if (exists) throw new HttpError(400, 'El email ya está registrado');
  const hash = await bcrypt.hash(password, 10);
  const user = await prisma.user.create({
    data: { email, password: hash, name, phone: phone || null, role: role || 'SELLER' },
    select: { id: true, email: true, name: true, phone: true, avatar: true, role: true, active: true, createdAt: true },
  });
  return user;
}

async function listUsers() {
  return prisma.user.findMany({
    select: { id: true, email: true, name: true, phone: true, avatar: true, role: true, active: true, createdAt: true },
    orderBy: { createdAt: 'desc' },
  });
}

async function updateUser(id, data) {
  const patch = { ...data };
  if (patch.password) patch.password = await bcrypt.hash(patch.password, 10);
  else delete patch.password;
  const user = await prisma.user.update({
    where: { id },
    data: patch,
    select: { id: true, email: true, name: true, phone: true, avatar: true, role: true, active: true },
  });
  return user;
}

async function setAvatar(id, avatarPath) {
  return prisma.user.update({
    where: { id },
    data: { avatar: avatarPath },
    select: { id: true, email: true, name: true, phone: true, avatar: true, role: true, active: true },
  });
}

async function deleteUser(id) {
  // Soft delete (desactivar) para preservar integridad con Sales
  return prisma.user.update({ where: { id }, data: { active: false } });
}

module.exports = { login, createUser, listUsers, updateUser, deleteUser, setAvatar };
