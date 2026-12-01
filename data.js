/**
 * Crytonix AI Workshop - Multi-Agent System with Claude (Node.js)
 * Instructor / Author: Keerthivasan
 *
 * data.js - fake store data shared by the specialist agents
 * (stands in for a real database or API).
 */

export const ORDERS = {
  A1001: { item: 'Wireless Mouse', amount: 1299, status: 'delivered', deliveredDaysAgo: 3 },
  A1002: { item: 'Mechanical Keyboard', amount: 5499, status: 'shipped', courier: 'BlueDart', eta: '2 days' },
  A1003: { item: 'USB-C Hub', amount: 2199, status: 'delivered', deliveredDaysAgo: 40 },
};

export const REFUND_POLICY = {
  windowDays: 30,
  rules: [
    'Refunds allowed within 30 days of delivery.',
    'Item must be unused or faulty, in original packaging.',
    'Orders not yet delivered can be cancelled instead of refunded.',
  ],
};

export function findOrder(orderId) {
  const id = String(orderId || '').toUpperCase();
  return ORDERS[id] ? { order_id: id, ...ORDERS[id] } : { error: `No order found with ID ${orderId}` };
}
