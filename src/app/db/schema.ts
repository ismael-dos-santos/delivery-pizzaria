import { pgTable, pgEnum, serial, text, integer, boolean, timestamp, index, check } from 'drizzle-orm/pg-core';
import { relations, sql } from 'drizzle-orm';
import { uuidv7 } from 'uuidv7';

// Tabela de usuários --------------------------------------------------------
export const userRoleEnum = pgEnum('user_role', [
  'CUSTOMER',
  'ADMIN',
]);

export const users = pgTable(
  'users',
  {
    id: text('id').primaryKey().$defaultFn(() => uuidv7()),
    name: text('name').notNull(),
    email: text('email').notNull().unique(),
    phone: text('phone').notNull(),
    passwordHash: text('password_hash').notNull(),
    role: userRoleEnum('role').default('CUSTOMER').notNull(),
    isActive: boolean('is_active').default(true).notNull(),

    street: text('street'),
    number: text('number'),
    complement: text('complement'),
    neighborhood: text('neighborhood'),
    city: text('city'),
    zipCode: text('zip_code'),

    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('users_email_idx').on(table.email),
    index('users_phone_idx').on(table.phone),
  ]
);

// Tabela de produtos --------------------------------------------------------
export const products = pgTable(
  'products',
  {
    id: serial('id').primaryKey(),
    name: text('name').notNull(),
    ingredients: text('ingredients'), // Opcional no banco
    image: text('image'), // Caminho ou URL da imagem (opcional no início)
    priceCents: integer('price_cents').notNull(), // Valor em centavos (ex.: 4990 = R$ 49,90)
    isActive: boolean('is_active').default(true).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('products_name_idx').on(table.name),
    check('price_positive_check', sql`${table.priceCents} >= 0`),
  ]
);

// Tabela de Order products ----------------------------------------------------
export const pizzaSizeEnum = pgEnum('pizza_size', [
  'BROTINHO',
  'MEDIA',
  'GRANDE',
  'FAMILIA',
]);

export const orderProducts = pgTable(
  'order_products',
  {
    id: serial('id').primaryKey(),
    name: text('name').notNull(),
    slug: text('slug').notNull().unique(),
    description: text('description').notNull(),
    size: pizzaSizeEnum('size').default('GRANDE').notNull(),
    basePriceCents: integer('base_price_cents').notNull(),
    isAvailable: boolean('is_available').default(true).notNull(),
    imageUrl: text('image_url'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('order_products_available_idx').on(table.isAvailable),
    index('order_products_slug_idx').on(table.slug),
  ]
);

// Tabela de Order -----------------------------------------------------------
export const orderStatusEnum = pgEnum('order_status', [
  'INITIALIZED',       // Inicializado
  'IN_REVIEW',         // Em Análise
  'PAID',              // Pago
  'PAY_UPON_DELIVERY', // Receber na entrega
  'SENT',              // Enviado
  'DELIVERED',         // Entregue
  'CANCELED',          // Cancelado
]);

export const paymentMethodEnum = pgEnum('payment_method', [
  'PIX',
  'CREDIT_CARD',
  'DEBIT_CARD',
  'CASH',
]);

export const orders = pgTable(
  'orders',
  {
    id: serial('id').primaryKey(),
    orderCode: text('order_code').notNull().unique(),
    // Corrigido para `text` porque `users.id` usa UUIDv7 em texto
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    productId: integer('product_id')
      .notNull()
      .references(() => orderProducts.id, { onDelete: 'restrict' }),

    status: orderStatusEnum('status').default('INITIALIZED').notNull(),
    paymentMethod: paymentMethodEnum('payment_method').notNull(),
    isPaid: boolean('is_paid').default(false).notNull(),

    quantity: integer('quantity').default(1).notNull(),
    crust: text('crust'),
    notes: text('notes'),

    unitPriceCents: integer('unit_price_cents').notNull(),
    crustPriceCents: integer('crust_price_cents').default(0).notNull(),
    deliveryFeeCents: integer('delivery_fee_cents').default(0).notNull(),
    totalPriceCents: integer('total_price_cents').notNull(),

    deliveryAddress: text('delivery_address').notNull(),

    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('orders_user_id_idx').on(table.userId),
    index('orders_product_id_idx').on(table.productId),
    index('orders_status_idx').on(table.status),
    index('orders_created_at_idx').on(table.createdAt),
  ]
);

// Relacionamentos para consultas aninhadas com `db.query` -------------------

// Um usuário pode ter vários pedidos (`many`)
export const usersRelations = relations(users, ({ many }) => ({
  orders: many(orders),
}));

// Um item/variação de pedido pode aparecer em vários pedidos (`many`)
export const orderProductsRelations = relations(orderProducts, ({ many }) => ({
  orders: many(orders),
}));

// Cada pedido pertence a um usuário e a um item de produto (`one`)
export const ordersRelations = relations(orders, ({ one }) => ({
  user: one(users, {
    fields: [orders.userId], // Coluna local em `orders`
    references: [users.id], // Chave primária correspondente em `users`
  }),
  product: one(orderProducts, {
    fields: [orders.productId], // Coluna local em `orders`
    references: [orderProducts.id], // Chave primária correspondente em `orderProducts`
  }),
}));