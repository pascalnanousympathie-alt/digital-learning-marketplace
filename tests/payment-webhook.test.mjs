import test from "node:test";
import assert from "node:assert/strict";
import { onRequestPost } from "../functions/api/webhooks/payments/[provider].js";

test("legacy mobile-money payment webhook is disabled for every provider", async () => {
  for (const provider of ["mvola", "orange_money", "airtel_money"]) {
    const response = await onRequestPost({ params:{ provider } });
    assert.equal(response.status, 404);
    assert.match((await response.json()).error, /désactivés/);
    assert.equal(response.headers.get("cache-control"), "no-store");
  }
});
