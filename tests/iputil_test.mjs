import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import test from "node:test";
import vm from "node:vm";

const source = await readFile(new URL("../src/iputil.js", import.meta.url), "utf8");
const context = {};
vm.createContext(context);
vm.runInContext(`${source}\nthis.iputil = { parseIP, formatIPv6, formatIPv6WithDots };`, context);
const { parseIP, formatIPv6, formatIPv6WithDots } = context.iputil;

const validCases = [
  ["::", "00000000000000000000000000000000", "::", "::0.0.0.0"],
  ["2001:db8::1", "20010db8000000000000000000000001", "2001:db8::1", "2001:db8::0.0.0.1"],
  ["2001:db8::1.2.3.255", "20010db80000000000000000010203ff", "2001:db8::102:3ff", "2001:db8::1.2.3.255"],
  ["0.0.0.0", "00000000", null, null],
  ["255.255.255.255", "ffffffff", null, null],
];

test("parses and formats valid IP addresses", () => {
  for (const [input, packed, plain, dotted] of validCases) {
    assert.equal(parseIP(input), packed);
    if (plain) {
      assert.equal(formatIPv6(packed), plain);
      assert.equal(formatIPv6WithDots(packed), dotted);
    }
  }
});

test("rejects malformed IP addresses", () => {
  for (const input of [
    "",
    "257.0.0.0",
    "3ffe::1::1",
    "1:2:3:4:5:6:7:",
    "3ffe::10000",
    "bogus.example",
  ]) {
    let rejected = false;
    try {
      parseIP(input);
    } catch {
      rejected = true;
    }
    assert.equal(rejected, true, `input ${input} should be rejected`);
  }
});
