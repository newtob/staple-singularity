import { describe, expect, it } from "vitest";
import { CUSTOMER_TYPES, STRIP_BASE, STRIP_LOT } from "../../../../src/engine/constants";
import { campaignCost } from "../../../../src/engine/systems/campaigns";
import { stripLot, stripPrice } from "../../../../src/engine/systems/market";
import { effectiveWeight, orderInterval } from "../../../../src/engine/systems/orders";
import { pressCost, pressRate } from "../../../../src/engine/systems/production";
import { tick } from "../../../../src/engine/tick";
import { reasonOf, run, send, setup, snapshot } from "./helpers";

const [office, school, bindery] = CUSTOMER_TYPES;
if (office === undefined || school === undefined || bindery === undefined) throw new Error("customer table");

describe("press and production", () => {
  it("press makes manualPress staples and consumes strip", () => {
    const e = setup();
    e.state.stats.manualPress = 3;
    expect(send(e, { kind: "press" }).ok).toBe(true);
    expect(e.state.res).toMatchObject({ staples: 3, staplesTotal: 3, strip: 997 });
  });

  it("press is limited by remaining strip and fails with none", () => {
    const e = setup();
    e.state.res.strip = 1;
    e.state.stats.manualPress = 5;
    send(e, { kind: "press" });
    expect(e.state.res.staples).toBe(1);
    const before = snapshot(e.state);
    expect(reasonOf(send(e, { kind: "press" }))).toBe("unaffordable");
    expect(snapshot(e.state)).toBe(before);
  });

  it.each([
    { bench: 0, line: 0, mult: 1, rate: 0 },
    { bench: 3, line: 0, mult: 1, rate: 3 },
    { bench: 3, line: 2, mult: 1, rate: 83 },
    { bench: 2, line: 1, mult: 2, rate: 84 },
  ])("rate with $bench bench, $line line, x$mult", ({ bench, line, mult, rate }) => {
    const e = setup();
    e.state.desk.bench = bench;
    e.state.desk.line = line;
    e.state.stats.benchRateMult = mult;
    e.state.stats.lineRateMult = mult;
    expect(pressRate(e.state)).toBe(rate);
  });

  it("automation is limited by strip", () => {
    const e = setup();
    e.state.phase = "station"; // the desk-only rescue would top strip up
    e.state.desk.bench = 10;
    e.state.res.strip = 0.5;
    tick(e.state, 0.1, e.ctx);
    expect(e.state.res.staples).toBeCloseTo(0.5);
    expect(e.state.res.strip).toBeCloseTo(0);
    const staples = e.state.res.staples;
    tick(e.state, 0.1, e.ctx);
    expect(e.state.res.staples).toBe(staples);
  });

  it.each([
    { press: "bench" as const, n: 0, cost: 6 },
    { press: "bench" as const, n: 2, cost: 6 * 1.1 ** 2 },
    { press: "line" as const, n: 1, cost: 600 * 1.07 },
  ])("$press press n=$n costs $cost", ({ press, n, cost }) => {
    const e = setup();
    e.state.desk[press] = n;
    expect(pressCost(e.state, press)).toBeCloseTo(cost);
  });

  it("buyPress error paths and success", () => {
    const e = setup();
    expect(reasonOf(send(e, { kind: "buyPress", press: "bench" }))).toBe("locked");
    expect(reasonOf(send(e, { kind: "buyPress", press: "line" }))).toBe("locked");
    e.state.res.credits = 5;
    expect(reasonOf(send(e, { kind: "buyPress", press: "bench" }))).toBe("unaffordable");
    e.state.res.credits = 6;
    expect(send(e, { kind: "buyPress", press: "bench" }).ok).toBe(true);
    expect(e.state.desk.bench).toBe(1);
    expect(e.state.res.credits).toBe(0);
    e.state.features["line-press"] = true;
    expect(reasonOf(send(e, { kind: "buyPress", press: "line" }))).toBe("unaffordable");
    e.state.res.credits = 600;
    expect(send(e, { kind: "buyPress", press: "line" }).ok).toBe(true);
  });

  it("bench is unlocked by the first-credit milestone even with credits spent", () => {
    const e = setup();
    e.state.milestones["ms-first-credit"] = 0;
    e.state.res.credits = 0;
    expect(reasonOf(send(e, { kind: "buyPress", press: "bench" }))).toBe("unaffordable");
  });
});

