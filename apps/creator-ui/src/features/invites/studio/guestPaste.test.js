import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { cleanPhone, fromContacts, parseLine, parseList, roomFor } from "./guestPaste.js";

test("a line in any shape: the number wherever it sits, the rest is the name", () => {
  assert.deepEqual(parseLine("Neha 98333 33333"), { name: "Neha", phone: "9833333333" });
  assert.deepEqual(parseLine("Neha Sharma, +91 98333-33333"), { name: "Neha Sharma", phone: "+919833333333" });
  assert.deepEqual(parseLine("+91 98333 33333 Mama ji"), { name: "Mama ji", phone: "+919833333333" });
  assert.deepEqual(parseLine("3. Rohit Verma\t9876543210"), { name: "Rohit Verma", phone: "9876543210" });
  assert.deepEqual(parseLine("Dadi"), { name: "Dadi", phone: "" });
  assert.equal(parseLine("name,whatsapp"), null);
  assert.equal(parseLine("Name, WhatsApp number, group"), null);
  assert.equal(parseLine("   "), null);
  assert.equal(cleanPhone("12345"), "");
});

test("a pasted list drops repeats and guests already added", () => {
  const list = parseList("Neha 9833333333\nNeha S +91 98333 33333\nRohit 9876543210\n\nDadi\ndadi", [{ name: "Rohit", phone: "+91 98765 43210" }]);
  assert.deepEqual(list, [{ name: "Neha", phone: "9833333333" }, { name: "Dadi", phone: "" }]);
});

test("contacts from the phone's picker become guests", () => {
  assert.deepEqual(fromContacts([{ name: ["Neha"], tel: ["+91 98333 33333"] }, { name: [], tel: ["9876543210"] }, { name: ["Dadi"], tel: [] }]),
    [{ name: "Neha", phone: "+919833333333" }, { name: "Dadi", phone: "" }]);
});

test("the free card takes guests up to its limit; a guest plan any number", () => {
  assert.equal(roomFor(95, 100), 5);
  assert.equal(roomFor(120, 100), 0);
  assert.equal(roomFor(500, Infinity), Infinity);
});

test("the Guests tab: contacts, quick add that keeps going, and a pasted list, all within the plan's room", () => {
  const studio = readFileSync(new URL("./StudioApp.jsx", import.meta.url), "utf8");
  assert.match(studio, /<GuestAdder inv=\{inv\} guests=\{guests\}/);
  assert.match(studio, /navigator\.contacts\.select\(\["name", "tel"\], \{ multiple: true \}\)/);
  assert.match(studio, /nameRef\.current\?\.focus\(\)/);
  assert.match(studio, /`Add \$\{batch\.length\} \$\{batch\.length === 1 \? "guest" : "guests"\}`/);
});
