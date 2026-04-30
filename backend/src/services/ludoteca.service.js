// =============================================================================
// Servicio Ludoteca - juegos, copias y préstamos.
// =============================================================================
const prisma = require('../config/db');

const VALID_CONDITIONS = ['GOOD', 'FAIR', 'DAMAGED', 'LOST'];
const VALID_STATUS = ['AVAILABLE', 'LOANED', 'MAINTENANCE', 'LOST'];

function slugCode(name) {
  return String(name).toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Z0-9]+/g, '').slice(0, 12) || 'JUEGO';
}

// ---------------------------- GAMES ------------------------------------------
async function listGames({ q, includeInactive } = {}) {
  const where = {};
  if (!includeInactive) where.active = true;
  if (q) where.name = { contains: q };
  const games = await prisma.ludotecaGame.findMany({
    where,
    include: {
      copies: { orderBy: { code: 'asc' } },
    },
    orderBy: { name: 'asc' },
  });
  // Anota disponibilidad
  return games.map((g) => ({
    ...g,
    totalCopies: g.copies.length,
    availableCopies: g.copies.filter((c) => c.status === 'AVAILABLE').length,
    loanedCopies: g.copies.filter((c) => c.status === 'LOANED').length,
  }));
}

async function getGame(id) {
  return prisma.ludotecaGame.findUnique({
    where: { id: Number(id) },
    include: { copies: { orderBy: { code: 'asc' } } },
  });
}

async function createGame(data) {
  return prisma.ludotecaGame.create({
    data: {
      name: data.name,
      description: data.description || null,
      image: data.image || null,
      minPlayers: data.minPlayers ? Number(data.minPlayers) : null,
      maxPlayers: data.maxPlayers ? Number(data.maxPlayers) : null,
      durationMin: data.durationMin ? Number(data.durationMin) : null,
      category: data.category || null,
    },
  });
}

async function updateGame(id, data) {
  const patch = {};
  for (const k of ['name', 'description', 'image', 'category']) if (data[k] !== undefined) patch[k] = data[k];
  for (const k of ['minPlayers', 'maxPlayers', 'durationMin']) if (data[k] !== undefined) patch[k] = data[k] ? Number(data[k]) : null;
  if (data.active !== undefined) patch.active = !!data.active;
  return prisma.ludotecaGame.update({ where: { id: Number(id) }, data: patch });
}

async function deleteGame(id) {
  // No permitir si hay préstamos activos sobre alguna copia
  const active = await prisma.loan.count({
    where: { status: 'ACTIVE', copy: { gameId: Number(id) } },
  });
  if (active > 0) throw new Error('No se puede eliminar: hay préstamos activos en este juego');
  return prisma.ludotecaGame.delete({ where: { id: Number(id) } });
}

// ---------------------------- COPIES -----------------------------------------
async function generateCopyCode(gameId) {
  const game = await prisma.ludotecaGame.findUnique({ where: { id: Number(gameId) } });
  if (!game) throw new Error('Juego no encontrado');
  const base = slugCode(game.name);
  const existing = await prisma.ludotecaCopy.findMany({
    where: { gameId: Number(gameId) },
    select: { code: true },
  });
  // Buscar siguiente número libre
  let n = existing.length + 1;
  let code = `${base}-${String(n).padStart(2, '0')}`;
  const taken = new Set(existing.map((c) => c.code));
  while (taken.has(code)) {
    n++;
    code = `${base}-${String(n).padStart(2, '0')}`;
  }
  return code;
}

async function addCopy(gameId, { code, condition, notes } = {}) {
  const finalCode = code?.trim() || await generateCopyCode(gameId);
  const exists = await prisma.ludotecaCopy.findUnique({ where: { code: finalCode } });
  if (exists) throw new Error(`El código "${finalCode}" ya existe`);
  return prisma.ludotecaCopy.create({
    data: {
      gameId: Number(gameId),
      code: finalCode,
      condition: VALID_CONDITIONS.includes(condition) ? condition : 'GOOD',
      notes: notes || null,
    },
  });
}

async function updateCopy(id, data) {
  const patch = {};
  if (data.code) patch.code = data.code.trim();
  if (data.condition && VALID_CONDITIONS.includes(data.condition)) patch.condition = data.condition;
  if (data.status && VALID_STATUS.includes(data.status)) patch.status = data.status;
  if (data.notes !== undefined) patch.notes = data.notes || null;
  return prisma.ludotecaCopy.update({ where: { id: Number(id) }, data: patch });
}

