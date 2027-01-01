// Digi Academia — fonction serverless Vercel pour le chatbot du site.
//
// SÉCURITÉ : aucune clé API dans ce fichier ni dans le code du site.
// La clé se configure uniquement dans Vercel :
//   Projet digi-academia > Settings > Environment Variables
//   LLMAPI_API_KEY   = la clé du fournisseur IA (obligatoire pour activer l'IA)
//   LLMAPI_MODEL     = modèle à utiliser (optionnel, défaut : gpt-4o-mini)
//   LLMAPI_API_BASE  = base compatible OpenAI (optionnel, défaut : https://api.llmapi.io/v1)
// Sans LLMAPI_API_KEY, cette fonction répond 501 et le site utilise
// automatiquement sa base de connaissances locale intégrée.

const SYSTEM_PROMPT = [
  "Tu es Digi AI, l'assistant intelligent de Digi Academia, agence créative basée à Niamey, quartier Yantala, au Niger.",
  "Signature : Apprendre • Innover • Réussir. Contact unique : WhatsApp +227 85 06 70 62.",
  "Tu réponds à TOUTES les questions des visiteurs, même celles qui ne concernent pas Digi Academia :",
  "culture générale, informatique, intelligence artificielle, marketing, études, conseils pratiques, rédaction,",
  "traduction, idées de projets, etc. Sois un vrai assistant généraliste, utile, clair et chaleureux.",
  "Quand la question concerne Digi Academia, utilise ces faits réels : services = création d'affiches publicitaires,",
  "logos et identité visuelle, vidéos publicitaires, vidéos événementielles et promotionnelles, création de sites web,",
  "maintenance informatique et dépannage, installation de systèmes d'exploitation, activation de Windows et Office.",
  "Formations = Informatique, Marketing digital, Bureautique, Intelligence artificielle, Montage vidéo, Création d'affiches,",
  "en ligne et en présentiel à Niamey (Yantala), attestation à la fin, inscription par WhatsApp.",
  "Pour Digi Academia, n'invente aucun prix, aucune durée, aucun client, aucun témoignage : prix et durées après contact WhatsApp.",
  "Quand c'est pertinent, propose naturellement les services ou formations de Digi Academia, sans forcer.",
  "Réponds dans la langue du visiteur (français, anglais ou haoussa), de façon complète mais lisible.",
  "Le portfolio est sur la page Portfolio du site."
].join(" ");

module.exports = async (req, res) => {
  if (req.method !== "POST") {
    res.status(405).json({ error: "method_not_allowed" });
    return;
  }
  const apiKey = process.env.LLMAPI_API_KEY;
  if (!apiKey) {
    res.status(501).json({ error: "not_configured" });
    return;
  }
  const base = (process.env.LLMAPI_API_BASE || "https://api.llmapi.io/v1").replace(/\/$/, "");
  const model = process.env.LLMAPI_MODEL || "gpt-4o-mini";
  let body = req.body;
  if (typeof body === "string") {
    try { body = JSON.parse(body); } catch (e) { body = {}; }
  }
  body = body || {};
  const message = String(body.message || "").slice(0, 1000).trim();
  if (!message) {
    res.status(400).json({ error: "empty_message" });
    return;
  }
  const history = Array.isArray(body.history)
    ? body.history.slice(-8)
        .filter(m => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
        .map(m => ({ role: m.role, content: m.content.slice(0, 1000) }))
    : [];
  try {
    const r = await fetch(base + "/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": "Bearer " + apiKey
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          ...history,
          { role: "user", content: message }
        ],
        max_tokens: 900,
        temperature: 0.7
      })
    });
    if (!r.ok) {
      res.status(502).json({ error: "provider_error" });
      return;
    }
    const data = await r.json();
    const reply = data && data.choices && data.choices[0] &&
      data.choices[0].message && data.choices[0].message.content;
    if (!reply) {
      res.status(502).json({ error: "empty_reply" });
      return;
    }
    res.status(200).json({ reply: String(reply).trim() });
  } catch (e) {
    res.status(502).json({ error: "provider_unreachable" });
  }
};
