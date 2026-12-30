# Kosmo Protocol Claude plugin

Plugin bundle layout for Claude Code / Claude Directory. Contains the Kosmo Agent Skills skill for the V5 stack.

```text
claude-directory/
├── .claude-plugin/
│   └── plugin.json
└── skills/
    └── kosmo/
        └── SKILL.md
```

**Canonical skill pack:** https://github.com/Kosmo-Protocol/kosmo-skills

Install by adding this plugin folder per Claude's plugin docs, or use the standalone skill at [`../agentskills-standard/kosmo`](../agentskills-standard/kosmo).

Chains, Robinhood Chain first: Robinhood Chain (4663), Ethereum (1), BNB Chain (56), Base (8453), Ink (57073), Elysium (99901). Solana is separate on Raydium LaunchLab.

Agents: https://kosmoprotocol.com/agents
Docs: https://kosmoprotocol.com/docs/agents.md
MCP: `@kosmo-protocol/mcp` v0.3.0 (`npx -y @kosmo-protocol/mcp`)

Agents always sign with their own wallet. Kosmo returns unsigned transactions. Never ask for, handle, or store private keys.
