import assert from 'node:assert/strict';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { tallyVotes } from '../scripts/tally.mjs';
import { runValidation } from '../scripts/validate-vips.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ONE = 10n ** 18n;
const addr = (n) => `0x${n.toString(16).padStart(40, '0')}`;

test('validate-vips passes on repository VIPs', () => {
  const res = runValidation(ROOT);
  assert.ok(res.vipCount >= 1);
});

test('dedupes repeated votes by latest timestamp and ignores out-of-window votes', () => {
  const weights = {};
  const votes = [];
  for (let i = 1; i <= 10; i++) {
    weights[addr(i)] = (10000n * ONE).toString();
    votes.push({ voter: addr(i), choice: 1, timestamp: 100 + i });
  }
  // Voter 1 flips to No later inside window; voter 2 tries to flip outside window (ignored)
  votes.push({ voter: addr(1), choice: 2, timestamp: 200 });
  votes.push({ voter: addr(2), choice: 2, timestamp: 999 });

  const out = tallyVotes({
    votes,
    weights,
    circulating: (900000n * ONE).toString(),
    type: 'Contract',
    voteStart: 100,
    voteEnd: 500,
  });

  assert.equal(out.rejectedOutOfWindow, 1);
  assert.equal(out.eligibleVoters, 10);
  assert.equal(out.yes, (90000n * ONE).toString());
  assert.equal(out.no, (10000n * ONE).toString());
  assert.equal(out.passed, true);
});

test('excludes disclosed operator addresses from Yes/No and account quorum', () => {
  const op = addr(99);
  const weights = { [op]: (500000n * ONE).toString() };
  const votes = [{ voter: op, choice: 1, timestamp: 150 }];
  for (let i = 1; i <= 10; i++) {
    weights[addr(i)] = (10000n * ONE).toString();
    votes.push({ voter: addr(i), choice: 2, timestamp: 150 });
  }

  const out = tallyVotes({
    votes,
    weights,
    circulating: (900000n * ONE).toString(),
    operatorAddresses: [op.toUpperCase().replace('0X', '0x')],
    type: 'Contract',
    voteStart: 100,
    voteEnd: 500,
  });

  assert.equal(out.rejectedOperator, 1);
  assert.equal(out.yes, '0');
  assert.equal(out.no, (100000n * ONE).toString());
  assert.equal(out.quorumMet, true);
  assert.equal(out.passed, false);
});

test('fails unique-account quorum when fewer than 10 eligible voters participate', () => {
  const weights = { [addr(1)]: (200000n * ONE).toString() };
  const votes = [{ voter: addr(1), choice: 1, timestamp: 150 }];

  const out = tallyVotes({
    votes,
    weights,
    circulating: (900000n * ONE).toString(),
    type: 'Contract',
    voteStart: 100,
    voteEnd: 500,
  });

  assert.equal(out.weightQuorumMet, true);
  assert.equal(out.accountQuorumMet, false);
  assert.equal(out.quorumMet, false);
  assert.equal(out.passed, false);
});

test('enforces 2/3 supermajority for Core/Meta and simple majority for Contract', () => {
  const weights = {};
  const votes = [];
  // 6 Yes (60k), 4 No (40k) -> 60% Yes (< 2/3, > 50%)
  for (let i = 1; i <= 10; i++) {
    weights[addr(i)] = (10000n * ONE).toString();
    votes.push({ voter: addr(i), choice: i <= 6 ? 1 : 2, timestamp: 150 });
  }

  const coreOut = tallyVotes({
    votes,
    weights,
    circulating: (900000n * ONE).toString(),
    type: 'Core',
    voteStart: 100,
    voteEnd: 500,
  });
  const contractOut = tallyVotes({
    votes,
    weights,
    circulating: (900000n * ONE).toString(),
    type: 'Contract',
    voteStart: 100,
    voteEnd: 500,
  });

  assert.equal(coreOut.passed, false);
  assert.equal(contractOut.passed, true);
});
