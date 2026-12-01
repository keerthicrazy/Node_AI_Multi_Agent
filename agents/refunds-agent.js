/**
 * Crytonix AI Workshop - Multi-Agent System with Claude (Node.js)
 * Instructor / Author: Keerthivasan
 *
 * Specialist 2: Refunds Agent
 * Job: decide refund eligibility and raise refund tickets. Nothing else.
 * Tools: get_order_status, get_refund_policy, create_refund_ticket
 */

import fs from 'node:fs';
import { Agent, mockToolCalls, mockAnswer, mockSeen } from '../agent.js';
import { findOrder, REFUND_POLICY } from '../data.js';

const tools = [
  {
    definition: {
      name: 'get_order_status',
      description: 'Look up an order by ID to see if and when it was delivered.',
      input_schema: {
        type: 'object',
        properties: { order_id: { type: 'string' } },
        required: ['order_id'],
      },
    },
    run: ({ order_id }) => findOrder(order_id),
  },
  {
    definition: {
      name: 'get_refund_policy',
      description: 'Returns the refund policy. Always check it before deciding.',
      input_schema: { type: 'object', properties: {} },
    },
    run: () => REFUND_POLICY,
  },
  {
    definition: {
      name: 'create_refund_ticket',
      description: 'Raise a refund ticket. Only call this when the order is eligible under the policy.',
      input_schema: {
        type: 'object',
        properties: {
          order_id: { type: 'string' },
          reason: { type: 'string' },
        },
        required: ['order_id', 'reason'],
      },
    },
    run: ({ order_id, reason }) => {
      const ticket = { ticket_id: 'R' + Date.now().toString().slice(-6), order_id, reason, created_at: new Date().toISOString() };
      fs.appendFileSync('refund_tickets.jsonl', JSON.stringify(ticket) + '\n');
      return { success: true, ...ticket };
    },
  },
];

// Offline stand-in for Claude: order → policy → (ticket) → answer
function mock(messages) {
  const task = messages[0].content;
  const orderId = (task.match(/[A-Z]\d{4}/i) || [])[0];
  const seen = mockSeen(messages);

  if (!orderId) return mockAnswer('I need an order ID to check refund eligibility.');
  // First step: Claude can ask for two independent tools at once
  if (!seen.get_order_status) return mockToolCalls(['get_order_status', { order_id: orderId }], ['get_refund_policy', {}]);

  const o = seen.get_order_status[0];
  const policy = seen.get_refund_policy[0];
  if (o.error) return mockAnswer(`Order ${orderId.toUpperCase()} was not found, so no refund can be raised.`);
  if (o.status !== 'delivered') return mockAnswer(`Order ${o.order_id} is not delivered yet; it can be cancelled instead of refunded.`);
  if (o.deliveredDaysAgo > policy.windowDays)
    return mockAnswer(`Not eligible: order ${o.order_id} was delivered ${o.deliveredDaysAgo} days ago, outside the ${policy.windowDays}-day window.`);
  if (!seen.create_refund_ticket)
    return mockToolCalls(['create_refund_ticket', { order_id: o.order_id, reason: `Customer refund request for ${o.item}` }]);

  const t = seen.create_refund_ticket[0];
  return mockAnswer(`Eligible: refund ticket ${t.ticket_id} raised for order ${o.order_id} (${o.item}, ₹${o.amount}).`);
}

export const refundsAgent = new Agent({
  name: 'Refunds Agent',
  model: process.env.WORKER_MODEL || 'claude-haiku-5-5',
  system: `You are the Refunds specialist at Crytonix Store.
You ONLY handle refund and return requests.
Check the order and the refund policy before deciding. If eligible, create a refund ticket.
Reply in 1-2 factual sentences for the supervisor (not the customer), including any ticket ID.`,
  tools,
  mock,
});
