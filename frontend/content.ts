/**
 * The words on the page that are not facts the club's main site already knows.
 *
 * Title, dates, venue, team size and the registration window come live from the main site, so
 * editing the event there updates this page. Everything below is for the organisers to fill in. About, tracks, programme and organisers come from the event brochure.
 *
 * - Leave a list empty and that section is hidden on the live site.
 * - While you run `npm run dev`, empty lists show clearly marked sample text instead, so you can
 *   design every section without writing copy first. That sample text never ships: production
 *   builds show only what is written here.
 */

const written = {
  about: [
    "Explore the next frontier of computing through ideas, algorithms and real-world problem solving.",
    "A two-day quantum computing hackathon from the Department of Computing Technologies at SRM Institute of Science and Technology, Kattankulathur, Chennai.",
  ] as string[],
  tracks: [
    { name: "Quantum Algorithms", text: "Design quantum circuits and approaches for challenging computational problems." },
    { name: "Quantum AI & Machine Learning", text: "Explore hybrid quantum-classical models for intelligent applications." },
    { name: "Quantum-Safe Cryptography", text: "Investigate secure communication and post-quantum solutions." },
    { name: "Quantum Optimisation", text: "Develop creative approaches to optimisation and scientific computing." },
  ] as { name: string; text: string }[],
  schedule: [
    { time: "Day 1, Wednesday · 17 March", title: "Inauguration, challenge briefing, ideation and solution development" },
    { time: "Day 2, Thursday · 18 March", title: "Prototype refinement, presentations, evaluation and valedictory" },
  ] as { time: string; title: string; note?: string }[],
  // To add a photo, put the file in public/organisers/ and set photo: "/organisers/gayathri.jpg".
  organisers: [
    { role: "Convenor", name: "Dr. M. Gayathri" },
    { role: "Co-convenor", name: "Dr. L. Kavisankar" },
    { role: "Co-convenor", name: "Dr. R. Thilagavathy" },
    { role: "Co-convenor", name: "Dr. Nalini S." },
  ] as { role: string; name: string; photo?: string }[],
  faq: [] as { question: string; answer: string }[],
};

const SAMPLE = {
  about: [
    "Sample text: a few sentences about what Quantathon is and who it is for.",
    "Sample text: a second paragraph, for example what teams will build.",
  ],
  tracks: [
    { name: "Sample: track one", text: "Sample text about the track." },
    { name: "Sample: track two", text: "Sample text about the track." },
  ],
  organisers: [{ role: "Sample: convenor", name: "Sample Name" }],
  schedule: [
    { time: "9:00 am", title: "Sample: doors open", note: "A short note can go here" },
    { time: "10:00 am", title: "Sample: opening session" },
    { time: "6:00 pm", title: "Sample: final presentations" },
  ],
  faq: [
    { question: "Sample question one?", answer: "Sample answer, replace it in frontend/content.ts." },
    { question: "Sample question two?", answer: "Another sample answer." },
  ],
};

const showSamples = process.env.NODE_ENV !== "production";

const pick = <T>(real: T[], sample: T[]): T[] => (real.length > 0 ? real : showSamples ? sample : []);

export const about = pick(written.about, SAMPLE.about);
export const schedule = pick(written.schedule, SAMPLE.schedule);
export const faq = pick(written.faq, SAMPLE.faq);
export const tracks = pick(written.tracks, SAMPLE.tracks);
export const organisers = pick(written.organisers, SAMPLE.organisers);

/** The brochure calls the programme tentative, so the page says so. */
export const scheduleNote = "Tentative two-day programme";

/** The brochure calls the tracks proposed, so the page says so. */
export const tracksNote = "Proposed challenge tracks";

/** The brochure button's label. The file itself is uploaded on the main site with the event; the button shows only once it exists. */
export const brochure = { label: "Brochure" };

/** The lines printed on the brochure and poster. */
export const tagline = "Imagine. Innovate. Quantum.";
export const kind = "Two-day quantum computing hackathon";
export const statement = ["The edge of tomorrow.", "Build what comes next."];
/** The club that runs the event. `path` is a page on the club's own site. */
export const club = {
  short: "SQCC",
  name: "SRM Quantum Computing Club",
  text: "Quantathon is run by SQCC. The club also runs talks, workshops and competitions through the year.",
  links: [
    { label: "Visit the club", path: "/" },
    { label: "Read the newsletter", path: "/newsletter" },
    { label: "Try the Quantum Lab", path: "/lab" },
  ],
};
export const host = { institution: "SRM Institute of Science and Technology", department: "Department of Computing Technologies, Kattankulathur, Chennai" };
