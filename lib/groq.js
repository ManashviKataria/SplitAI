const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
const GROQ_MODEL = "llama-3.3-70b-versatile";

/**
 * Calls Groq's free LLM API to turn a sentence like
 * "I paid 1200 for Mia and Ria" into structured data:
 *   { payer: "Sia", amount: 1200, participants: ["Mia", "Ria"] }
 *
 * `participants` deliberately excludes the payer here — the payer is
 * added back in (once, deduped) by lib/split.js.
 */
export async function parseExpenseWithAI(text, currentUserName) {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    throw new Error(
      "GROQ_API_KEY is not set. Add your free Groq API key in Vercel's Environment Variables."
    );
  }

  const system = `You extract structured expense data from one sentence describing a shared expense among friends.

Rules:
- The speaker refers to themselves as "I", "me", or "my". Always replace that with the literal name "${currentUserName}".
- Respond with ONLY a JSON object, no extra words, in exactly this shape:
  {"payer": "<name who paid>", "amount": <number>, "participants": ["<name>", "<name>"]}
- "participants" is the list of OTHER people the expense was for. Do not include the payer in this list.
- "amount" must be a plain number, no currency symbols, no commas, no text.
- Keep names exactly as written in the sentence (correct casing), except for replacing "I"/"me"/"my" as instructed above.
- If you cannot confidently find a payer and an amount, respond with exactly: {"error": "could not understand that expense"}`;

  const response = await fetch(GROQ_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: GROQ_MODEL,
      temperature: 0,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: system },
        { role: "user", content: text },
      ],
    }),
  });

  if (!response.ok) {
    const errBody = await response.text().catch(() => "");
    throw new Error(`Groq API error (${response.status}): ${errBody.slice(0, 200)}`);
  }

  const data = await response.json();
  const content = data?.choices?.[0]?.message?.content;
  if (!content) throw new Error("Groq returned an empty response");

  let parsed;
  try {
    parsed = JSON.parse(content);
  } catch {
    throw new Error("Groq did not return valid JSON");
  }

  if (parsed.error) throw new Error(parsed.error);

  if (
    !parsed.payer ||
    typeof parsed.payer !== "string" ||
    typeof parsed.amount !== "number" ||
    !Number.isFinite(parsed.amount) ||
    parsed.amount <= 0 ||
    !Array.isArray(parsed.participants)
  ) {
    throw new Error("Groq's response was missing required fields");
  }

  return {
    payer: parsed.payer.trim(),
    amount: parsed.amount,
    participants: parsed.participants
      .filter((p) => typeof p === "string")
      .map((p) => p.trim())
      .filter(Boolean),
  };
}
