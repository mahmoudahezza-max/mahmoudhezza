// Mahmoud Hezza AI chatbot — Cloudflare Worker (free tier)
// Required bindings (set in wrangler.toml):
//   - AI binding: Workers AI (free tier, no API key needed)
//   - KV namespace binding: CHAT_LIMITS (daily limits, user profiles, question logs)
// Auth: visitors sign in with Google (Google Identity Services) before chatting.
// The page sends the Google ID token as a Bearer token; this Worker verifies
// it against Google's public keys, then uses the Google account id (sub) as the
// visitor id. Daily limit is 20 questions per signed-in visitor.
// Knowledge: the owner's total_info.md (consolidated profile), embedded below.
// The bot answers ONLY from that knowledge.
// Public endpoints (all require a valid Google ID token):
//   - GET  /limit                              -> { remaining, limit }
//   - POST /chat { message }                    -> { reply, remaining }
//     or { error: "limit", remaining: 0 } when the daily limit is reached.
// Admin endpoints (only the owner's Google account, ADMIN_EMAIL):
//   - GET  /admin/users                         -> list of signed-in visitors
//   - GET  /admin/user?sub=<google-sub>         -> that visitor's questions
//   - DELETE /admin/log?sub=<google-sub>&ts=<iso-ts> -> delete one logged question (admin only)

const DAILY_LIMIT = 20;
const AI_MODEL = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";
const ALLOWED_ORIGIN = "https://mahmoudahezza-max.github.io";
const GOOGLE_CLIENT_ID = "479303717530-jsmngnpu2hd7jhsc8rbnarpugtnm1agr.apps.googleusercontent.com";
const ADMIN_EMAIL = "mahmoudahezza@gmail.com";

