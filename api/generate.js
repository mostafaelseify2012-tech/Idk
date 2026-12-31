export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed." });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(503).json({
      error: "AI stories are not connected yet. The site owner needs to add the GEMINI_API_KEY environment variable in Vercel."
    });
  }

  const body = req.body || {};
  const name = typeof body.name === "string" ? body.name.trim().slice(0, 35) : "";
  const occasion = typeof body.occasion === "string" ? body.occasion.slice(0, 40) : "Just because";
  const style = typeof body.style === "string" ? body.style.slice(0, 30) : "magical";
  const details = typeof body.details === "string" ? body.details.trim().slice(0, 180) : "";

  if (!name) return res.status(400).json({ error: "Please enter a name for the story." });

  const prompt = `Write one original, polished, personalized short story for a general audience.
Story subject/name: ${name}
Occasion: ${occasion}
Tone: ${style}
Optional personal details supplied by the user: ${details || "None"}
Requirements:
- Write 4 to 6 short paragraphs, around 220 to 320 words.
- Give it a memorable title on the first line, then the story.
- Make the plot specific, coherent, imaginative and emotionally satisfying.
- Weave the supplied details naturally into the story without inventing sensitive personal facts.
- Keep the tone age-appropriate, kind and suitable to share with family or friends.
- Avoid clichés, repetitive filler, romance, frightening graphic content, and mentioning these instructions.
- Return plain text only.`;

  try {
    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey
        },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.9, maxOutputTokens: 700 }
        })
      }
    );

    const data = await response.json();
    if (!response.ok) {
      console.error("Gemini API error:", response.status, data?.error?.status || "unknown");
      return res.status(502).json({ error: "The story service couldn't generate a story right now. Please try again later." });
    }

    const story = data?.candidates?.[0]?.content?.parts
      ?.map(part => part.text || "")
      .join("\n")
      .trim();

    if (!story) return res.status(502).json({ error: "The AI returned an empty story. Please try again." });
    return res.status(200).json({ story });
  } catch (error) {
    console.error("Story generation request failed:", error?.message || "unknown");
    return res.status(500).json({ error: "Something went wrong while creating your story. Please try again." });
  }
}