describe("strip market", () => {
  it.each([
    { t: 0, noise: 0, supply: 1, price: STRIP_BASE },
    { t: 75, noise: 0, supply: 1, price: STRIP_BASE * 1.25 },
    { t: 225, noise: 0, supply: 1, price: STRIP_BASE * 0.75 },
    { t: 75, noise: 0.08, supply: 0.92, price: STRIP_BASE * 0.92 * 1.25 * 1.08 },
  ])("price at t=$t noise=$noise", ({ t, noise, supply, price }) => {
    const e = setup();
    e.state.t = t;
    e.state.desk.stripPriceNoise = noise;
    e.state.stats.supplyMult = supply;
    expect(stripPrice(e.state)).toBeCloseTo(price);
  });

  it("noise walks by 0.01 per second and stays within +-0.08", () => {
    const e = setup();
    let prev = 0;
    for (let s = 0; s < 300; s++) {
      run(e, 1);
      const n = e.state.desk.stripPriceNoise;
      expect(Math.abs(n - prev)).toBeLessThanOrEqual(0.0100001);
      expect(Math.abs(n)).toBeLessThanOrEqual(0.08 + 1e-9);
      prev = n;
    }
    expect(prev).not.toBe(0);
  });

  it("buyStrip pays lots at the current price", () => {
    const e = setup();
    e.state.res.credits = 100;
    expect(send(e, { kind: "buyStrip", lots: 2 }).ok).toBe(true);
    expect(e.state.res.strip).toBe(1000 + 2 * STRIP_LOT);
    expect(e.state.res.credits).toBeCloseTo(100 - 2 * STRIP_BASE);
    e.state.stats.stripLotMult = 1.5;
    expect(stripLot(e.state)).toBe(1500);
  });

  it("buyStrip error paths", () => {
    const e = setup();
    expect(reasonOf(send(e, { kind: "buyStrip", lots: 1 }))).toBe("unaffordable");
    expect(reasonOf(send(e, { kind: "buyStrip", lots: 0 }))).toBe("invalid");
    expect(reasonOf(send(e, { kind: "buyStrip", lots: 1.5 }))).toBe("invalid");
    e.state.phase = "belt";
    expect(reasonOf(send(e, { kind: "buyStrip", lots: 1 }))).toBe("locked");
  });

  it("auto-buy buys a lot only below threshold and at or under max price", () => {
    const e = setup();
    e.state.features["strip-autobuy"] = true;
    e.state.res.credits = 1000;
    e.state.res.strip = 100;
    e.state.desk.autoBuy = { threshold: 200, maxPrice: 10 };
    tick(e.state, 0.1, e.ctx);
    expect(e.state.res.strip).toBe(100);
    e.state.desk.autoBuy = { threshold: 200, maxPrice: 20 };
    tick(e.state, 0.1, e.ctx);
    expect(e.state.res.strip).toBe(1100);
    tick(e.state, 0.1, e.ctx);
    expect(e.state.res.strip).toBe(1100);
  });

  it("setAutoBuy validates and stores", () => {
    const e = setup();
    expect(reasonOf(send(e, { kind: "setAutoBuy", threshold: 10, maxPrice: 10 }))).toBe("locked");
    e.state.features["strip-autobuy"] = true;
    expect(reasonOf(send(e, { kind: "setAutoBuy", threshold: -1, maxPrice: 10 }))).toBe("invalid");
    expect(reasonOf(send(e, { kind: "setAutoBuy", threshold: 1, maxPrice: 0 }))).toBe("invalid");
    expect(reasonOf(send(e, { kind: "setAutoBuy", threshold: Number.NaN, maxPrice: 1 }))).toBe("invalid");
    expect(send(e, { kind: "setAutoBuy", threshold: 50, maxPrice: 12 }).ok).toBe(true);
    expect(e.state.desk.autoBuy).toEqual({ threshold: 50, maxPrice: 12 });
  });
});

