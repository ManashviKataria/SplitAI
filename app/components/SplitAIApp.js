"use client";

import { useEffect, useState, useCallback } from "react";
import styles from "./SplitAIApp.module.css";

const STORAGE_KEY = "splitai_user";
const DIGITAL_HEROES_URL = "https://digitalheroesco.com";
const DEVELOPER_NAME = "Manashvi Kataria";
const DEVELOPER_EMAIL = "manashvikataria@gmail.com";

const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
});

function formatTime(iso) {
  try {
    return new Date(iso).toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

export default function SplitAIApp() {
  const [currentUser, setCurrentUser] = useState(null);
  const [nameInput, setNameInput] = useState("");
  const [changingName, setChangingName] = useState(false);

  const [expenseText, setExpenseText] = useState("");
  const [addLoading, setAddLoading] = useState(false);
  const [addError, setAddError] = useState("");

  const [expenses, setExpenses] = useState([]);
  const [balances, setBalances] = useState([]);
  const [settlements, setSettlements] = useState([]);
  const [listLoading, setListLoading] = useState(false);
  const [listError, setListError] = useState("");

  const [editingId, setEditingId] = useState(null);
  const [editText, setEditText] = useState("");
  const [editLoading, setEditLoading] = useState(false);

  const [newestId, setNewestId] = useState(null);

  useEffect(() => {
    const saved = typeof window !== "undefined" ? window.localStorage.getItem(STORAGE_KEY) : null;
    if (saved) setCurrentUser(saved);
  }, []);

  const loadData = useCallback(async () => {
    setListLoading(true);
    setListError("");
    try {
      const [expensesRes, balancesRes] = await Promise.all([
        fetch("/api/expenses"),
        fetch("/api/balances"),
      ]);
      const expensesJson = await expensesRes.json();
      const balancesJson = await balancesRes.json();
      if (!expensesRes.ok) throw new Error(expensesJson.error || "Couldn't load expenses");
      if (!balancesRes.ok) throw new Error(balancesJson.error || "Couldn't load balances");
      setExpenses(expensesJson.expenses || []);
      setBalances(balancesJson.balances || []);
      setSettlements(balancesJson.settlements || []);
    } catch (err) {
      setListError(err.message || "Something went wrong loading the receipt.");
    } finally {
      setListLoading(false);
    }
  }, []);

  useEffect(() => {
    if (currentUser) loadData();
  }, [currentUser, loadData]);

  function handleSetName(e) {
    e.preventDefault();
    const trimmed = nameInput.trim();
    if (!trimmed) return;
    window.localStorage.setItem(STORAGE_KEY, trimmed);
    setCurrentUser(trimmed);
    setNameInput("");
    setChangingName(false);
  }

  async function handleAddExpense(e) {
    e.preventDefault();
    const text = expenseText.trim();
    if (!text) return;
    setAddLoading(true);
    setAddError("");
    try {
      const res = await fetch("/api/parse-expense", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, currentUser }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Couldn't understand that expense.");
      setExpenseText("");
      setNewestId(json.expense.id);
      await loadData();
    } catch (err) {
      setAddError(err.message || "Couldn't understand that expense.");
    } finally {
      setAddLoading(false);
    }
  }

  async function handleDelete(id) {
    try {
      await fetch(`/api/expenses/${id}`, { method: "DELETE" });
      await loadData();
    } catch {
      setListError("Couldn't delete that expense.");
    }
  }

  function startEdit(expense) {
    setEditingId(expense.id);
    setEditText(expense.rawText);
    setAddError("");
  }

  function cancelEdit() {
    setEditingId(null);
    setEditText("");
  }

  async function saveEdit(id) {
    const text = editText.trim();
    if (!text) return;
    setEditLoading(true);
    try {
      const res = await fetch(`/api/expenses/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, currentUser }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Couldn't update that expense.");
      setEditingId(null);
      setEditText("");
      await loadData();
    } catch (err) {
      setListError(err.message || "Couldn't update that expense.");
    } finally {
      setEditLoading(false);
    }
  }

  return (
    <main className={styles.page}>
      <div className={styles.receiptShadowWrap}>
        <div className={styles.receipt}>
          <p className={styles.eyebrow}>‹ EXPENSE RECEIPT ›</p>
          <h1 className={styles.logo}>SPLIT AI</h1>
          <p className={styles.tagline}>type it, don&apos;t tally it.</p>

          <div className={styles.servedBy}>
            <div>
              BUILT BY <strong>{DEVELOPER_NAME.toUpperCase()}</strong>
            </div>
            <div className={styles.servedByEmail}>{DEVELOPER_EMAIL}</div>
          </div>

          <div className={styles.stampWrap}>
            <a
              href={DIGITAL_HEROES_URL}
              target="_blank"
              rel="noopener noreferrer"
              className={styles.stampBtn}
            >
              Built for Digital Heroes
            </a>
          </div>

          <hr className={styles.rule} />

          {!currentUser || changingName ? (
            <section className={styles.section}>
              <p className={styles.sectionLabel}>WHO ARE YOU?</p>
              <form className={styles.form} onSubmit={handleSetName}>
                <div className={styles.row}>
                  <input
                    className={styles.input}
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    placeholder="Your name, e.g. Sia"
                    aria-label="Your name"
                  />
                  <button className={styles.primaryBtn} type="submit">
                    That&apos;s me
                  </button>
                </div>
                <p className={styles.hint}>
                  This is who &quot;I&quot; means when you type an expense. Anyone splitting bills
                  with you can open this same link and set their own name.
                </p>
              </form>
            </section>
          ) : (
            <section className={styles.section}>
              <div className={styles.whoRow}>
                <span>
                  Signed in as <strong>{currentUser}</strong>
                </span>
                <button className={styles.linkBtn} onClick={() => setChangingName(true)}>
                  change
                </button>
              </div>

              <form className={styles.form} onSubmit={handleAddExpense} style={{ marginTop: 10 }}>
                <p className={styles.sectionLabel}>WHAT HAPPENED?</p>
                <textarea
                  className={styles.textarea}
                  value={expenseText}
                  onChange={(e) => setExpenseText(e.target.value)}
                  placeholder="I paid 1200 for Mia and Ria"
                  aria-label="Describe the expense"
                />
                <div className={styles.row}>
                  <button className={styles.primaryBtn} type="submit" disabled={addLoading}>
                    {addLoading ? "Splitting…" : "Add to receipt"}
                  </button>
                </div>
                {addError && <p className={styles.errorText}>{addError}</p>}
              </form>
            </section>
          )}

          {currentUser && (
            <>
              <hr className={styles.rule} />

              <section className={styles.section}>
                <p className={styles.sectionLabel}>LOGGED EXPENSES</p>

                {listLoading && expenses.length === 0 && (
                  <p className={styles.emptyState}>Loading the receipt…</p>
                )}
                {listError && <p className={styles.errorText}>{listError}</p>}
                {!listLoading && expenses.length === 0 && !listError && (
                  <p className={styles.emptyState}>
                    Nothing logged yet — add your first expense above.
                  </p>
                )}

                <ul className={styles.expenseList}>
                  {expenses.map((exp) => (
                    <li
                      key={exp.id}
                      className={`${styles.expenseItem} ${
                        exp.id === newestId ? styles.expenseItemNew : ""
                      }`}
                    >
                      {editingId === exp.id ? (
                        <div className={styles.form}>
                          <textarea
                            className={styles.textarea}
                            value={editText}
                            onChange={(e) => setEditText(e.target.value)}
                          />
                          <div className={styles.row}>
                            <button
                              className={styles.primaryBtn}
                              onClick={() => saveEdit(exp.id)}
                              disabled={editLoading}
                              type="button"
                            >
                              {editLoading ? "Saving…" : "Save"}
                            </button>
                            <button className={styles.ghostBtn} onClick={cancelEdit} type="button">
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <div className={styles.expenseMeta}>
                            <span className={styles.timestamp}>{formatTime(exp.createdAt)}</span>
                            <span className={styles.expenseActions}>
                              <button className={styles.iconBtn} onClick={() => startEdit(exp)}>
                                edit
                              </button>
                              <button className={styles.iconBtn} onClick={() => handleDelete(exp.id)}>
                                delete
                              </button>
                            </span>
                          </div>
                          <p className={styles.rawText}>&ldquo;{exp.rawText}&rdquo;</p>
                          <p className={styles.breakdownLine}>
                            {inr.format(exp.amount)} paid by {exp.payer} · split {exp.splits.length}{" "}
                            ways
                          </p>
                          <div className={styles.splitRows}>
                            {exp.splits.map((s) => (
                              <div className={styles.splitRow} key={s.name}>
                                <span className={styles.splitName}>{s.name}</span>
                                <span
                                  className={
                                    s.amount >= 0 ? styles.splitAmountPos : styles.splitAmountNeg
                                  }
                                >
                                  {s.amount >= 0 ? "+" : ""}
                                  {inr.format(s.amount)}
                                </span>
                              </div>
                            ))}
                          </div>
                        </>
                      )}
                    </li>
                  ))}
                </ul>
              </section>

              <hr className={styles.ruleDouble} />

              <section className={styles.section}>
                <p className={styles.sectionLabel}>BALANCES</p>
                {balances.length === 0 ? (
                  <p className={styles.emptyState}>Everyone&apos;s settled up.</p>
                ) : (
                  <ul className={styles.balancesList}>
                    {balances.map((b) => (
                      <li className={styles.balanceRow} key={b.name}>
                        <span className={styles.balanceName}>{b.name}</span>
                        <span className={b.balance >= 0 ? styles.splitAmountPos : styles.splitAmountNeg}>
                          {b.balance >= 0 ? "+" : ""}
                          {inr.format(b.balance)}
                        </span>
                        <span className={styles.balanceTag}>
                          {b.balance >= 0 ? "gets back" : "owes"}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              {settlements.length > 0 && (
                <section className={styles.section} style={{ marginTop: 16 }}>
                  <p className={styles.sectionLabel}>SUGGESTED SETTLEMENTS</p>
                  <ul className={styles.settlementsList}>
                    {settlements.map((s, i) => (
                      <li className={styles.settlementRow} key={i}>
                        <span className={styles.balanceName}>
                          {s.from} → {s.to}
                        </span>
                        <span>{inr.format(s.amount)}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </>
          )}

          <div className={styles.footer}>
            <div className={styles.barcode} aria-hidden="true">
              {Array.from({ length: 28 }).map((_, i) => (
                <span key={i} style={{ height: (i % 3) + 4 + "px" }} />
              ))}
            </div>
            <p className={styles.footerText}>Digital Heroes developer trial · Split AI</p>
          </div>
        </div>
      </div>
    </main>
  );
}