async function deleteCopy(id) {
  const active = await prisma.loan.count({ where: { copyId: Number(id), status: 'ACTIVE' } });
  if (active > 0) throw new Error('No se puede eliminar: la copia tiene un préstamo activo');
  return prisma.ludotecaCopy.delete({ where: { id: Number(id) } });
}

// ---------------------------- LOANS ------------------------------------------
async function createLoan({ copyId, customerName, customerDoc, customerPhone, dueAt, observations, createdBy }) {
  if (!copyId) throw new Error('copyId requerido');
  if (!customerName?.trim()) throw new Error('Nombre del cliente requerido');
  if (!customerDoc?.trim() && !customerPhone?.trim()) throw new Error('Debe ingresar RUT o teléfono');

  const copy = await prisma.ludotecaCopy.findUnique({ where: { id: Number(copyId) }, include: { game: true } });
  if (!copy) throw new Error('Copia no encontrada');
  if (copy.status !== 'AVAILABLE') throw new Error(`La copia no está disponible (estado: ${copy.status})`);

  return prisma.$transaction(async (tx) => {
    const loan = await tx.loan.create({
      data: {
        copyId: Number(copyId),
        customerName: customerName.trim(),
        customerDoc: customerDoc?.trim() || null,
        customerPhone: customerPhone?.trim() || null,
        dueAt: dueAt ? new Date(dueAt) : null,
        observations: observations || null,
        createdBy: createdBy || null,
      },
    });
    await tx.ludotecaCopy.update({ where: { id: Number(copyId) }, data: { status: 'LOANED' } });
    return { ...loan, copy };
  });
}

async function returnLoan(loanId, { observations } = {}) {
  const loan = await prisma.loan.findUnique({ where: { id: Number(loanId) } });
  if (!loan) throw new Error('Préstamo no encontrado');
  if (loan.status !== 'ACTIVE') throw new Error('El préstamo ya fue devuelto');

  return prisma.$transaction(async (tx) => {
    const updated = await tx.loan.update({
      where: { id: Number(loanId) },
      data: {
        status: 'RETURNED',
        returnedAt: new Date(),
        observations: observations !== undefined ? observations : loan.observations,
      },
    });
    await tx.ludotecaCopy.update({ where: { id: loan.copyId }, data: { status: 'AVAILABLE' } });
    return updated;
  });
}

async function listLoans({ status, q, page = 1, pageSize = 50 } = {}) {
  const where = {};
  if (status) where.status = status;
  if (q) {
    where.OR = [
      { customerName: { contains: q } },
      { customerDoc: { contains: q } },
      { customerPhone: { contains: q } },
    ];
  }
  const [items, total] = await Promise.all([
    prisma.loan.findMany({
      where,
      orderBy: [{ status: 'asc' }, { loanedAt: 'desc' }],
      include: { copy: { include: { game: true } } },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.loan.count({ where }),
  ]);
  return { items, total, page, pageSize };
}

async function summary() {
  const [games, copies, available, loaned, activeLoans] = await Promise.all([
    prisma.ludotecaGame.count({ where: { active: true } }),
    prisma.ludotecaCopy.count(),
    prisma.ludotecaCopy.count({ where: { status: 'AVAILABLE' } }),
    prisma.ludotecaCopy.count({ where: { status: 'LOANED' } }),
    prisma.loan.count({ where: { status: 'ACTIVE' } }),
  ]);
  return { games, copies, available, loaned, activeLoans };
}

// ---------------------------- IMPORT CSV --------------------------------------
// Encabezados aceptados (case-insensitive, también acepta varias variantes en es/en).
const CSV_ALIASES = {
  name:        ['name', 'nombre', 'juego', 'game', 'titulo', 'título'],
  description: ['description', 'descripcion', 'descripción', 'desc'],
  minPlayers:  ['minplayers', 'min players', 'jugadores min', 'min', 'min_jugadores', 'minimo jugadores'],
  maxPlayers:  ['maxplayers', 'max players', 'jugadores max', 'max', 'max_jugadores', 'maximo jugadores'],
  durationMin: ['duration', 'durationmin', 'duracion', 'duración', 'duracion min', 'tiempo', 'minutos'],
  category:    ['category', 'categoria', 'categoría', 'tipo'],
  copies:      ['copies', 'copias', 'cantidad', 'qty', 'quantity', 'unidades'],
  codePrefix:  ['code', 'codigo', 'código', 'prefijo', 'prefix'],
};

function detectColumns(headerRow) {
  const norm = headerRow.map((h) => String(h || '').trim().toLowerCase());
  const cols = {};
  for (const key of Object.keys(CSV_ALIASES)) {
    const idx = norm.findIndex((h) => CSV_ALIASES[key].includes(h));
    if (idx >= 0) cols[key] = idx;
  }
  return cols;
}

// Parser CSV mínimo con soporte de comillas dobles.
function parseCsv(text) {
  const rows = [];
  let cur = [];
  let field = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; } else inQuotes = false;
      } else field += ch;
    } else {
      if (ch === '"') inQuotes = true;
      else if (ch === ',' || ch === ';') { cur.push(field); field = ''; }
      else if (ch === '\n') { cur.push(field); rows.push(cur); cur = []; field = ''; }
      else if (ch === '\r') { /* skip */ }
      else field += ch;
    }
  }
  if (field.length || cur.length) { cur.push(field); rows.push(cur); }
  return rows.filter((r) => r.length && r.some((c) => String(c).trim() !== ''));
}

