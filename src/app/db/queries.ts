import { desc, eq } from 'drizzle-orm';
import { db } from './index';
import { orders, orderStatusEnum } from './schema';

type OrderStatus = (typeof orderStatusEnum.enumValues)[number];

// Colunas seguras de `users` para nunca expor `passwordHash`
const safeUserColumns = {
  id: true,
  name: true,
  email: true,
  phone: true,
  role: true,
  isActive: true,
  street: true,
  number: true,
  complement: true,
  neighborhood: true,
  city: true,
  zipCode: true,
  createdAt: true,
  updatedAt: true,
} as const;

// 1. Listar todos os pedidos recentes com cliente e produto vinculados
export async function listOrdersWithRelations() {
  return db.query.orders.findMany({
    orderBy: [desc(orders.createdAt)],
    with: {
      user: {
        columns: safeUserColumns,
      },
      product: true,
    },
  });
}

// 2. Buscar um pedido específico pelo ID (com cliente e produto)
export async function getOrderByIdWithRelations(orderId: number) {
  const order = await db.query.orders.findFirst({
    where: eq(orders.id, orderId),
    with: {
      user: {
        columns: safeUserColumns,
      },
      product: true,
    },
  });

  return order ?? null;
}

// 3. Filtrar pedidos por status (ex.: 'IN_REVIEW', 'SENT', 'DELIVERED')
export async function listOrdersByStatus(status: OrderStatus) {
  return db.query.orders.findMany({
    where: eq(orders.status, status),
    orderBy: [desc(orders.createdAt)],
    with: {
      user: {
        columns: {
          id: true,
          name: true,
          phone: true,
          neighborhood: true,
        },
      },
      product: {
        columns: {
          id: true,
          name: true,
          size: true,
          basePriceCents: true,
        },
      },
    },
  });
}