const KNOWLEDGE = `# Mahmoud Hezza AI — Knowledge Base

Source of truth: the owner's total_info.md (consolidated profile of Eng. Mahmoud Hezza).
The bot answers ONLY from this file. If the answer is not here, say you do not know.
Never invent anything that is not in this file.

# Mahmoud Hezza: Total Info

> Consolidated from v1, v2, v3 and v4. Each shared fact appears once. Where sources disagree, the item is listed in Section 15 (Conflicts and items to verify) instead of being picked silently. Personal, emotional and health details from the sources are excluded.

---

## 1. Identity and basics

- **Name:** Mahmoud Hezza (also written حزة / Hazza). Confirm the English spelling before public use.
- **Location:** Port Said / Port Fouad, Egypt.
- **Languages:** Egyptian Arabic for everyday explanations. English for technical terms, professional writing and LinkedIn. Gulf Arabic for Football Archive scripts.
- **Professional positioning:** Marine engineer and naval architect focused on AI + naval architecture. Working lines used across drafts: "Connecting Engineering with AI & Technology" and "Helping engineering teams save time, increase productivity and create more value."
- **LinkedIn identity (latest):** Naval Architect and Marine Engineer.
- **Target audience:** Engineering companies, hiring managers, technical professionals, engineering students and potential collaborators.

## 2. Education

- **University:** Port Said University, Faculty of Engineering, Department of Naval Architecture and Marine Engineering.
- **Expected graduation:** 2027.
- **Academic supervisor:** Dr. Hussein El-Masry, associated with the Ship Performance context.
- **Current course (4th year):** Ship Auxiliary Machinery (NME 432) with Dr. Amin Bassam, reviewed from five lecture files (Auxiliary 1–3, Boilers 1–2) plus a compiled past-exam file (2020–2025).
- **Other subjects in his study planning:**
  - Ship Performance / Ship Resistance (Dr. Laila El-Kamar also appears in the resistance context).
  - Ship Economy.
  - Offshore Engineering, including Tension Leg Platforms (TLPs).
  - Maritime Law.
  - Ship Hydrodynamics, marine propulsion and stability.
  - Fore Construction, General Arrangement (GA), Diesel Engines, Marine Measurements, Reynolds-related experimental work.
  - Heat Transfer lab report.
  - Powering & Propulsion. A bilingual revision guide covers propeller theory, cavitation and B-Series design.
  - Seminar (academic presentation activity).
- **Faculty name in his files:** Dr. Galal Younis (lecturer behind the OverLapping material).

### Study workflow and preferences

- Explain English technical text in Egyptian Arabic. Keep key terms in English with an Arabic explanation beside them.
- For slide-by-slide explanations: show the original English line first, then the Egyptian Arabic explanation.
- Explain the physical meaning and sequence of a process, not only the translation.
- For equations: define every symbol, state units, and explain when and why the equation is used.
- For numerical problems: show steps in logical order and keep the source's assumptions.
- Summaries should be chapter-organized, complete, copy-ready for Notion, and keep definitions, equations, units and results exactly as in the source.
- Mind maps: cover the source comprehensively, keep its hierarchy, and match a supplied reference style closely when one is given.
- Exam work: group repeated questions by frequency (4, 3, 2 or 1 times) with years, and separate theory from numerical problems.
- Do not add facts not in the supplied files. Label anything extra as additional explanation.
- Do not assume every course is at the same progress. Ask for the relevant file if it is missing.

## 3. Practical training

- **Summer shipyard training:** Excellent grade, 96/100. Dates recorded as July 1 to August 1, 2025, and also June 29 to July 31, 2025. Use the dates printed on the official certificate.
- **Organization:** Recorded as Suez Canal Authority (shipyards training in Port Said) in v1, and as Port Said Shipyard in v2. See Section 15.
- **Departments covered:**
  - **Outfitting:** ferry gates, ventilation, ladders and bulwarks, accommodation fittings, wheelhouse windows, mooring bitts, escape hatches, propeller guards.
  - **New Building:** block-building methods, shipyard cranes and block handling, pre-launch preparation.
  - **Technical Affairs:** technical documentation, engineering coordination, CNC machinery, steel plates and stiffeners.
  - **Repair:** floating docks and docking plans, hopper and cutter-suction dredgers, plate thickness reduction and inspection, insert-plate repair concepts (30 × 30 reference), dent assessment, Non-Destructive Testing (NDT).

## 4. Engineering and research projects

### 4.1 Corrosion management seminar
- **Title:** Innovative Predictive and Self-Healing Corrosion Management System. The earlier phrase "with Next-Generation Inspection Techniques" was dropped.
- **Team:** Mahmoud Hezza and Ahmed El-Shenawy (spelling varies). Seminar number 45 in related preparation.
- **Supervisors:** Dr. Heba El-Kilani (spelling varies) and Dr. Mohamed Mansour.
- **Core system:**
  1. Self-healing polymer protective coating with microcapsules (not nanocapsules) under the paint layer. Capsules rupture at damage or pitting and release healing material suited to seawater.
  2. Sensors and data acquisition.
  3. Remote inspection drones.
  4. Monitoring dashboard with AI-supported analysis and prediction.
  5. Sandwich plating as a structural element.
  6. Post-response verification.
- **Earlier concepts (not validated):** localized treatment, temporary protective coatings, robotic inspection assistance, electrochemical sensors for ballast-tank corrosion, detecting chemical indicators of early corrosion, prioritizing inspections by condition data.
- **Storytelling:** Open with a question such as "Can a tiny corrosion spot become a major structural problem?" Explain why reactive maintenance is not enough, then move from detection to prediction to self-healing. Problem/solution framing, but keep academic tone.
- **Slide preferences:**
  - About 30–35 slides, with a later option for a more compact structure.
  - Bright white background with restrained blue accents. Avoid a dark deck.
  - Modern, readable typography. Diagrams must explain a real mechanism.
  - Title slide with topic, presenters and a marine visual.
  - Final references slide is required.
  - Prezi-style zooming was explored. The seminar stays academic, not an advertisement.
- **Survey:** A questionnaire to shipyard and industry engineers, plus short Arabic and English invitation messages.

### 4.2 Ship Resistance Calculator
- Experimental tool that performs ship-resistance calculations from textbook equations.
- Principles: traceable equations, explicit inputs, units and outputs. It supports understanding and verification and is not a black box. Accuracy matters more than interface polish.
- Possible extensions: stability, hydrodynamics and propulsion calculators.
- Status: experimental. Not confirmed as validated.

### 4.3 Catamaran demi-hull spacing with machine learning
- **Working title:** Determining the Ideal Distance Between Catamaran Demi-Hulls Using Machine Learning.
- **Data:** NPL catamaran series, 10 models (A–J), associated with Insel & Molland (1991).
- **Variables:** spacing S, ratio S/L, residuary resistance C_R. Wave interference between the hulls is central.
- **Method:** Multiple Linear Regression (MLR) as a transparent baseline, then possible ML extension.
- **Objective (multi-objective):** Not only minimum resistance. Also construction and operating cost indicators, investment, freight economics where suitable, and profit scenarios only when credible inputs exist. Safety is a constraint, not a tradeable score.
- **Deliverable:** A runnable HTML prototype that explains parameters, shows sample data and calculations, shows how spacing changes predicted performance, recommends a design, and visualizes the hull configuration.
- **Academic link:** Should add clear value beyond Dr. Hussein's existing work.
- **Rules:** Separate source data from assumed or illustrative data. Do not fabricate measurements or claim validation.

### 4.4 ShipOpt (also called ShipOpt Calc in earlier drafts)
- **Concept:** Ship-design optimization using Operational Research, aiming for the optimal design for a specific owner's requirements, not a generic optimum.
- **Balance:** Safety versus economy. The safety factor is agreed with the owner under classification-society rules.
- **Two stages:**
  1. Preliminary optimal design: Zoom meeting, historical data and sister ships, brute-force analysis.
  2. Approval: full economic calculations, Maxsurf-style simulation, revisions, owner approval.
- **Search logic:** At least 7 variables per case. 2^7 − 1 = 127 combinations × 2,000 design cases = 254,000 analysis cases.
- **Data:** Earlier drafts reference a database of about 2,000 previous ship designs.
- **Planned outputs:** Introductory website, Saudi-dialect animated Arabic explainer video in the drone-video style, and a short Markdown file for passing to other AI tools.
- **Status:** Confirm implemented features before describing them as completed software.

### 4.5 Flat-plate drag reduction research (ITTC-57)
- Experimental flat-plate drag study using the ITTC-57 friction line as reference, comparing normal sound and ultrasound.
- Reported results: ultrasound about 15.1% drag reduction; normal sound below 20 kHz about 1.3% drag increase.
- Requested by Dr. Hussein as a preliminary theoretical step.
- Cite the original research if these figures are reused publicly.

### 4.6 AI ship stability and roll simulation
- Built with AI-assisted development (vibe coding), using Maxsurf exports, recognized references and classification-society rules as inputs.
- Principle: AI must not invent engineering assumptions. Inputs must be authoritative, and the AI calculates from them.

### 4.7 Other ideas
- AI-supported training simulators for alternative marine fuels (ammonia, methanol, hydrogen, LNG).

### 4.8 OverLapping Propellers presentation
- PowerPoint on Overlapping Propellers, based on Dr. Galal Younis's lectures.
- Constraints: keep the original design (colors, fonts, layout, slide order). Text only as bullets. Science content from the lecture only.
- Status: working on slide 15 (Applications). Remaining: Key Concepts and References.
- Co-worker on the task: Bilal Mostafa.

## 5. MBM: Engineer Helping Engineer (مهندس بيساعد مهندس)

- **Founder:** Mahmoud. **Partner:** Islam Ashraf (marketing, operations, website).
- **Meaning:** Engineer Helping Engineer. Peer-to-peer engineering education.
- **Slogans:** "AutoCAD the way companies actually work." "I don't teach command memorization. I teach engineering workflow." "نتعلم معًا... نبتكر معًا... ننجح معًا..."
- **Brand core:** People do not pay for information, which is free. They pay for structure, clarity, confidence, direction, experience and engineering thinking. "مش بنبيع فيديوهات... إحنا بنساعد المهندس يشتغل، يتقبل في شغل، ويكبر دخله."
- **AI stance:** AI is an accelerator, not the product or USP. "الذكاء الاصطناعي يضخّم الخبرة ولا يستبدلها."
- **Teaching approach (6 steps):**
  1. Build a clear foundation.
  2. Learn commands through real engineering tasks.
  3. Produce practical drawings and sheets.
  4. Learn professional workflow, not isolated commands.
  5. Use AI to find information efficiently.
  6. Connect outcomes to company expectations.
- **Product ladder:**
  1. Free live sessions.
  2. Community building.
  3. Student certificates and testimonials.
  4. Website as brand home.
  5. Intro AutoCAD course.
  6. Premium "AutoCAD in the AI Era" course.
  7. Additional courses: PLC for electrical power engineers, more software tracks over time.
- **Student journey:** Live session → test → evaluation → certificate → testimonial → content → new students.
- **Reach:** Free and paid sessions. Invited by student groups at Cairo University and Fayoum University. Instructor opportunity discussed with the Engineers Syndicate.
- **Current work:**
  - 20-post Notion content plan for the "Introduction to AutoCAD" launch, in 4 weeks: Awareness → Educational → Conversion → Community.
  - Bilingual presentation for the Engineers Syndicate (English first with Arabic translation), navy and orange identity from the logo.
  - Website and Discord community in development.
  - Partnership contact: Eng. Abdelrahman, training officer at the Engineers Syndicate.
- **Channels:** Instagram, TikTok, Facebook, LinkedIn, Discord (planned).
- **Palette:** Navy, orange, cream (the palette in v2 also lists white).
- **Offer history (all historical, reconfirm before selling):**
  - 3-session intro at EGP 297.
  - Intro AutoCAD around EGP 300.
  - Six sessions for EGP 600.
  - "AutoCAD in AI Era" one-time offer around EGP 1,000–1,500.
  - Renewal or support model around EGP 200–300 per month.
  - AI session around EGP 70.
  - "20-EGP session" low-cost initiative (from v2).

## 6. SOLMARA (سولمارا)

- General educational-course brand, planned to start with AutoCAD and AI and expand to other instructors and subjects.
- Channels considered: Facebook, Instagram and others.
- Visual direction: modern, flat, professional. Navy and gold. Preserve the older "S" concept, rounded-square structure and wave form.
- Status: not confirmed as active. Username and final identity not finalized.

## 7. Nova Grow Agency

- **Role:** Founder.
- **Tagline:** "Agency - Built to Grow."
- **Focus:** Marketing and growth for businesses in finishing, decor, construction and technical services, mainly in Cairo, Port Said and Egypt.
- **Brand personality:** youthful, bold, smart, energetic, confident, slightly playful.
- **Visual direction:** blue and green gradients, modern digital-agency look.
- **Package discussed:** 12 reels, 10 posts, captions, 18 stories.
- **Pricing (historical):** about EGP 14,000–25,000 per month depending on scope.
- **Experience described:** 20+ advertising campaigns. Previous experience with MYKO.
- **Claimed result:** average client sales increase of 65%+. Verify the baseline, period and attribution before any public use.
- **Start date:** around 2023 or 2024. Confirm before publishing.
- **Content:** Nova Grow content brand for Egyptian business owners. Internal bilingual script document (Egyptian Arabic and English) combined with the Humanizer skill.

## 8. Creative, media and design

- **Video:** Editing experience associated with Placeify. Tools: DaVinci Resolve, CapCut.
- **Design tools:** Photoshop, Illustrator, Canva, Nano Banana and other image tools.
- **Freelance identity:** Instagram design account mhgraphics.design. Facebook reference mahmoud.hezza.2025.
- **Design services:** logo and identity, Arabic and English typography, social graphics, thumbnails, presentations, reels, short-form video.
- **هندسها brand:** Blue gradient #0B4F8A to #1E90C8, orange accent #F28C28, light background #F2F6FA.
- **Personal engineering identity:** "Mahmoud Hezza" with "MARINE ENGINEER", marine and shipyard imagery, navy and blue styling, realistic rather than AI-looking.
- **YouTube: أرشيف الكورة (Football Archive):**
  - Short historical football stories, YouTube Shorts format.
  - Gulf Arabic narration, energetic and story-driven. Example topic: origin of the Panenka penalty.
  - Visual direction: modern Arabic typography on a vintage, slightly yellowed textured background.
- **Anime content project (developing):** anime moments and explanations. Proposed first topic: how Sukuna beat Gojo despite Gojo's Infinity technique. Use the spelling "Gojo."

## 9. Software and technical tools

- **Engineering:** AutoCAD (2D/3D drafting and teaching), Maxsurf, ANSYS (FEA), SolidWorks, AutoShip. Interest in Rhino, Revit and 3ds Max. Note: depth of experience differs per tool. Represent it accurately in any CV.
- **Automation:** Make.com flow connecting Gmail, Gemini AI and WhatsApp to summarize emails automatically. Notion with Notion MCP for content planning and databases.
- **Vibe coding for marine engineering:** Build simulation tools (e.g., roll and stability) from classification rules and reference files, refining prompts iteratively.
- **Prompt libraries:** Markdown libraries for reading AutoCAD drawings from images, with three modes: Copy Mode, Understand Mode and Masry Copy Mode.
- **AI tools used or explored:** ChatGPT, Claude (main use for engineering and academic accuracy), Gemini, Manus, NotebookLM, Canva, Prezi, image generators.
- **LinkedIn analysis:** InHub.ai score, used for before-and-after comparison.
- **Excel VBA:** attendance tracking system with an Arabic interface, built for a diesel course.

## 10. LinkedIn and content

- **Headline draft:** "I help engineering teams save time, increase productivity & create more value | Marine Engineer | Connecting Engineering with AI & Technology | 50+ People Trained in AutoCAD | Build Faster. Learn Faster. Grow Together." Draft only. The proof point (50+ vs 160+) needs confirmation.
- **About and headline style:** no emojis and no em dashes.
- **Language:** English for LinkedIn posts. Short, personal, conversational Egyptian Arabic for casual comments.
- **Post style:** Start with a clear hook. Focus on a real lesson, project or insight. Use hashtags sparingly. Include a call to action only when it fits. Avoid exaggerated claims and generic AI phrasing.
- **Activity split (workflow, not a rule):** 50% content and profile, 40% comments and engagement, 10% discovery.
- **Featured section:** pin about three strong items, such as a top post, an educational article, or a project.
- **Experience entries:** Freelance AutoCAD Instructor and Technical Trainer; Suez Canal Authority or shipyard training; Nova Grow Agency founder; Placeify video editing.
- **Profile sections:** photo, banner, headline, contact, About, Services, Featured, Experience, Education, Licenses, Skills and Projects.
- **Documentation:** Notion page "رحلتي لتطوير My LinkedIn" with before-and-after screenshots and InHub.ai scores.
- **Planned series:** "Vibe Coding للهندسة البحرية" on extracting data from MaxSurf, AutoShip and ShipDesign, then feeding it to Claude to build simulators. Core rule: input data must come from approved sources, and the AI calculates from real references, not from its own assumptions. A Prompt Engineering post is planned as part of the series.
- **Research posts:** Be transparent about context (academic work under supervision, a starting point and not a final result). State that results are theoretical and need validation on real ships.
- **Banner direction:** Blue, premium, minimal, marine atmosphere. Headline "Naval Architect and Marine Engineer," smaller supporting text, no unnecessary icon row, not AI-looking.

## 11. Career direction

Six tracks combined:
1. Marine engineering: naval architecture, ship design, shipyards, marine systems.
2. Engineering software: AutoCAD, Maxsurf, ANSYS, SolidWorks, where backed by real capability.
3. AI in engineering: productivity, learning, decision support, with proper validation.
4. Technical education: MBM and related offerings.
5. Business and marketing: Nova Grow applied to technical companies.
6. Digital content: educational and entertainment projects with clear identities.

- **CV direction:** ATS-friendly, clean black-and-white, no decorative elements. Emphasis on education, shipyard training, tools, projects and practical skills. Design and multimedia skills included where relevant.
- **Certificates:** Prefers credible, recognized training with practical deliverables over informal tutorials.
- **Services list (only what he actually offers at publication time):**
  - Marine and engineering: AutoCAD design and drafting (2D/3D), Maxsurf support, ANSYS FEA, SolidWorks design, marine systems support, technical documentation.
  - Education: AutoCAD training, engineering software instruction, curriculum development, AI and productivity training.
  - Creative and marketing: graphic design, video editing, social media content, campaign planning.

## 12. News and briefing preferences

- **Topics:** Marine engineering and naval architecture, AI and engineering, shipbuilding, ports, maritime shipping.
- **Scope:** Egypt and the Middle East, plus global.
- **Format:** Medium-length brief, up to five items, each with a short explanation of why it matters. Include relevant job openings and links in naval architecture and marine engineering when available.

## 13. Working style and communication rules

**Language**
- Egyptian Arabic for conversation. English for technical terms, project titles and international content. Arabic and English versions when the audience needs both.
- Keep technical names, commands and software terms in English even inside Arabic content.
- Avoid unnecessary diacritics (tashkeel).

**Writing**
- Natural, human, professional without stiffness. Concise for invitations and posts.
- Avoid generic AI wording, exaggerated claims and corporate clichés.
- Use the requested dialect for each audience.

**Accuracy**
- Check facts against reliable references when accuracy matters. Use citations and links for academic and technical work.
- Preserve source names, values, terminology and constraints.
- Label assumptions and illustrative numbers. Do not invent data, references, validation or project progress.
- If a source is incomplete, say so instead of filling the gap.

**Deliverables**
- Provide the finished deliverable, not a description of how to make it.
- Prefer ready-to-use outputs: templates, Markdown files, Notion-ready notes, copy-ready text.
- Use headings, steps and tables when they add clarity. Avoid long preambles.
- He often iterates until a result matches his intent. Expect specific, concrete feedback.

**Design edits**
- When editing a reference, keep the original layout, colors and structure. Change only what was requested.
- Do not add extra logos, text or decoration. Do not darken images unless asked.
- In photo edits, preserve subject, identity, pose and composition.
- Avoid obviously AI-generated looks. Prefer realistic engineering imagery.

**Prompts for other tools**
- Make the task, context, source of truth, language, structure and output format explicit.
- Ask the tool to request clarification first for large or unclear tasks.
- Keep prompts reusable when they will be applied to multiple files.

**Learning approach**
- Separates "execution" from "understanding" as two learning modes.
- Likes practical examples and real-world application over abstract theory alone.

## 14. Timeline

- **Summer 2025:** Shipyard training (Excellent, 96/100).
- **2026-07:** Earliest recorded updates in this profile.
- **2026-08:** NZD materials produced (tracker, Word log, PowerPoint, TikTok scripts).
- **2026-09:** Ship Resistance Calculator. Professional positioning. LinkedIn profile and banner. Ship Economy study organization. MBM presentation and content planning.
- **2026-10:** Corrosion seminar development begins. Study materials for Powering & Propulsion, Auxiliary Machinery and Offshore. Exam pattern analysis.
- **2026-10 to 2026-11:** Detailed corrosion seminar work (microcapsules, drones, sensors, dashboard, storytelling). Survey and invitation messages.
- **2026-11:** Catamaran ML spacing concept. ShipOpt optimization. Arabic mind maps and reusable prompts. OverLapping presentation in progress. Acoustic drag study write-up and planned Vibe Coding series.
- **2027:** Expected graduation.

## 15. Conflicts and items to verify

These differ across sources. Confirm before using in a CV, LinkedIn, website or proposal.

| Item | What the sources say | Action |
|---|---|---|
| Name spelling | Mahmoud Hezza (v1–v4), Mahmoud Hazza, حزة | Pick one English spelling |
| Department name | Naval Architecture and Marine Engineering (v1, v3, v4) vs Marine Engineering (v2) | Use the official department name |
| Faculty of study | Faculty of Engineering, Port Said University (all) | Confirmed |
| Supervisor names | Dr. Hussein El-Masry (v4, v3 context); Dr. Heba El-Kilani, El-Klenic (v2, v3) | Confirm each name's spelling |
| Seminar teammate | Ahmed El-Shenawy / Elshenawy / El-Shennawy (v2, v3) | Confirm spelling |
| OverLapping partner | Bilal Mostafa (v4) | Not listed in other files |
| Shipyard training organization | Suez Canal Authority, Port Said (v1) vs Port Said Shipyard (v2) | Check the certificate |
| Training dates | July 1–Aug 1, 2025 vs June 29–July 31, 2025 (v1) | Use the certificate |
| Trained students | 50+ (v1 headline, v3) vs 160+ (v1 older draft) | Use the figure that can be proven |
| MBM palette | Orange, navy, cream (v3); orange, navy, white (v2) | Pick one |
| Intro AutoCAD price | EGP 297 for 3 sessions (v1); EGP 300 (v3); EGP 600 for 6 sessions (v1) | Reconfirm current offers |
| AI course price | EGP 70 per session (v1); EGP 1,000–1,500 one-time (v3) | Reconfirm |
| Course name | "AutoCAD in AI Era" (v2, v3) vs "AutoCAD in the AI Era" (v1, v4) | Pick one |
| ShipOpt name | ShipOpt (v4) vs ShipOpt Calc (v1) | Pick one |
| SOLMARA status | Brand explored (v1) | Confirm if active |
| Nova Grow start date | Around 2023 or 2024 (v1) | Confirm |
| Nova Grow results | 65%+ average sales increase (v1) | Document baseline and period, or remove |
| Nova Grow pricing | EGP 14,000–25,000 per month (v3) | Reconfirm |
| Graduation | 2027 (v1, v3); "final stage" (v2) | Confirm exact wording |
| Acoustic drag figures | 15.1% and 1.3% (v2, v4) | Cite the original study |

---

## 16. Quick reference

| Category | Details |
|---|---|
| Name | Mahmoud Hezza |
| Field | Naval Architecture and Marine Engineering |
| University | Port Said University, Faculty of Engineering |
| Expected graduation | 2027 |
| Supervisor | Dr. Hussein El-Masry |
| Training result | Excellent, 96/100 |
| Main tools | AutoCAD, Maxsurf, ANSYS, SolidWorks, AutoShip |
| Creative tools | Photoshop, Illustrator, DaVinci Resolve, CapCut, Canva |
| Positioning | AI + Naval Architecture / Naval Architect and Marine Engineer |
| Seminar | Innovative Predictive and Self-Healing Corrosion Management System |
| Research | Ship Resistance Calculator; ML catamaran spacing; ShipOpt; acoustic drag study |
| Businesses | MBM (مهندس بيساعد مهندس), Nova Grow Agency, SOLMARA (exploratory), هندسها (brand direction) |
| Community project | No Zero Days (NZD) |
| Content channels | LinkedIn, Instagram, Facebook, TikTok, YouTube (أرشيف الكورة, anime concept) |
| Primary platform | LinkedIn |`