async function importCsv(buffer) {
  const text = buffer.toString('utf-8').replace(/^\uFEFF/, '');
  const rows = parseCsv(text);
  if (rows.length < 2) return { gamesCreated: 0, copiesCreated: 0, errors: ['CSV vacío o sin filas'] };
  const cols = detectColumns(rows[0]);
  if (cols.name == null) return { gamesCreated: 0, copiesCreated: 0, errors: ['No se encontró la columna "Name/Nombre"'] };

  const errors = [];
  let gamesCreated = 0;
  let copiesCreated = 0;

  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    const name = String(r[cols.name] || '').trim();
    if (!name) continue;

    const description = cols.description != null ? String(r[cols.description] || '').trim() || null : null;
    const minPlayers  = cols.minPlayers  != null ? parseInt(r[cols.minPlayers],  10) || null : null;
    const maxPlayers  = cols.maxPlayers  != null ? parseInt(r[cols.maxPlayers],  10) || null : null;
    const durationMin = cols.durationMin != null ? parseInt(r[cols.durationMin], 10) || null : null;
    const category    = cols.category    != null ? String(r[cols.category] || '').trim() || null : null;
    const copies      = cols.copies      != null ? Math.max(1, parseInt(r[cols.copies], 10) || 1) : 1;
    const codePrefix  = cols.codePrefix  != null ? String(r[cols.codePrefix] || '').trim() : '';

    try {
      // Buscar juego existente por nombre exacto (case-insensitive)
      let game = await prisma.ludotecaGame.findFirst({
        where: { name: { equals: name } },
      });
      if (!game) {
        game = await prisma.ludotecaGame.create({
          data: { name, description, minPlayers, maxPlayers, durationMin, category },
        });
        gamesCreated++;
      }
      // Crear las copias solicitadas
      for (let n = 0; n < copies; n++) {
        const code = codePrefix
          ? await nextWithPrefix(game.id, codePrefix)
          : await generateCopyCode(game.id);
        try {
          await prisma.ludotecaCopy.create({
            data: { gameId: game.id, code, condition: 'GOOD' },
          });
          copiesCreated++;
        } catch (err) {
          errors.push(`Fila ${i + 1} (${name}): no se pudo crear copia ${code} (${err.message})`);
        }
      }
    } catch (e) {
      errors.push(`Fila ${i + 1} (${name}): ${e.message || 'error'}`);
    }
  }
  return { gamesCreated, copiesCreated, total: rows.length - 1, errors };
}

async function nextWithPrefix(gameId, prefix) {
  const base = String(prefix).toUpperCase().replace(/[^A-Z0-9-]+/g, '');
  const taken = new Set(
    (await prisma.ludotecaCopy.findMany({ where: { gameId, code: { startsWith: base } }, select: { code: true } }))
      .map((c) => c.code)
  );
  let n = taken.size + 1;
  let code = `${base}-${String(n).padStart(2, '0')}`;
  while (taken.has(code)) {
    n++;
    code = `${base}-${String(n).padStart(2, '0')}`;
  }
  return code;
}

module.exports = {
  listGames, getGame, createGame, updateGame, deleteGame,
  addCopy, updateCopy, deleteCopy,
  createLoan, returnLoan, listLoans,
  summary, importCsv,
};
