/**
 * Crytonix AI Workshop - Multi-Agent System with Claude (Node.js)
 * Instructor / Author: Keerthivasan
 *
 * The Supervisor (orchestrator) agent.
 * Job: understand the customer, split the request into tasks, delegate each
 * task to the right specialist, then write ONE reply to the customer.
 *
 * Its "tools" are the other agents (wrapped with agentAsTool).
 * It never touches order data itself.
 */

import { Agent, agentAsTool, mockToolCalls, mockAnswer, mockSeen } from '../agent.js';
import { ordersAgent } from './orders-agent.js';
import { refundsAgent } from './refunds-agent.js';

const tools = [
  agentAsTool(
    ordersAgent,
    'ask_orders_agent',
    'Delegate an order-status or delivery-tracking question to the Orders specialist. Include the order ID.'
  ),
  agentAsTool(
    refundsAgent,
    'ask_refunds_agent',
    'Delegate a refund or return request to the Refunds specialist. Include the order ID and the reason.'
  ),
];

// Offline stand-in for Claude: split the question by order ID and route each part
function mock(messages) {
  const question = messages[0].content;
  const seen = mockSeen(messages);
  const answers = [...(seen.ask_orders_agent || []), ...(seen.ask_refunds_agent || [])];

  if (answers.length) {
    return mockAnswer('Thanks for reaching out! Here is an update:\n' + answers.map((a) => `- ${a.answer}`).join('\n'));
  }

  // One clause per order ID, e.g. "Where is A1002? Also refund A1001"
  const clauses = question.split(/(?<=[.?!])\s+|\band\b|\balso\b/i).filter((c) => /[A-Z]\d{4}/i.test(c));
  if (!clauses.length) return mockAnswer('Could you share your order ID (for example A1001) so I can help?');

  const calls = clauses.map((clause) => {
    const id = clause.match(/[A-Z]\d{4}/i)[0].toUpperCase();
    return /refund|return|money back|not working|broken|stopped/i.test(clause)
      ? ['ask_refunds_agent', { task: `Customer wants a refund for order ${id}. Their words: "${clause.trim()}"` }]
      : ['ask_orders_agent', { task: `Customer asks for the status of order ${id}.` }];
  });
  return mockToolCalls(...calls); // several delegations in ONE step → they run in parallel
}

export const supervisor = new Agent({
  name: 'Supervisor',
  model: process.env.SUPERVISOR_MODEL || 'claude-sonnet-5-5',
  system: `You are the Supervisor of the Crytonix Store support team.
You do not look up data yourself. You have two specialists:
- ask_orders_agent: order status and delivery tracking
- ask_refunds_agent: refunds and returns
Break the customer's message into separate tasks and delegate each one with a clear, self-contained task.
If tasks are independent, delegate them in the same step so they run in parallel.
When all specialists have answered, write ONE short, friendly reply to the customer. Amounts are in INR.`,
  tools,
  mock,
});
