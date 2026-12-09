import { randomBytes, scryptSync } from 'node:crypto';
import fs from 'node:fs';

function readPasswordFromArgsOrStdin() {
  const args = process.argv.slice(2);
  if (args.includes('--stdin')) {
    return fs.readFileSync(0, 'utf8').replace(/\r?\n$/, '');
  }
  const arg = args.find((entry) => !entry.startsWith('--'));
  return arg ?? '';
}

const password = readPasswordFromArgsOrStdin();
if (!password) {
  console.error(
    'Usage: node scripts/hash-admin-password.mjs "<password>"\n   or: echo "<password>" | node scripts/hash-admin-password.mjs --stdin',
  );
  process.exit(1);
}

const saltHex = randomBytes(16).toString('hex');
const hashHex = scryptSync(password, Buffer.from(saltHex, 'hex'), 64).toString('hex');
console.log(`scrypt$${saltHex}$${hashHex}`);
