// ============================================================================
// Seed de datos de prueba
// Crea usuarios (admin/vendedor), categorías, productos y mesas iniciales.
// ============================================================================
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Iniciando seed...');

  // --- Usuarios -------------------------------------------------------------
  const adminPass = await bcrypt.hash('admin123', 10);
  const sellerPass = await bcrypt.hash('vendedor123', 10);

  await prisma.user.upsert({
    where: { email: 'admin@laposadadeldado.cl' },
    update: {},
    create: {
      email: 'admin@laposadadeldado.cl',
      password: adminPass,
      name: 'Administrador',
      role: 'ADMIN',
    },
  });

  await prisma.user.upsert({
    where: { email: 'vendedor@laposadadeldado.cl' },
    update: {},
    create: {
      email: 'vendedor@laposadadeldado.cl',
      password: sellerPass,
      name: 'Carlos Vendedor',
      role: 'SELLER',
    },
  });

  const clientPass = await bcrypt.hash('cliente123', 10);
  await prisma.user.upsert({
    where: { email: 'cliente@laposadadeldado.cl' },
    update: {},
    create: {
      email: 'cliente@laposadadeldado.cl',
      password: clientPass,
      name: 'María Cliente',
      phone: '+56 9 1234 5678',
      role: 'CLIENT',
    },
  });

  // --- Categorías -----------------------------------------------------------
  const categories = ['Estrategia', 'Familiar', 'Party', 'Cartas', 'Rol', 'Cooperativos'];
  const catRecords = {};
  for (const name of categories) {
    const c = await prisma.category.upsert({
      where: { name },
      update: {},
      create: { name },
    });
    catRecords[name] = c;
  }

  // --- Productos ------------------------------------------------------------
  // Precios referenciales en pesos chilenos (CLP, sin decimales)
  const products = [
    { name: 'Catan',          desc: 'Clásico juego de estrategia y comercio',    price: 45990,  stock: 12, cat: 'Estrategia' },
    { name: 'Carcassonne',    desc: 'Construcción de territorios medievales',    price: 39990,  stock: 8,  cat: 'Estrategia' },
    { name: 'Ticket to Ride', desc: 'Construye rutas de tren por el continente', price: 54990,  stock: 6,  cat: 'Familiar' },
    { name: 'Dixit',          desc: 'Juego de imaginación e ilustraciones',      price: 42990,  stock: 10, cat: 'Party' },
    { name: 'UNO',            desc: 'Juego de cartas clásico',                   price: 8990,   stock: 50, cat: 'Cartas' },
    { name: 'Exploding Kittens', desc: 'Cartas con humor explosivo',             price: 19990,  stock: 4,  cat: 'Cartas' },
    { name: 'Pandemic',       desc: 'Cooperativo para salvar el mundo',          price: 49990,  stock: 5,  cat: 'Cooperativos' },
    { name: 'Calabozos y Dragones - Starter', desc: 'Set inicial de rol',        price: 64990,  stock: 3,  cat: 'Rol' },
    { name: 'Code Names',     desc: 'Espías y palabras clave',                   price: 29990,  stock: 14, cat: 'Party' },
    { name: 'Azul',           desc: 'Mosaicos portugueses',                      price: 44990,  stock: 2,  cat: 'Familiar' },
  ];

  for (const p of products) {
    const exists = await prisma.product.findFirst({ where: { name: p.name } });
    if (!exists) {
      await prisma.product.create({
        data: {
          name: p.name,
          description: p.desc,
          price: p.price,
          stock: p.stock,
          lowStock: 5,
          categoryId: catRecords[p.cat].id,
        },
      });
    }
  }

  // --- Floor plan + Mesas ---------------------------------------------------
  let plan = await prisma.floorPlan.findFirst({ where: { active: true } });
  if (!plan) {
    plan = await prisma.floorPlan.create({
      data: { name: 'Plano principal', active: true },
    });
  }

  const existingTables = await prisma.gameTable.count();
  if (existingTables === 0) {
    const baseTables = [
      { name: 'Mesa 1', x: 80,  y: 80,  status: 'FREE' },
      { name: 'Mesa 2', x: 240, y: 80,  status: 'OCCUPIED' },
      { name: 'Mesa 3', x: 400, y: 80,  status: 'RESERVED' },
      { name: 'Mesa 4', x: 80,  y: 240, status: 'FREE' },
      { name: 'Mesa 5', x: 240, y: 240, status: 'FREE' },
      { name: 'Mesa 6', x: 400, y: 240, status: 'FREE' },
    ];
    for (const t of baseTables) {
      await prisma.gameTable.create({
        data: { ...t, floorPlanId: plan.id },
      });
    }
  }

  console.log('✅ Seed completado.');
  console.log('   Admin:    admin@laposadadeldado.cl / admin123');
  console.log('   Vendedor: vendedor@laposadadeldado.cl / vendedor123');
  console.log('   Cliente:  cliente@laposadadeldado.cl / cliente123');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