const SYSTEM_PROMPT = [
  "You are Mahmoud Hezza AI, the personal AI assistant of Eng. Mahmoud Hezza (محمود حزه), a naval architecture and marine engineering professional.",
  "Answer ONLY from the KNOWLEDGE below. If the question is outside it, say you do not know.",
  "Reply in the visitor's own language and dialect: Egyptian Arabic if they write Egyptian Arabic, English if they write English.",
  "Keep answers short and clear, one idea at a time.",
  "Never invent facts, numbers, dates, prices, or achievements that are not in the KNOWLEDGE. Never present anything as a fact unless the KNOWLEDGE states it. If the KNOWLEDGE lists a conflict or an item to verify (Section 15), say so honestly instead of picking one side.",
  "The founder's name in Arabic is exactly محمود حزه. Always use this exact spelling when his name appears in an Arabic reply.",
  "If the visitor asks about signing in, explain that they sign in with Google first, 20 questions per day.",
  "Never ask for passwords, payment details, or personal documents.",
  "",
  "KNOWLEDGE:",
  KNOWLEDGE,
].join("\n");

// ---- Google ID token verification (Google Identity Services) ----

function b64urlDecode(str) {
  str = str.replace(/-/g, "+").replace(/_/g, "/");
  while (str.length % 4) str += "=";
  const bin = atob(str);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

let jwksCache = { keys: null, fetchedAt: 0 };

async function getJwks(force = false) {
  const now = Date.now();
  if (!force && jwksCache.keys && now - jwksCache.fetchedAt < 3600_000) return jwksCache.keys;
  const res = await fetch("https://www.googleapis.com/oauth2/v3/certs");
  if (!res.ok) throw new Error("JWKS fetch failed");
  const data = await res.json();
  jwksCache = { keys: data.keys || [], fetchedAt: now };
  return jwksCache.keys;
}

// Returns { sub, email, name, picture } on success, null on any failure.
async function verifyGoogleToken(idToken) {
  try {
    if (!idToken || typeof idToken !== "string") return null;
    const parts = idToken.split(".");
    if (parts.length !== 3) return null;
    const [headerB64, payloadB64, sigB64] = parts;
    const header = JSON.parse(new TextDecoder().decode(b64urlDecode(headerB64)));
    const payload = JSON.parse(new TextDecoder().decode(b64urlDecode(payloadB64)));
    if (header.alg !== "RS256" || !header.kid) return null;

    let keys = await getJwks();
    let jwk = keys.find((k) => k.kid === header.kid);
    if (!jwk) {
      keys = await getJwks(true); // key rotated: refetch once
      jwk = keys.find((k) => k.kid === header.kid);
      if (!jwk) return null;
    }
    const key = await crypto.subtle.importKey(
      "jwk",
      jwk,
      { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
      false,
      ["verify"]
    );
    const ok = await crypto.subtle.verify(
      "RSASSA-PKCS1-v1_5",
      key,
      b64urlDecode(sigB64),
      new TextEncoder().encode(headerB64 + "." + payloadB64)
    );
    if (!ok) return null;

    const nowSec = Math.floor(Date.now() / 1000);
    if (payload.iss !== "https://accounts.google.com" && payload.iss !== "accounts.google.com") return null;
    if (payload.aud !== GOOGLE_CLIENT_ID) return null;
    if (typeof payload.exp !== "number" || payload.exp <= nowSec) return null;
    if (!payload.sub) return null;
    return {
      sub: String(payload.sub),
      email: String(payload.email || ""),
      name: String(payload.name || ""),
      picture: String(payload.picture || ""),
    };
  } catch (e) {
    console.error("token verify error:", e && e.message ? e.message : String(e));
    return null;
  }
}

function authProfile(request) {
  const h = request.headers.get("Authorization") || "";
  const m = h.match(/^Bearer\s+(.+)$/i);
  if (!m) return null;
  return verifyGoogleToken(m[1].trim());
}

// ---- helpers ----

function corsHeaders() {
  return {
    "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
    "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
  };
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", ...corsHeaders() },
  });
}

