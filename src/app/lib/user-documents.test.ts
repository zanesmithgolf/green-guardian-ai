import assert from "node:assert/strict";
import test from "node:test";
import { planDocumentSync, readStoredDocuments, type UserDocuments } from "./user-documents.ts";

test("an empty cloud account uploads the on-device documents", () => {
  const local: UserDocuments = { tasks: [{ id: "t1" }], annualBudget: 180000 };
  const plan = planDocumentSync(local, {});
  assert.deepEqual(plan.hydrate, {});
  assert.deepEqual(plan.upload, local);
});

test("cloud documents win and missing keys are still uploaded", () => {
  const plan = planDocumentSync(
    { tasks: [{ id: "local" }], notices: [{ id: "n1" }] },
    { tasks: [{ id: "cloud" }] },
  );
  assert.deepEqual(plan.hydrate, { tasks: [{ id: "cloud" }] });
  assert.deepEqual(plan.upload, { notices: [{ id: "n1" }] });
});

test("passwords and unknown storage keys are not part of the sync", () => {
  const storage = {
    getItem(key: string) {
      if (key === "gg_accounts") return JSON.stringify([{ username: "ada", password: "secret" }]);
      if (key === "gg_ada_password") return "secret";
      if (key === "gg_ada_tasks") return JSON.stringify([{ id: "t1" }]);
      if (key === "gg_ada_notes") return "not-json";
      return null;
    },
  };
  const docs = readStoredDocuments("ada", storage);
  assert.deepEqual(docs, { tasks: [{ id: "t1" }] });
  assert.equal(JSON.stringify(docs).includes("secret"), false);
});
