---
vip: <number>
title: <short descriptive title>
type: <Core | Interface | Contract | Meta | Informational>
status: <Draft | Review | Vote | Final | Rejected | Withdrawn>
author: <Name (@github-handle or 0xAddress)>
created: <YYYY-MM-DD>
snapshot-block: <block number or tbd>
vote-start: <YYYY-MM-DD HH:MM UTC or tbd>
vote-end: <YYYY-MM-DD HH:MM UTC or tbd>
multisig-tx-id: <MultiSigTimelock tx id or n/a>
calldata-keccak256: <0x... or n/a>
---

## Abstract

A concise 3–5 sentence summary of what changes and why.

## Motivation

Why this proposal is needed and what problem remains unsolved without it.

## Specification

Exact technical, consensus, contract, or procedural specification. `Core` proposals must describe both `gvbc` and `ovbc` (or successor client) behavior and ForkID impact.

## Rationale

Alternative options considered and why this design was chosen.

## Backwards Compatibility

Impact on existing nodes, contracts, wallets, pools, explorers, and exchanges.

## Test Cases

Verification steps and results (including VirBiCoin Testnet `3290` / cross-client parity checks for `Core` proposals).

## Security Considerations

Threat model, edge cases, mitigations, and audit requirements where funds or consensus are affected.

## Execution Plan

Who executes what step, target timing/block, and rollback procedure.

## Copyright

Copyright and related rights waived via [CC0](../LICENSE).