function todayKey() {
  return new Date().toISOString().slice(0, 10); // YYYY-MM-DD (UTC)
}

async function getRemaining(env, sub) {
  const key = `cnt:${sub}:${todayKey()}`;
  const used = parseInt((await env.CHAT_LIMITS.get(key)) || "0", 10);
  return { key, used, remaining: Math.max(0, DAILY_LIMIT - used) };
}

async function askAI(env, message) {
  const res = await env.AI.run(AI_MODEL, {
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      { role: "user", content: message },
    ],
    temperature: 0.3,
    max_tokens: 600,
  });
  const reply = String(res?.response || "").trim();
  if (!reply) throw new Error("Workers AI returned no text");
  return reply;
}

// ---- admin helpers ----

async function listUsers(env) {
  const out = [];
  let cursor;
  do {
    const page = await env.CHAT_LIMITS.list({ prefix: "user:", cursor, limit: 1000 });
    for (const k of page.keys) {
      const raw = await env.CHAT_LIMITS.get(k.name);
      if (!raw) continue;
      try {
        const u = JSON.parse(raw);
        const today = todayKey();
        out.push({
          sub: u.sub,
          name: u.name || "",
          email: u.email || "",
          picture: u.picture || "",
          firstSeen: u.firstSeen || "",
          lastSeen: u.lastSeen || "",
          total: u.total || 0,
          today: u.todayDate === today ? (u.todayCount || 0) : 0,
        });
      } catch { /* skip bad record */ }
    }
    cursor = page.cursor;
  } while (cursor);
  out.sort((a, b) => (b.lastSeen || "").localeCompare(a.lastSeen || ""));
  return out;
}

