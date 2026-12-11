# VirBiCoin Improvement Proposals (VIPs)

Standardized governance and protocol specification repository for **VirBiCoin (Chain ID `329`)**.

## Categories

| Type | Scope | Approval / Passing Threshold | Execution Path |
| --- | --- | --- | --- |
| **Core** | Consensus, forks, EVM rules, P2P | `Yes / (Yes + No) >= 2/3` | Coordinated `gvbc` & `ovbc` release + node upgrades |
| **Interface** | JSON-RPC, explorer/API standards, wallet UX | `Yes > No` | Client / tooling maintainers |
| **Contract** | Administered DeFi / Bridge contract changes | `Yes > No` | 2-of-3 MultiSigTimelock (`48h` delay) |
| **Meta** | VIP process, governance rules, parameters | `Yes / (Yes + No) >= 2/3` | Repository maintainers |
| **Informational** | Guidelines, conventions, non-binding designs | `Yes > No` | N/A |

## Proposal Lifecycle

1. **Draft** — Initial specification PR under `VIPs/vip-NNNN.md` using [VIP-TEMPLATE.md](VIP-TEMPLATE.md).
2. **Review** — Technical feasibility, consensus impact, and security review (including testnet `3290` verification for `Core` proposals).
3. **Vote** — 14-day off-chain EIP-712 signaling period (`chainId: 329`) weighted by `VBCG` balance + WVBC/VBCG LP share at `snapshot-block`.
4. **Final** — Accepted proposals proceed to execution (`Execution Plan` / `MultiSigTimelock`); rejected or withdrawn proposals move to `Rejected` / `Withdrawn`.

## Voting & Reproducible Tally

Votes are collected as EIP-712 typed-data signatures in `votes/vip-NNNN.jsonl` (one JSON object per line) and tallied deterministically:

```bash
node scripts/validate-vips.mjs
node --test tests/*.test.mjs
node scripts/tally.mjs votes/vip-0001.jsonl snapshot-weights.json --type Meta --vote-start 1765411200 --vote-end 1766620800
```

See [VIP-1](VIPs/vip-0001.md) for the full governance, quorum, and bias-mitigation specification.

## License

All VIPs and templates in this repository are dedicated to the public domain under [CC0-1.0](LICENSE).