describe("order spawning", () => {
  it.each([
    { type: office, price: 0.08, rep: 0, w: 6 },
    { type: office, price: 0.1, rep: 0, w: 3 },
    { type: office, price: 0.12, rep: 0, w: 0 },
    { type: office, price: 0.5, rep: 0, w: 0 },
    { type: school, price: 0.04, rep: 0, w: 3 },
    { type: school, price: 0.05, rep: 0, w: 2 },
    { type: school, price: 0.07, rep: 0, w: 0 },
    { type: bindery, price: 0.05, rep: bindery.unlockReputation - 1, w: 0 },
    { type: bindery, price: 0.05, rep: bindery.unlockReputation, w: 1 },
    { type: bindery, price: 0.13, rep: bindery.unlockReputation, w: 0.5 },
  ])("weight of $type.id at $price rep $rep is $w", ({ type, price, rep, w }) => {
    expect(effectiveWeight(type, price, rep)).toBeCloseTo(w);
  });

  it.each([
    { level: 1, mult: 1, interval: 8 },
    { level: 2, mult: 1, interval: 8 / 1.15 },
    { level: 4, mult: 0.5, interval: (8 / 1.15 ** 3) * 0.5 },
  ])("interval at level $level x$mult is $interval", ({ level, mult, interval }) => {
    const e = setup();
    e.state.desk.campaignLevel = level;
    e.state.stats.orderIntervalMult = mult;
    expect(orderInterval(e.state)).toBeCloseTo(interval);
  });

  it("spawns orders within the type ranges, up to the slot count", () => {
    const e = setup(7);
    e.state.desk.price = 0.04;
    run(e, 200);
    const { orders } = e.state.desk;
    expect(orders.length).toBeGreaterThan(0);
    expect(orders.length).toBeLessThanOrEqual(3);
    for (const o of orders) {
      const type = CUSTOMER_TYPES.find((c) => c.id === o.customer);
      expect(type).toBeDefined();
      if (type === undefined) continue;
      expect(o.qty).toBeGreaterThanOrEqual(type.qtyMin);
      expect(o.qty).toBeLessThanOrEqual(type.qtyMax);
      expect(o.ceiling).toBeGreaterThanOrEqual(type.ceilMin);
      expect(o.ceiling).toBeLessThanOrEqual(type.ceilMax);
      expect(o.deadlineAt - o.placedAt).toBeCloseTo(type.deadline);
      expect(o.customer).not.toBe("bindery");
    }
  });

  it("an order spawns only if price <= its rolled ceiling", () => {
    const e = setup(3);
    e.state.desk.price = 0.119;
    run(e, 4000);
    for (const o of e.state.desk.orders) expect(o.ceiling).toBeGreaterThanOrEqual(0.119);
  });

  it("nothing spawns above market tolerance and the warning logs at most once a minute", () => {
    const e = setup();
    e.state.desk.price = 1;
    run(e, 130);
    expect(e.state.desk.orders).toHaveLength(0);
    const warnings = e.state.log.filter((l) => l.message === "msg-pricing-tolerance");
    expect(warnings.length).toBe(2);
  });

  it("is deterministic for a seed", () => {
    const a = setup(11);
    const b = setup(11);
    run(a, 120);
    run(b, 120);
    expect(snapshot(a.state)).toBe(snapshot(b.state));
  });

  it("deadline scales with orderDeadlineMult", () => {
    const e = setup(5);
    e.state.stats.orderDeadlineMult = 2;
    e.state.desk.price = 0.04;
    run(e, 60);
    const first = e.state.desk.orders[0];
    expect(first).toBeDefined();
    if (first !== undefined) expect(first.deadlineAt - first.placedAt).toBeGreaterThanOrEqual(120);
  });
});

