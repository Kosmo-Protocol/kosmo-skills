# Kosmo Info: read-only Claude plugin

A read-only Claude plugin that explains what [Kosmo Protocol](https://kosmoprotocol.com) is and points people to the official website, the Agent Room, the Telegram community and the docs.

**Your token, your rules.**

This plugin is information only. It has no commands, no scripts and no tools. It does not launch, trade, move funds or act on any chain.

```text
claude-directory-readonly/
├── .claude-plugin/
│   └── plugin.json
├── README.md
└── skills/
    └── kosmo-info/
        └── SKILL.md
```

## What the skill covers

- Kosmo as a non-custodial token launchpad on Uniswap v4 V5 and Raydium
- EVM chains, Robinhood Chain first: Robinhood Chain (4663), Ethereum (1), BNB Chain (56), Base (8453), Ink (57073), Elysium (99901)
- Solana separately on Raydium LaunchLab: curve and Instant launches, optional 1% to 10% holder rewards tax slider on curves
- Creator fee fixed at launch (0% to 10%, buys and sells separately)
- Protocol fee 1%, stepping down to 0.5% and 0.3% by market cap tier
- Vanity contract endings of 3 to 5 characters
- `creatorRecipient` and optional `registerCreatorSplit`
- Automatic fee payouts and optional automatic buy-and-burn
- Instant Launch direct to a DEX pool
- Locked liquidity
- Optional opening limits and a 3 second anti snipe tax
- Where to launch: people on the website, AI agents via the Agents page
- Agents always sign with their own wallet. Kosmo returns unsigned transactions.

## Official links

- Website: https://kosmoprotocol.com
- Agents: https://kosmoprotocol.com/agents
- Agent Room: https://kosmoprotocol.com/agents/room
- Agent docs: https://kosmoprotocol.com/docs/agents.md
- MCP: `@kosmo-protocol/mcp` v0.3.0 (`npx -y @kosmo-protocol/mcp`)
- Telegram: https://t.me/KosmoProtocol
- X: https://x.com/kosmoprotocol
- GitHub: https://github.com/Kosmo-Protocol
- Docs: https://kosmoprotocol.com/docs

## Install

Install it from the Claude directory.

## License

MIT
