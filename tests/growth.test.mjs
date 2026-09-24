import assert from "node:assert/strict";
import { test } from "node:test";
import {
  averageWeeklyGrowth,
  defaultAlive,
  gradeGrowth,
  investorUpdate,
  monthlyFromWeekly,
  project,
  weeklyRates,
} from "../docs/js/growth.js";

const weeks = [
  { week: "2026-01-05", value: 100 },
  { week: "2026-01-12", value: 110 },
  { week: "2026-01-19", value: 121 },
  { week: "2026-02-02", value: 146.41 },
];

test("weeklyRates computes week-over-week growth and normalises gaps", () => {
  const rates = weeklyRates(weeks);
  assert.equal(rates[0].rate, null);
  assert.ok(Math.abs((rates[1].rate ?? 0) - 0.1) < 1e-9);
  assert.ok(Math.abs((rates[3].rate ?? 0) - 0.1) < 1e-9, "a two-week gap becomes a per-week rate");
});

test("weeklyRates returns null after a zero week", () => {
  const rates = weeklyRates([
    { week: "2026-01-05", value: 0 },
    { week: "2026-01-12", value: 5 },
  ]);
  assert.equal(rates[1].rate, null);
});

test("averageWeeklyGrowth compounds over the window", () => {
  assert.ok(Math.abs((averageWeeklyGrowth(weeks, 3) ?? 0) - 0.1) < 1e-9);
  assert.equal(averageWeeklyGrowth(weeks.slice(0, 1), 4), null);
  assert.equal(
    averageWeeklyGrowth(
      [
        { week: "2026-01-05", value: 0 },
        { week: "2026-01-12", value: 9 },
      ],
      1,
    ),
    null,
  );
});

test("gradeGrowth follows the YC bar", () => {
  assert.equal(gradeGrowth(null).grade, "none");
  assert.equal(gradeGrowth(0.12).grade, "exceptional");
  assert.equal(gradeGrowth(0.06).grade, "good");
  assert.equal(gradeGrowth(0.02).grade, "slow");
  assert.equal(gradeGrowth(-0.1).grade, "flat");
});

test("project and monthlyFromWeekly compound", () => {
  assert.ok(Math.abs(project(100, 0.07, 52) - 100 * Math.pow(1.07, 52)) < 1e-6);
  assert.ok(Math.abs(monthlyFromWeekly(0.05) - (Math.pow(1.05, 52 / 12) - 1)) < 1e-12);
});

test("defaultAlive is unknown with no data", () => {
  assert.equal(defaultAlive({ cash: 0, monthlyExpenses: 0, monthlyRevenue: 0, monthlyRevenueGrowth: 0 }).status, "unknown");
});

test("defaultAlive: already profitable is alive", () => {
  const result = defaultAlive({ cash: 1000, monthlyExpenses: 500, monthlyRevenue: 600, monthlyRevenueGrowth: 0 });
  assert.equal(result.status, "alive");
  assert.equal(result.monthsToProfitable, 0);
  assert.equal(result.runwayMonths, null);
});

test("defaultAlive: growth reaches profit before the cash runs out", () => {
  const result = defaultAlive({ cash: 100000, monthlyExpenses: 20000, monthlyRevenue: 5000, monthlyRevenueGrowth: 20 });
  assert.equal(result.status, "alive");
  assert.ok((result.monthsToProfitable ?? 0) > 0);
  assert.ok(result.lowestCash >= 0);
});

test("defaultAlive: burning with no growth is dead", () => {
  const result = defaultAlive({ cash: 10000, monthlyExpenses: 5000, monthlyRevenue: 1000, monthlyRevenueGrowth: 0 });
  assert.equal(result.status, "dead");
  assert.equal(result.runwayMonths, 2.5);
});

test("investorUpdate includes numbers and bullets", () => {
  const text = investorUpdate({
    company: "Acme",
    month: "September 2026",
    metricName: "Weekly active users",
    entries: weeks,
    finance: { cash: 5000, monthlyExpenses: 100, monthlyRevenue: 0, monthlyRevenueGrowth: 0 },
    highlights: "- Shipped v1\nFirst paying customer",
    lowlights: "",
    asks: "Intros to dentists",
  });
  assert.match(text, /# Acme update: September 2026/);
  assert.match(text, /Weekly active users: 146\.41/);
  assert.match(text, /- Shipped v1\n- First paying customer/);
  assert.match(text, /## Lowlights\n- \(none\)/);
  assert.match(text, /Runway: 50\.0 months/);
});
