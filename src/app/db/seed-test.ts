import 'dotenv/config';
import { eq } from 'drizzle-orm';
import { db } from './index';
import { users, products, orderProducts, orders } from './schema';

async function runSeedTest() {
  // 1. Inserir ou buscar um usuario de teste
  const existingUsers = await db
    .select()
    .from(users)
    .where(eq(users.email, 'cliente.teste@pizzaria.local'));

  let customer = existingUsers[0];

  if (!customer) {
    const [createdUser] = await db
      .insert(users)
      .values({
        name: 'Lucas Mendes',
        email: 'cliente.teste@pizzaria.local',
        phone: '11999990000',
        passwordHash: 'hash_exemplo_seguro',
        street: 'Rua das Flores',
        number: '120',
        neighborhood: 'Centro',
        city: 'Salto',
        zipCode: '13320-000',
      })
      .returning();

    customer = createdUser;
  }

  // 2. Inserir ou buscar um item na tabela base `products`
  const existingProducts = await db
    .select()
    .from(products)
    .where(eq(products.name, 'Pizza Calabresa Tradicional'));

  let baseProduct = existingProducts[0];

  if (!baseProduct) {
    const [createdProduct] = await db
      .insert(products)
      .values({
        name: 'Pizza Calabresa Tradicional',
        ingredients: 'Molho de tomate, mussarela, calabresa fatiada e cebola',
        image: '/images/calabresa.jpg',
        priceCents: 4800, // R$ 48,00
        isActive: true,
      })
      .returning();

    baseProduct = createdProduct;
  }

  // 3. Inserir ou buscar um item na tabela `order_products`
  const existingOrderProducts = await db
    .select()
    .from(orderProducts)
    .where(eq(orderProducts.slug, 'calabresa-grande'));

  let orderProduct = existingOrderProducts[0];

  if (!orderProduct) {
    const [createdOrderProduct] = await db
      .insert(orderProducts)
      .values({
        name: 'Calabresa',
        slug: 'calabresa-grande',
        description:
          baseProduct.ingredients ??
          'Molho de tomate, mussarela, calabresa fatiada e cebola',
        size: 'GRANDE',
        basePriceCents: baseProduct.priceCents,
        isAvailable: true,
        imageUrl: baseProduct.image,
      })
      .returning();

    orderProduct = createdOrderProduct;
  }

  // 4. Criar um pedido na tabela `orders` com snapshot de preco e endereco
  const deliveryFeeCents = 800; // R$ 8,00
  const quantity = 1;
  const totalPriceCents =
    orderProduct.basePriceCents * quantity + deliveryFeeCents;

  const [createdOrder] = await db
    .insert(orders)
    .values({
      orderCode: `PZ-${Date.now()}`,
      userId: customer.id,
      productId: orderProduct.id,
      paymentMethod: 'PIX',
      quantity,
      crust: 'Tradicional',
      notes: 'Bem assada',
      unitPriceCents: orderProduct.basePriceCents,
      crustPriceCents: 0,
      deliveryFeeCents,
      totalPriceCents,
      deliveryAddress: `${customer.street}, ${customer.number} - ${customer.neighborhood}, ${customer.city}`,
    })
    .returning();

  // 5. Consultar os registros de todas as tabelas para conferência
  const allUsers = await db.select().from(users);
  const allProducts = await db.select().from(products);
  const allOrderProducts = await db.select().from(orderProducts);
  const allOrders = await db
    .select({
      orderId: orders.id,
      orderCode: orders.orderCode,
      status: orders.status,
      totalPriceCents: orders.totalPriceCents,
      customerName: users.name,
      pizzaName: orderProducts.name,
      deliveryAddress: orders.deliveryAddress,
    })
    .from(orders)
    .innerJoin(users, eq(orders.userId, users.id))
    .innerJoin(orderProducts, eq(orders.productId, orderProducts.id));

  console.log('--- Resumo do Seed Test ---');
  console.log('Usuários:', allUsers.length, '| Último criado:', customer.email);
  console.log(
    'Produtos (products):',
    allProducts.length,
    '| Item:',
    baseProduct.name
  );
  console.log(
    'Itens de pedido (order_products):',
    allOrderProducts.length,
    '| Item:',
    orderProduct.name
  );
  console.log(
    'Pedidos (orders):',
    allOrders.length,
    '| Novo pedido:',
    createdOrder.orderCode
  );
  console.log('Pedidos detalhados:', allOrders);
}

runSeedTest()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('Erro ao executar seed-test:', err);
    process.exit(1);
  });