# Multi-Agent System with Claude (Node.js)

**Crytonix AI Workshop** · Instructor / Author: **Keerthivasan**

A simple **supervisor + specialists** multi-agent system. A Supervisor agent reads the
customer's message, splits it into tasks, and delegates each task to a specialist agent.
The specialists use their own tools, report back, and the Supervisor writes one reply.

![Architecture](architecture.png)

---

## Single agent vs multi-agent

| | Single agent (previous class) | Multi-agent (this example) |
|---|---|---|
| Agents | 1 agent, all tools | 1 supervisor + 2 specialists |
| Tools per agent | Everything | Only what that job needs |
| Prompts | One long prompt | Short, focused prompt per agent |
| Models | One model | Strong model plans, fast model works |
| Parallel work | No | Specialists run at the same time |

**When to use multi-agent:** when one agent has too many tools or rules to follow well,
or when parts of a task are independent and can run in parallel.
**When not to:** for small tasks. More agents means more LLM calls, more cost and more latency.

## The agents

| Agent | Model | Job | Tools |
|---|---|---|---|
| 🧭 Supervisor | `claude-sonnet-5-5` | Split, delegate, write the reply | `ask_orders_agent`, `ask_refunds_agent` (the other agents) |
| 📦 Orders Agent | `claude-haiku-5-5` | Order status and tracking | `get_order_status` |
| 💰 Refunds Agent | `claude-haiku-5-5` | Refund eligibility and tickets | `get_order_status`, `get_refund_policy`, `create_refund_ticket` |

## Files

| File | What it shows |
|---|---|
| `agent.js` | One reusable `Agent` class (Think → Act → Observe) + `agentAsTool()` |
| `agents/supervisor.js` | The orchestrator; its tools are the other agents |
| `agents/orders-agent.js` | Specialist 1 |
| `agents/refunds-agent.js` | Specialist 2 |
| `data.js` | Fake orders and refund policy |
| `main.js` | Runs the team in the terminal and prints each agent's steps, indented |
| `server.js` | Express server: runs the team and streams every agent's steps to the browser |
| `public/index.html` | Web UI: customer chat (left) + the team at work (right) |

## The key idea: an agent can be a tool

```js
// agent.js
export function agentAsTool(agent, toolName, description) {
  return {
    definition: { name: toolName, description, input_schema: { /* { task } */ } },
    run: async ({ task }) => ({ answer: await agent.run(task) }),  // a whole agent loop runs here
  };
}
```

The Supervisor sees `ask_refunds_agent` as just another tool. When it calls it, a full
Refunds Agent loop runs, and the agent's final answer becomes the tool result.

## Run it

```bash
npm install
cp .env.example .env        # Windows: copy .env.example .env
# add your ANTHROPIC_API_KEY  (or set MOCK_LLM=true to run offline)

npm run ui                  # web UI → open http://localhost:3000
npm start                   # default question (terminal)
node main.js "Can I return order A1003?"
npm run demo                # 3 questions
```

### Web UI

![Web UI](ui_screenshot.png)

- **Left:** the customer chat, with three example questions.
- **Right:** a **Supervisor card** holds one card per specialist it delegated to. Specialists
  started in the same step sit **side by side** with an "in parallel" tag, and each shows its
  own task, tool calls, results and report.

How it works: every event from `Agent.run()` carries a `runId`, and a specialist's events also
carry the `parentCallId` of the supervisor tool call that started it. `server.js` streams the
events as NDJSON; the page uses those IDs to nest each specialist under the right delegation.

Tip for live demos in mock mode: set `MOCK_DELAY_MS=700` in `.env` so each step pauses
briefly and the class can watch the agents work in parallel.

### Sample output (terminal)

```
👤 Customer: Where is my order A1002? Also I want a refund for order A1001, the mouse stopped working.

🧭 Supervisor ➜ delegates ask_orders_agent
    📦 Orders Agent ← task: "Customer asks for the status of order A1002."
🧭 Supervisor ➜ delegates ask_refunds_agent
    💰 Refunds Agent ← task: "Customer wants a refund for order A1001. ..."
    📦 Orders Agent 🔧 calls get_order_status({"order_id":"A1002"})
    💰 Refunds Agent 🔧 calls get_order_status({"order_id":"A1001"})
    💰 Refunds Agent 🔧 calls get_refund_policy({})
    ...
    📦 Orders Agent ✔ reports back: Order A1002 has shipped with BlueDart; expected in 2 days.
    💰 Refunds Agent 🔧 calls create_refund_ticket({"order_id":"A1001", ...})
    💰 Refunds Agent ✔ reports back: Eligible: refund ticket R707534 raised for order A1001.

🧭 Supervisor → customer:
Thanks for reaching out! Here is an update:
- Order A1002 (Mechanical Keyboard) has shipped with BlueDart; expected in 2 days.
- Eligible: refund ticket R707534 raised for order A1001 (Wireless Mouse, ₹1299).
```

Notice the two specialists' lines interleave: they run **in parallel** (`Promise.all` in `agent.js`).

## Key points to remember

1. **Every agent is the same loop.** Only the name, model, prompt and tools change.
2. **Agents as tools** is the simplest way to connect agents.
3. **Give each specialist only the tools it needs.** Fewer tools means better tool choices.
4. **Write self-contained tasks.** A specialist sees only the task text, not the customer chat.
5. **Every agent has its own `MAX_STEPS`.** A stuck specialist cannot hang the whole system.

## Try it (class exercises)

1. Add a **Shipping Agent** with a `reschedule_delivery` tool, and register it with the Supervisor.
2. Add a **Reviewer Agent** that checks the Supervisor's reply for tone before it goes out.
3. Ask an off-topic question ("What's the weather?"). What should the Supervisor do?

---
*Crytonix AI Workshop · Instructor / Author: Keerthivasan*
