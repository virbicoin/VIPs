#!/usr/bin/env node
/**
 * Deterministic VIP off-chain VBCG EIP-712 vote tally engine (BigInt wei precision).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SUPERMAJORITY_TYPES = new Set(['Core', 'Meta']);
const ALLOWED_CHOICES = new Set([1, 2, 3]);

function normalizeAddr(addr) {
  if (typeof addr !== 'string' || !/^0x[0-9a-fA-F]{40}$/.test(addr)) {
    throw new Error(`Invalid Ethereum address: ${addr}`);
  }
  return addr.toLowerCase();
}

function toBigIntWei(value) {
  if (typeof value === 'bigint') return value;
  if (typeof value === 'number') {
    if (!Number.isSafeInteger(value) || value < 0) {
      throw new Error(`Unsafe numeric weight (use decimal string wei): ${value}`);
    }
    return BigInt(value);
  }
  if (typeof value === 'string' && /^\d+$/.test(value)) {
    return BigInt(value);
  }
  throw new Error(`Invalid integer wei value: ${value}`);
}

/**
 * Tally VIP votes with window filtering, latest-timestamp deduplication,
 * operator bias exclusion, and dual quorum enforcement.
 */
export function tallyVotes({
  votes,
  weights,
  circulating,
  operatorAddresses = [],
  type,
  voteStart,
  voteEnd,
  minAccounts = 10,
  quorumBps = 1000,
}) {
  if (!type) throw new Error('VIP type is required');
  const circWei = toBigIntWei(circulating);
  const weightMap = new Map();
  for (const [rawAddr, rawWeight] of Object.entries(weights ?? {})) {
    weightMap.set(normalizeAddr(rawAddr), toBigIntWei(rawWeight));
  }
  const operators = new Set((operatorAddresses ?? []).map(normalizeAddr));

  const latestByVoter = new Map();
  let rejectedOutOfWindow = 0;
  let rejectedOperator = 0;

  for (const raw of votes ?? []) {
    const rec = raw?.message ? raw.message : raw;
    if (!rec || typeof rec !== 'object') continue;
    if (!ALLOWED_CHOICES.has(rec.choice)) continue;
    if (!Number.isInteger(rec.timestamp)) continue;
    if (voteStart != null && rec.timestamp < voteStart) {
      rejectedOutOfWindow++;
      continue;
    }
    if (voteEnd != null && rec.timestamp > voteEnd) {
      rejectedOutOfWindow++;
      continue;
    }
    const voter = normalizeAddr(rec.voter);
    if (operators.has(voter)) {
      rejectedOperator++;
      continue;
    }
    const prev = latestByVoter.get(voter);
    if (!prev || rec.timestamp > prev.timestamp) {
      latestByVoter.set(voter, {
        voter,
        choice: rec.choice,
        timestamp: rec.timestamp,
      });
    }
  }

  let yes = 0n;
  let no = 0n;
  let abstain = 0n;
  let zeroWeightVoters = 0;
  let eligibleVoters = 0;

  for (const entry of latestByVoter.values()) {
    const w = weightMap.get(entry.voter) ?? 0n;
    if (w === 0n) {
      zeroWeightVoters++;
      continue;
    }
    eligibleVoters++;
    if (entry.choice === 1) yes += w;
    else if (entry.choice === 2) no += w;
    else abstain += w;
  }

  const totalParticipatedWeight = yes + no + abstain;
  const requiredWeight = (circWei * BigInt(quorumBps) + 9999n) / 10000n;
  const weightQuorumMet = circWei > 0n && totalParticipatedWeight >= requiredWeight;
  const accountQuorumMet = eligibleVoters >= minAccounts;
  const quorumMet = weightQuorumMet && accountQuorumMet;

  const yesNoTotal = yes + no;
  const supermajority = SUPERMAJORITY_TYPES.has(type);
  let majorityMet = false;
  if (yesNoTotal > 0n) {
    majorityMet = supermajority ? yes * 3n >= yesNoTotal * 2n : yes > no;
  }

  const passed = quorumMet && majorityMet;

  return {
    type,
    supermajority,
    yes: yes.toString(),
    no: no.toString(),
    abstain: abstain.toString(),
    totalParticipatedWeight: totalParticipatedWeight.toString(),
    requiredWeight: requiredWeight.toString(),
    circulating: circWei.toString(),
    eligibleVoters,
    minAccounts,
    weightQuorumMet,
    accountQuorumMet,
    quorumMet,
    majorityMet,
    passed,
    rejectedOutOfWindow,
    rejectedOperator,
    zeroWeightVoters,
  };
}

function parseArgs(argv) {
  const positional = [];
  const opts = { operatorAddresses: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--type') opts.type = argv[++i];
    else if (a === '--vote-start') opts.voteStart = Number(argv[++i]);
    else if (a === '--vote-end') opts.voteEnd = Number(argv[++i]);
    else if (a === '--min-accounts') opts.minAccounts = Number(argv[++i]);
    else if (a === '--quorum-bps') opts.quorumBps = Number(argv[++i]);
    else if (a === '--operator') opts.operatorAddresses.push(argv[++i]);
    else positional.push(a);
  }
  return { positional, opts };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { positional, opts } = parseArgs(process.argv.slice(2));
  if (positional.length < 2 || !opts.type) {
    console.error(
      'Usage: node scripts/tally.mjs <votes.jsonl> <snapshot-weights.json> --type <Type> [--vote-start <unix>] [--vote-end <unix>] [--min-accounts 10] [--quorum-bps 1000] [--operator 0x...]',
    );
    process.exit(2);
  }
  const votes = fs
    .readFileSync(positional[0], 'utf8')
    .split(/\r?\n/)
    .filter((l) => l.trim() !== '')
    .map((l) => JSON.parse(l));
  const snap = JSON.parse(fs.readFileSync(positional[1], 'utf8'));
  const result = tallyVotes({
    votes,
    weights: snap.weights,
    circulating: snap.circulating,
    operatorAddresses: [...(snap.operatorAddresses ?? []), ...opts.operatorAddresses],
    type: opts.type,
    voteStart: opts.voteStart,
    voteEnd: opts.voteEnd,
    minAccounts: opts.minAccounts,
    quorumBps: opts.quorumBps,
  });
  console.log(JSON.stringify(result, null, 2));
}
