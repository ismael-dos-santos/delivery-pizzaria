import { asc, desc, eq } from 'drizzle-orm';
import { db } from './index';
import {
  users,
  products,
  orderProducts,
  orders,
  orderStatusEnum,
  paymentMethodEnum,
  pizzaSizeEnum,
} from './schema';

type OrderStatus = (typeof orderStatusEnum.enumValues)[number];
type PaymentMethod = (typeof paymentMethodEnum.enumValues)[number];
type PizzaSize = (typeof pizzaSizeEnum.enumValues)[number];

export interface CreateOrderInput {
  userId: number;
  productId: number;
  paymentMethod: PaymentMethod;
  quantity?: number;
  crust?: string;
  crustPriceCents?: number;
  deliveryFeeCents?: number;
  notes?: string;
  deliveryAddress: string;
}

// 1. Listar produtos ativos do catálogo base
export async function listActiveProducts() {
  return db
    .select({
      id: products.id,
      name: products.name,
      ingredients: products.ingredients,
      image: products.image,
      priceCents: products.priceCents,
      isActive: products.isActive,
    })
    .from(products)
    .where(eq(products.isActive, true))
    .orderBy(asc(products.name));
}

// 2. Listar sabores/tamanhos disponíveis para pedido
export async function listAvailableOrderProducts(size?: PizzaSize) {
  if (size) {
    return db
      .select()
      .from(orderProducts)
      .where(eq(orderProducts.size, size))
      .orderBy(asc(orderProducts.name));
  }

  return db
    .select()
    .from(orderProducts)
    .where(eq(orderProducts.isAvailable, true))
    .orderBy(asc(orderProducts.name));
}

// 3. Buscar usuário por e-mail (sem expor passwordHash)
export async function findUserByEmail(email: string) {
  const normalizedEmail = email.trim().toLowerCase();

  const rows = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      phone: users.phone,
      role: users.role,
      isActive: users.isActive,
      street: users.street,
      number: users.number,
      complement: users.complement,
      neighborhood: users.neighborhood,
      city: users.city,
      zipCode: users.zipCode,
    })
    .from(users)
    .where(eq(users.email, normalizedEmail));

  return rows[0] ?? null;
}

// 4. Criar pedido com snapshot de preço e endereço
export async function createOrder(input: CreateOrderInput) {
  const quantity = input.quantity ?? 1;
  const crustPriceCents = input.crustPriceCents ?? 0;
  const deliveryFeeCents = input.deliveryFeeCents ?? 0;

  if (quantity < 1) {
    throw new Error('A quantidade do pedido deve ser maior que zero.');
  }

  const [item] = await db
    .select()
    .from(orderProducts)
    .where(eq(orderProducts.id, input.productId));

  if (!item || !item.isAvailable) {
    throw new Error('Item selecionado indisponível no momento.');
  }

  const unitPriceCents = item.basePriceCents;
  const totalPriceCents =
    unitPriceCents * quantity + crustPriceCents + deliveryFeeCents;
  const orderCode = `PZ-${Date.now()}`;

  const [created] = await db
    .insert(orders)
    .values({
      orderCode,
      userId: input.userId,
      productId: item.id,
      paymentMethod: input.paymentMethod,
      quantity,
      crust: input.crust ?? 'Tradicional',
      notes: input.notes ?? null,
      unitPriceCents,
      crustPriceCents,
      deliveryFeeCents,
      totalPriceCents,
      deliveryAddress: input.deliveryAddress,
    })
    .returning();

  return created;
}

// 5. Listar pedidos recentes com dados do cliente e do sabor
export async function listRecentOrders() {
  return db
    .select({
      id: orders.id,
      orderCode: orders.orderCode,
      status: orders.status,
      paymentMethod: orders.paymentMethod,
      isPaid: orders.isPaid,
      quantity: orders.quantity,
      crust: orders.crust,
      notes: orders.notes,
      totalPriceCents: orders.totalPriceCents,
      deliveryAddress: orders.deliveryAddress,
      createdAt: orders.createdAt,
      customerName: users.name,
      customerPhone: users.phone,
      pizzaName: orderProducts.name,
      pizzaSize: orderProducts.size,
    })
    .from(orders)
    .innerJoin(users, eq(orders.userId, users.id))
    .innerJoin(orderProducts, eq(orders.productId, orderProducts.id))
    .orderBy(desc(orders.createdAt));
}

// 6. Atualizar status do pedido (ex.: PENDING -> PREPARING -> OUT_FOR_DELIVERY)
export async function updateOrderStatus(orderId: number, status: OrderStatus) {
  const [updated] = await db
    .update(orders)
    .set({
      status,
      updatedAt: new Date(),
    })
    .where(eq(orders.id, orderId))
    .returning();

  return updated ?? null;
}