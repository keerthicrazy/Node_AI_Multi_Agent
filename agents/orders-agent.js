/**
 * Crytonix AI Workshop - Multi-Agent System with Claude (Node.js)
 * Instructor / Author: Keerthivasan
 *
 * Specialist 1: Orders Agent
 * Job: order status and delivery tracking. Nothing else.
 * Tools: get_order_status
 */

import { Agent, mockToolCalls, mockAnswer, mockSeen } from '../agent.js';
import { findOrder } from '../data.js';

const tools = [
  {
    definition: {
      name: 'get_order_status',
      description: 'Look up an order by ID. Returns item, amount (INR), status, courier and ETA or delivery info.',
      input_schema: {
        type: 'object',
        properties: { order_id: { type: 'string', description: 'Order ID, e.g. A1002' } },
        required: ['order_id'],
      },
    },
    run: ({ order_id }) => findOrder(order_id),
  },
];

// Offline stand-in for Claude: look up the order, then describe it
function mock(messages) {
  const task = messages[0].content;
  const orderId = (task.match(/[A-Z]\d{4}/i) || [])[0];
  const seen = mockSeen(messages);

  if (!orderId) return mockAnswer('I need an order ID to check the status.');
  if (!seen.get_order_status) return mockToolCalls(['get_order_status', { order_id: orderId }]);

  const o = seen.get_order_status[0];
  if (o.error) return mockAnswer(`Order ${orderId.toUpperCase()} was not found.`);
  if (o.status === 'shipped') return mockAnswer(`Order ${o.order_id} (${o.item}) has shipped with ${o.courier}; expected in ${o.eta}.`);
  return mockAnswer(`Order ${o.order_id} (${o.item}) was delivered ${o.deliveredDaysAgo} days ago.`);
}

export const ordersAgent = new Agent({
  name: 'Orders Agent',
  model: process.env.WORKER_MODEL || 'claude-haiku-5-5',
  system: `You are the Orders specialist at Crytonix Store.
You ONLY handle order status and delivery tracking.
Always use get_order_status. Reply in 1-2 factual sentences for the supervisor (not the customer).`,
  tools,
  mock,
});
