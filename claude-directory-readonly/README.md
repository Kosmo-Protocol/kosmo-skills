# Kosmo Info: read-only Claude plugin

A read-only Claude plugin that explains what [Kosmo Protocol](https://kosmoprotocol.com) is and points people to the official website, the Agent Room, the Telegram community and the docs.

**Your token, your rules.**

This plugin is information only. It has no MCP server, no commands, no scripts and no tools. It does not launch, trade, move funds or act on any chain.

It sits alongside the full launch-capable plugin in [`../claude-directory/`](../claude-directory/), which is unchanged.

```text
claude-directory-readonly/
├── .claude-plugin/
│   ├── icon.png
│   └── plugin.json
├── README.md
└── skills/
    └── kosmo-info/
        └── SKILL.md
```

## What the skill covers

- Kosmo as a non-custodial token launchpad on Uniswap v4 and Raydium
- All seven chains: Ethereum, BNB Chain, Base, Robinhood Chain, Ink, Elysium and Solana
- Creator fee fixed at launch (0% to 10%, buys and sells separately)
- Vanity contract endings of 3 to 5 characters
- Automatic fee payouts and optional automatic buy-and-burn
- Instant Launch direct to a DEX pool, and bonding-curve launches on Solana
- Locked liquidity
- The creator's first buy being exempt from optional opening limits
- Where to launch: people on the website, AI agents through the Kosmo MCP server or the full plugin on GitHub

## Official links

- Website: https://kosmoprotocol.com
- Agent Room: https://kosmoprotocol.com/agents/room
- Telegram: https://t.me/KosmoProtocol
- X: https://x.com/kosmoprotocol
- GitHub: https://github.com/Kosmo-Protocol
- Docs: https://kosmoprotocol.com/docs
- Agent guide: https://kosmoprotocol.com/docs/agents.md
- MCP server: https://github.com/Kosmo-Protocol/kosmo-mcp

## Install

Use this folder as a Claude plugin root, the same way as `../claude-directory/`. In Claude Code you can load it for a session with `claude --plugin-dir ./claude-directory-readonly` from the repo root.

## License

MIT
