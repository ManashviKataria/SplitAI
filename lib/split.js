/**
 * Turns { payer, amount, participants } into a deduped list of net split
 * rows, one per person, that always sum to exactly zero.
 *
 * Example: payer="Sia", amount=1200, participants=["Mia","Ria"]
 *   -> n = 3, splitAmount = 400
 *   -> Mia: -400, Ria: -400, Sia: +800
 */
export function buildSplitRows({ payer, amount, participants }) {
  const seen = new Map(); // lowercase name -> display name
  const order = [];

  function add(rawName) {
    const name = (rawName || "").trim();
    if (!name) return;
    const key = name.toLowerCase();
    if (!seen.has(key)) {
      seen.set(key, name);
      order.push(key);
    }
  }

  add(payer); // payer first, so they're never accidentally duplicated
  participants.forEach(add);

  const names = order.map((key) => seen.get(key));
  const n = names.length;
  if (n === 0) throw new Error("No participants found in that sentence");

  const splitAmount = round2(amount / n);
  const payerKey = payer.trim().toLowerCase();

  const rows = names.map((name) => {
    const isPayer = name.toLowerCase() === payerKey;
    // Payer's net credit is defined as (n-1) * splitAmount so the rows
    // always sum to exactly zero, even after rounding.
    return {
      name,
      amount: isPayer ? round2((n - 1) * splitAmount) : -splitAmount,
    };
  });

  return { names, splitAmount, rows };
}

export function round2(n) {
  return Math.round(n * 100) / 100;
}

/**
 * Greedy debt-settlement: turns a list of net balances into the minimum
 * set of "who pays whom" transactions that settles everyone up.
 */
export function computeSettlements(balances) {
  const debtors = balances
    .filter((b) => b.balance < -0.004)
    .map((b) => ({ ...b }))
    .sort((a, b) => a.balance - b.balance);
  const creditors = balances
    .filter((b) => b.balance > 0.004)
    .map((b) => ({ ...b }))
    .sort((a, b) => b.balance - a.balance);

  const settlements = [];
  let i = 0;
  let j = 0;
  while (i < debtors.length && j < creditors.length) {
    const debtor = debtors[i];
    const creditor = creditors[j];
    const amount = round2(Math.min(-debtor.balance, creditor.balance));

    if (amount > 0.004) {
      settlements.push({ from: debtor.name, to: creditor.name, amount });
    }

    debtor.balance = round2(debtor.balance + amount);
    creditor.balance = round2(creditor.balance - amount);

    if (Math.abs(debtor.balance) < 0.005) i += 1;
    if (Math.abs(creditor.balance) < 0.005) j += 1;
  }

  return settlements;
}