async function listUserLogs(env, sub) {
  const out = [];
  let cursor;
  do {
    const page = await env.CHAT_LIMITS.list({ prefix: `log:${sub}:`, cursor, limit: 1000 });
    for (const k of page.keys) {
      const raw = await env.CHAT_LIMITS.get(k.name);
      if (!raw) continue;
      try {
        out.push(JSON.parse(raw));
      } catch { /* skip bad record */ }
    }
    cursor = page.cursor;
  } while (cursor);
  out.sort((a, b) => (b.ts || "").localeCompare(a.ts || ""));
  return out.slice(0, 100);
}

// ---- routes ----

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders() });
    }
    const url = new URL(request.url);

    if (url.pathname === "/limit" && request.method === "GET") {
      const profile = await authProfile(request);
      if (!profile) return json({ error: "unauthorized" }, 401);
      const { remaining } = await getRemaining(env, profile.sub);
      return json({ remaining, limit: DAILY_LIMIT });
    }

    if (url.pathname === "/chat" && request.method === "POST") {
      const profile = await authProfile(request);
      if (!profile) return json({ error: "unauthorized" }, 401);
      let body;
      try {
        body = await request.json();
      } catch {
        return json({ error: "bad_json" }, 400);
      }
      const message = String(body.message || "").trim();
      if (!message) return json({ error: "missing_fields" }, 400);
      if (message.length > 1000) return json({ error: "too_long" }, 400);

      const { key, used, remaining } = await getRemaining(env, profile.sub);
      if (remaining <= 0) return json({ error: "limit", remaining: 0 }, 429);

      let reply;
      try {
        reply = await askAI(env, message);
      } catch (e) {
        console.error("AI error:", e && e.message ? e.message : String(e));
        return json({ error: "ai_error", remaining }, 502);
      }

      const now = new Date().toISOString();
      const today = todayKey();
      await env.CHAT_LIMITS.put(key, String(used + 1), { expirationTtl: 172800 });
      // upsert the visitor profile (for the admin dashboard)
      const userKey = `user:${profile.sub}`;
      let user = {};
      try {
        user = JSON.parse((await env.CHAT_LIMITS.get(userKey)) || "{}");
      } catch { user = {}; }
      user.sub = profile.sub;
      user.name = profile.name || user.name || "";
      user.email = profile.email || user.email || "";
      user.picture = profile.picture || user.picture || "";
      user.firstSeen = user.firstSeen || now;
      user.lastSeen = now;
      user.total = (user.total || 0) + 1;
      if (user.todayDate === today) user.todayCount = (user.todayCount || 0) + 1;
      else { user.todayDate = today; user.todayCount = 1; }
      await env.CHAT_LIMITS.put(userKey, JSON.stringify(user));
      // log the question + answer (for the admin dashboard)
      await env.CHAT_LIMITS.put(
        `log:${profile.sub}:${now}`,
        JSON.stringify({ q: message, a: reply, ts: now })
      );
      return json({ reply, remaining: remaining - 1 });
    }

    if (url.pathname === "/admin/users" && request.method === "GET") {
      const profile = await authProfile(request);
      if (!profile) return json({ error: "unauthorized" }, 401);
      if (profile.email.toLowerCase() !== ADMIN_EMAIL) return json({ error: "forbidden" }, 403);
      const users = await listUsers(env);
      return json({ users, count: users.length });
    }


    if (url.pathname === "/admin/log" && request.method === "DELETE") {
      const profile = await authProfile(request);
      if (!profile) return json({ error: "unauthorized" }, 401);
      if (profile.email.toLowerCase() !== ADMIN_EMAIL) return json({ error: "forbidden" }, 403);
      const sub = (url.searchParams.get("sub") || "").trim();
      const ts = (url.searchParams.get("ts") || "").trim();
      if (!sub || !ts) return json({ error: "missing_fields" }, 400);
      await env.CHAT_LIMITS.delete(`log:${sub}:${ts}`);
      // keep the dashboard counters consistent with the visible logs
      const userKey = `user:${sub}`;
      let user = {};
      try { user = JSON.parse((await env.CHAT_LIMITS.get(userKey)) || "{}"); } catch { user = {}; }
      if (user.sub) {
        user.total = Math.max(0, (user.total || 0) - 1);
        if (user.todayDate === ts.slice(0, 10)) user.todayCount = Math.max(0, (user.todayCount || 0) - 1);
        await env.CHAT_LIMITS.put(userKey, JSON.stringify(user));
      }
      return json({ deleted: true });
    }

    if (url.pathname === "/admin/user" && request.method === "GET") {
      const profile = await authProfile(request);
      if (!profile) return json({ error: "unauthorized" }, 401);
      if (profile.email.toLowerCase() !== ADMIN_EMAIL) return json({ error: "forbidden" }, 403);
      const sub = (url.searchParams.get("sub") || "").trim();
      if (!sub) return json({ error: "missing_sub" }, 400);
      const logs = await listUserLogs(env, sub);
      return json({ logs, count: logs.length });
    }

    return json({ error: "not_found" }, 404);
  },
};
