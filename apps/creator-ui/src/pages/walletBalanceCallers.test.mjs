// Run with: node --test apps/creator-ui/src/pages/walletBalanceCallers.test.mjs
// getWalletBalance takes the bare tenant id (shared/store apiSlice: query: (tenantId) => ...). A page
// that passed { tenantId } asked for /billing/[object Object]/wallet, got a 400, read the balance as
// ₹0 and hid "Pay from wallet" and "Use my wallet balance" on the brief page.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const src = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function sources(dir) {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) return sources(full);
    return /\.(jsx?|tsx?)$/.test(name) && !/\.test\./.test(name) ? [full] : [];
  });
}

test("every page asks for the wallet with the bare tenant id", () => {
  const calls = sources(src).flatMap((file) =>
    [...readFileSync(file, "utf8").matchAll(/useGetWalletBalanceQuery\(\s*([^,)]+)/g)]
      .map((m) => ({ file: path.relative(src, file), arg: m[1].trim() })));
  assert.ok(calls.some((c) => c.file.includes("ProjectRequirementPage")), "the brief page reads the wallet");
  for (const { file, arg } of calls) assert.equal(arg, "tenantId", `${file} passes ${arg}`);
});
