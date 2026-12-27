/**
 * The words on the page that are not facts the club's main site already knows.
 *
 * Title, dates, venue, team size and the registration window come live from the main site, so
 * editing the event there updates this page. Everything below is for the organisers to fill in. About, tracks and organisers
 * come from the event brochure; the programme, rounds, talks and app sprint come from the organisers' three-day plan.
 *
 * - Leave a list empty and that section is hidden on the live site.
 * - While you run `npm run dev`, empty lists show clearly marked sample text instead, so you can
 *   design every section without writing copy first. That sample text never ships: production
 *   builds show only what is written here.
 */

import type { Track } from "@/backend/payload";

const written = {
  about: [
    "Explore the next frontier of computing through ideas, algorithms and real-world problem solving.",
    "A three-day quantum computing event from the Department of Computing Technologies at SRM Institute of Science and Technology, Kattankulathur, Chennai.",
  ] as string[],
  tracks: [
    { name: "Quantum Algorithms", text: "Design quantum circuits and approaches for challenging computational problems." },
    { name: "Quantum AI & Machine Learning", text: "Explore hybrid quantum-classical models for intelligent applications." },
    { name: "Quantum-Safe Cryptography", text: "Investigate secure communication and post-quantum solutions." },
    { name: "Quantum Optimisation", text: "Develop creative approaches to optimisation and scientific computing." },
  ] as { name: Track; text: string }[],
  schedule: [
    { day: "Tuesday 16 March", name: "Learn", text: "Quantum talks, a hands-on quantum zone and an app-building sprint open to every student." },
    {
      day: "Wednesday 17 March",
      name: "Build",
      text: "Qualified Quantathon teams finish their projects with mentors. All code is locked at 5:00 pm. The committee picks the top 10.",
    },
    { day: "Thursday 18 March", name: "Present", text: "The top 10 face outside judges, then a panel and prizes." },
  ] as { day: string; name: string; text: string }[],
  // To add a photo, put the file in public/organisers/ and set photo: "/organisers/gayathri.jpg".
  organisers: [
    { role: "Convenor", name: "Dr. M. Gayathri" },
    { role: "Co-convenor", name: "Dr. L. Kavisankar" },
    { role: "Co-convenor", name: "Dr. R. Thilagavathy" },
    { role: "Co-convenor", name: "Dr. Nalini S." },
  ] as { role: string; name: string; photo?: string }[],
  // The club's executive and core members, with their titles from sqcc.in/team. The two leads stand side by side as equals, in order of name.
  team: {
    leads: [
      { role: "Vice President", name: "Anchit Lahkar" },
      { role: "President", name: "Soham Santra" },
    ],
    core: [
      { role: "Domain Head", name: "Ali" },
      { role: "Sponsorship Head, Design Head", name: "Shourya Parashar" },
      { role: "Content Head, Events Head", name: "Snehal Das" },
      { role: "Core Member", name: "Shibraj Das" },
      { role: "Treasurer", name: "Harsh Singh Tomar" },
    ],
    everyone: "and all the members of the SRM Quantum Computing Club",
  },
  faq: [
    { question: "Do I need to know quantum computing?", answer: "Not for the talks or the app sprint. For Quantathon, your idea must use quantum." },
    { question: "Can students from other colleges take part?", answer: "Yes, from any college. The first two rounds are online." },
    { question: "Do you provide travel or stay?", answer: "No. Teams who cannot travel can take part online." },
    {
      question: "How does joining online work?",
      answer:
        "Teams who cannot travel can take part online, with the same code deadline, the same presentation time and the same judging. They present live with cameras on, and send a backup video first.",
    },
    { question: "Is it overnight?", answer: "No." },
  ] as { question: string; answer: string }[],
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
    { day: "Sample: first day", name: "Sample", text: "Sample text about the day." },
    { day: "Sample: second day", name: "Sample", text: "Sample text about the day." },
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
export const { team } = written;

/** The programme is not final, so the page says so. */
export const scheduleNote = "Tentative three-day programme";

/** The road to the final, in date order. An empty `steps` hides the section. */
export const rounds = {
  heading: "How to reach the final",
  note: "These dates are tentative.",
  steps: [
    { date: "15 January", title: "Registration opens" },
    { date: "28 February", title: "Round\u00a01 closes", text: "Submit a slide deck with your idea and why it needs quantum." },
    { date: "2 March", title: "Round\u00a01 results" },
    { date: "7 March", title: "Round\u00a02 closes", text: "Submit a 3-minute video with a first working version." },
    { date: "9 March", title: "Finalists announced" },
    { date: "11 March", title: "Finalists confirm", text: "Tell us whether you are coming or joining online." },
    { date: "17 and 18 March", title: "Build day and final" },
  ] as { date: string; title: string; text?: string }[],
  reminder: "Keep 17 and 18 March free. Finalists are announced on 9 March.",
};

/** Do not name or hint at a speaker or company here until it is confirmed. An empty `items` hides the section. */
export const talks = {
  heading: "Talks and conversations",
  note: "Speakers to be announced",
  items: [
    { format: "Keynote", topic: "Quantum computing in India: what is real today" },
    { format: "Fireside chat", topic: "How do you build a quantum chip?" },
    { format: "Panel", topic: "Do you need a PhD to work in quantum?" },
    { format: "Ask me anything", topic: "Internships, research and first jobs" },
  ],
};

/** No partner is confirmed for the sprint, so none is named. */
export const sprint = {
  heading: "App sprint and the golden ticket",
  lead: "A half-day contest on 16 March to build a working app.",
  text: "No quantum knowledge needed.",
  note: "The sprint is part of the tentative programme.",
  ticket: {
    name: "Golden ticket",
    prize: "Straight into the Quantathon build day",
    text: "For up to two teams with an outstanding idea that has a real use for quantum.",
  },
};

export const sponsors = {
  text: "Want to support Quantathon 4.0? Set a challenge, back a track or meet the finalists.",
  label: "Become a sponsor",
  href: "mailto:srmqcc@gmail.com?subject=Sponsoring%20Quantathon%204.0",
};

/** The brochure calls the tracks proposed, so the page says so. */
export const tracksNote = "Proposed challenge tracks";

/** The brochure button's label. The file itself is uploaded on the main site with the event; the button shows only once it exists. */
export const brochure = { label: "Brochure" };

/** What the three days are for, under the event's name. */
export const nameLine = "Learn. Build. Present.";

/** The lines printed on the brochure and poster. */
export const tagline = "Imagine. Innovate. Quantum.";
export const kind = "Three-day quantum computing event";
export const statement = ["The edge of tomorrow.", "Build what comes next."];
/** The club that runs the event. `path` is a page on the club's own site. */
export const club = {
  short: "SQCC",
  name: "SRM Quantum Computing Club",
  logo: "/club-logo.webp",
  text: "Quantathon is run by SQCC. The club also runs talks, workshops and competitions through the year.",
  links: [
    { label: "Visit the club", path: "/" },
    { label: "Read the newsletter", path: "/newsletter" },
    { label: "Try the Quantum Lab", path: "/lab" },
  ],
};
export const host = { institution: "SRM Institute of Science and Technology", department: "Department of Computing Technologies, Kattankulathur, Chennai" };