describe("filling and expiry", () => {
  const withOrder = () => {
    const e = setup();
    e.state.desk.price = 0.1;
    e.state.desk.orders.push({
      id: 9,
      customer: "office",
      qty: 50,
      ceiling: 0.12,
      deadlineAt: 60,
      placedAt: 0,
      repValue: 1,
    });
    return e;
  };

  it("fill removes staples, pays qty x price, adds rep x repGainMult", () => {
    const e = withOrder();
    e.state.res.staples = 60;
    e.state.stats.repGainMult = 2;
    expect(send(e, { kind: "fillOrder", orderId: 9 }).ok).toBe(true);
    expect(e.state.res.staples).toBe(10);
    expect(e.state.res.credits).toBeCloseTo(5);
    expect(e.state.res.reputation).toBe(2);
    expect(e.state.desk.orders).toHaveLength(0);
  });

  it("fill counts toward quarter revenue in the station phase only", () => {
    const e = withOrder();
    e.state.res.staples = 50;
    send(e, { kind: "fillOrder", orderId: 9 });
    expect(e.state.station.quarter.revenue).toBe(0);
    const s = withOrder();
    s.state.phase = "station";
    s.state.res.staples = 50;
    send(s, { kind: "fillOrder", orderId: 9 });
    expect(s.state.station.quarter.revenue).toBeCloseTo(5);
  });

  it("fill error paths", () => {
    const e = withOrder();
    expect(reasonOf(send(e, { kind: "fillOrder", orderId: 9 }))).toBe("unaffordable");
    expect(reasonOf(send(e, { kind: "fillOrder", orderId: 1 }))).toBe("invalid");
    e.state.phase = "belt";
    expect(reasonOf(send(e, { kind: "fillOrder", orderId: 9 }))).toBe("locked");
  });

  it("expiry removes 0.5 x repValue reputation and floors at 0", () => {
    const e = withOrder();
    e.state.desk.nextOrderIn = 1e9;
    e.state.res.reputation = 10;
    e.state.t = 60;
    tick(e.state, 0.1, e.ctx);
    expect(e.state.desk.orders).toHaveLength(0);
    expect(e.state.res.reputation).toBe(9.5);

    const z = withOrder();
    z.state.desk.nextOrderIn = 1e9;
    z.state.t = 60;
    tick(z.state, 0.1, z.ctx);
    expect(z.state.res.reputation).toBe(0);
  });

  it("dispatch clerk fills oldest deadline first while staples last", () => {
    const e = withOrder();
    e.state.phase = "station"; // the desk-only rescue would top staples up
    e.state.desk.nextOrderIn = 1e9;
    e.state.features["dispatch-clerk"] = true;
    e.state.desk.orders.push({
      id: 10,
      customer: "office",
      qty: 50,
      ceiling: 0.12,
      deadlineAt: 30,
      placedAt: 0,
      repValue: 1,
    });
    e.state.res.staples = 70;
    tick(e.state, 0.1, e.ctx);
    expect(e.state.desk.orders.map((o) => o.id)).toEqual([9]);
    expect(e.state.res.staples).toBe(20);
  });
});

describe("setPrice and campaigns", () => {
  it("setPrice validates", () => {
    const e = setup();
    expect(send(e, { kind: "setPrice", price: 0.07 }).ok).toBe(true);
    expect(e.state.desk.price).toBe(0.07);
    expect(reasonOf(send(e, { kind: "setPrice", price: 0 }))).toBe("invalid");
    expect(reasonOf(send(e, { kind: "setPrice", price: Number.POSITIVE_INFINITY }))).toBe("invalid");
    e.state.phase = "belt";
    expect(reasonOf(send(e, { kind: "setPrice", price: 0.07 }))).toBe("locked");
  });

  it.each([
    { level: 1, cost: 100 },
    { level: 2, cost: 200 },
    { level: 5, cost: 1600 },
  ])("campaign level $level costs $cost", ({ level, cost }) => {
    const e = setup();
    e.state.desk.campaignLevel = level;
    expect(campaignCost(e.state)).toBe(cost);
  });

  it("buyCampaign error paths and success", () => {
    const e = setup();
    expect(reasonOf(send(e, { kind: "buyCampaign" }))).toBe("unaffordable");
    e.state.res.credits = 150;
    expect(send(e, { kind: "buyCampaign" }).ok).toBe(true);
    expect(e.state.desk.campaignLevel).toBe(2);
    expect(e.state.res.credits).toBe(50);
    e.state.phase = "belt";
    expect(reasonOf(send(e, { kind: "buyCampaign" }))).toBe("locked");
  });
});
