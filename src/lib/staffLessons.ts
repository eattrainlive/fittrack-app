// Staff Education lessons — data-driven registry. Add a new lesson by appending a
// LessonConfig here (+ its media): the generic <StaffLesson> renders it. Videos are
// Vimeo (set vimeoId); screenshots + handout pages live in /public under assetBase.

export interface LessonChapter {
  step: string; // "01"
  title: string;
  start: number; // seconds into the video
}

export interface LessonStep {
  n: number;
  title: string;
  seek: number; // chapter start time its "Watch this step" jumps to
  shots?: string[]; // screenshot filenames under assetBase (optional)
  bullets: string[];
  copyPrompts?: string[]; // copy-to-clipboard example prompts
  table?: { headers: string[]; rows: string[][] }; // e.g. naming house-style
  copyExample?: string; // a single copyable example (shown under a table)
  warning?: string;
  deepLink?: { label: string; tab: string }; // opens /admin on that tab
}

export interface LessonConfig {
  id: string;
  section: string; // groups lessons into folders in the Staff Education list
  title: string;
  minutes: string; // e.g. "About 10 minutes"
  intro: string;
  vimeoId: string; // the number in vimeo.com/XXXXXXXX
  assetBase: string; // "/staff-lessons/<id>/"
  pdf: string; // handout filename under assetBase
  handoutPages: number; // page images under assetBase/handout/page-N.png
  remember?: { title: string; rows: string[] }; // highlighted strip under the video
  chapters: LessonChapter[];
  steps: LessonStep[];
  quickRef: {
    tips?: string[];
    habits?: string[];
    trouble?: [string, string][];
    glossary?: [string, string][];
  };
}

// ── Lesson 1: Generate next week's programme using AI ──────────────────────────
const aiProgramme: LessonConfig = {
  id: "ai_programme_v1",
  section: "Programming",
  title: "Generate next week's programme using AI",
  minutes: "About 10 minutes per week of programme",
  intro:
    "How to turn a Claude programme file into a live FitTrack programme. Claude is already set up with the programme rules; this covers getting its output into FitTrack.",
  vimeoId: "1253246082",
  assetBase: "/staff-lessons/ai-programme/",
  pdf: "ETL_staff_guide_AI_programme.pdf",
  handoutPages: 6,
  chapters: [
    { step: "01", title: "What this covers", start: 0.0 },
    { step: "02", title: "Build the programme in Claude", start: 9.5 },
    { step: "03", title: "Paste it into AI Coach", start: 32.6 },
    { step: "04", title: "Check the draft", start: 59.6 },
    { step: "05", title: "Name it and set the dates", start: 83.6 },
    { step: "06", title: "Read through and make changes", start: 118.9 },
    { step: "07", title: "Save it and check the member view", start: 143.3 },
  ],
  steps: [
    { n: 1, title: "Build it in Claude", seek: 9.5, shots: ["claude_reply.png"],
      bullets: [
        "Open Claude → ETL Programme Builder project → the thread for your stream (Build Fusion / Stronger / Foundations / Performance programmes).",
        "Type what you want, e.g. \"Build next week's programme\".",
        "Claude replies with a programme file card (e.g. Fusion_Block2.json) and a short coach round-up.",
        "Read the round-up. If Claude says \"two things to check\", sort those first by replying in the same thread.",
        "Click the .json card, select everything and copy it (or download it with the arrow and copy from the file).",
      ],
      copyPrompts: ["Build next week's programme", "Build the next 2 weeks, starting Monday 14 December"] },
    { n: 2, title: "Paste it into AI Coach", seek: 32.6, shots: ["ai_coach.png", "pasted.png"],
      bullets: [
        "In FitTrack, go to Staff Hub → AI Coach.",
        "Set Stream (e.g. Fusion) and Weeks (1–4) to match what you built.",
        "Paste the whole thing into the chat box and send it.",
        "Wait while it shows \"Thinking…\" — usually 1–2 minutes, longer for longer programmes. Don't refresh.",
      ],
      deepLink: { label: "Open AI Coach", tab: "ai-coach" } },
    { n: 3, title: "Check the draft", seek: 59.6, shots: ["draft.png"],
      bullets: [
        "The Draft programme panel fills in week by week, showing what members will see.",
        "Scan it: right number of days, sensible exercises, nothing missing.",
        "You can ask AI Coach to change things, but it's usually quicker in the editor.",
        "Click Open in editor.",
      ] },
    { n: 4, title: "Name it and set the dates", seek: 83.6, shots: ["create_form.png", "week_dates.png"],
      bullets: [
        "Program Name: use the house style (below), e.g. Fusion W/C 7th December.",
        "Stream: check it's right. Check Category too.",
        "Length (Weeks): should match what you built.",
        "Set Week Label (e.g. W/C 07/12/2026) and Week Start Date (the Monday).",
        "Click Apply dates to all sessions, then check Day 2's date is the next day.",
      ],
      table: { headers: ["Length", "Program Name", "Example"], rows: [
        ["1 week", "<Stream> W/C <date>", "Fusion W/C 7th December"],
        ["Multi-week", "<Stream>- <start>-<end>", "Fusion- 2nd-30th November"],
      ] },
      copyExample: "Fusion W/C 7th December" },
    { n: 5, title: "Read through and make changes", seek: 118.9, shots: ["full_view.png", "superset.png"],
      bullets: [
        "Click Full Program View and read the whole week (one column per day, like Everfit).",
        "To change something, go into that day and edit the exercise directly (e.g. swap one half of a superset).",
        "Check any variety tips at the top of the week and change if it matters.",
      ],
      warning: "Be careful with Regenerate and Shuffle All: they can change exercises you've already checked." },
    { n: 6, title: "Save", seek: 143.3, shots: ["saved_list.png"],
      bullets: [
        "Scroll to the bottom and click Save Program. You'll see \"Program added!\".",
        "It appears in the programme list under its stream, e.g. Fusion W/C 7th December.",
      ],
      deepLink: { label: "Open programme list", tab: "programs" } },
    { n: 7, title: "Check the member view", seek: 143.3, shots: ["member_card.png"],
      bullets: [
        "Open the member side → Workouts, and check the programme card is there with all its days and the right exercise counts.",
      ] },
  ],
  quickRef: {
    tips: [
      "Start with one week at a time until you're comfortable. Multi-week blocks take a bit more tidying up.",
      "Copy the whole JSON, from the first { to the last }. If any is missing, AI Coach can't read it.",
      "Make big changes in Claude before you paste. Small swaps are easier in the editor.",
      "Be careful with Regenerate and Shuffle All on a session: they can change exercises you've already checked.",
    ],
    trouble: [
      ["AI Coach still \"Thinking…\" after 5 min", "Refresh, start a New chat with the same Stream and Weeks, and paste again."],
      ["Draft is missing days or weeks", "Check you copied the whole JSON and that Weeks matches what you built."],
      ["Members can't see it", "Check the Stream is right, the Week Start Date is this week, and that you clicked Save Program."],
      ["Not showing as the current week", "Check Week Start Date and Apply dates to all sessions, then save again. If it still won't show, tell Michael."],
      ["Claude flags something \"to check\"", "Reply in the same Claude thread to fix it, then copy the new file."],
    ],
    glossary: [
      ["Stream", "The programme (Fusion, Stronger, Foundations, Performance)."],
      ["JSON", "The file Claude gives you. Don't read it, just copy all of it."],
      ["minDays", "The fewest days a member trains and still gets this session (members pick 2–5 days)."],
      ["Block", "A section of a session (Warm Up, Fire Up, Block 1, Finisher…)."],
    ],
  },
};

// ── Lesson 2: Edit a 12-week PT programme ──────────────────────────────────────
const edit12Week: LessonConfig = {
  id: "edit_12_week_pt_v1",
  section: "Programming",
  title: "Edit a 12-week PT programme",
  minutes: "About 10 minutes",
  intro:
    "How to check and tweak a generated 12-week Group PT programme. Only edit weeks 1 to 4: FitTrack copies your changes to the rest of the cycle.",
  vimeoId: "1253511334",
  assetBase: "/staff-lessons/edit-12-week-pt/",
  pdf: "ETL_staff_guide_edit_12_week_PT.pdf",
  handoutPages: 5,
  remember: {
    title: "Edit weeks 1–4 only — the cycle repeats",
    rows: [
      "Week 1 → also changes weeks 5 & 9",
      "Week 2 → also changes weeks 6 & 10",
      "Week 3 → also changes weeks 7 & 11",
      "Week 4 → also changes weeks 8 & 12",
    ],
  },
  chapters: [
    { step: "01", title: "What this covers", start: 0.0 },
    { step: "02", title: "Open the programme", start: 18.9 },
    { step: "03", title: "Edit weeks 1 to 4 only", start: 39.5 },
    { step: "04", title: "Check for repeats in Full Program View", start: 75.7 },
    { step: "05", title: "Swap an exercise", start: 120.5 },
    { step: "06", title: "Reps, supersets and tracking", start: 169.5 },
    { step: "07", title: "Save and check", start: 225.3 },
  ],
  steps: [
    { n: 1, title: "Open the programme", seek: 18.9,
      bullets: [
        "Go to Staff Hub → Manage Programs and scroll to Group PT.",
        "Find the programme (e.g. Group PT- 4th January-29th March) and click the edit (pencil) button.",
        "It opens in the editor at the top of the page, with all 12 weeks.",
      ],
      deepLink: { label: "Open Manage Programs", tab: "programs" } },
    { n: 2, title: "Only edit weeks 1 to 4", seek: 39.5,
      bullets: [
        "Work in the Week 1 to Week 4 tabs only. Everything else follows on its own.",
        "When you change an exercise, a message tells you where it was copied, e.g. \"Updated across weeks 5, 9\".",
      ] },
    { n: 3, title: "Check for repeats", seek: 75.7,
      bullets: [
        "Click Full Program View — it shows the week with one column per day.",
        "Look for the same movement coming up too often (e.g. a strict press on Day 1 and again on Day 2).",
        "Watch for different names that are similar movements (e.g. inverted rows and ring rows).",
        "It's hard to spot on screen — jot each day's main exercises on paper as you go through weeks 1 to 4.",
      ] },
    { n: 4, title: "Swap an exercise", seek: 120.5,
      bullets: [
        "Click the day to change — its sessions load below, warm-up through to finisher.",
        "Search: click the exercise name and type the one you want.",
        "Smart swap (circle button): like-for-like options, same movement pattern + main muscles.",
        "Shuffle (arrows button): picks something in the same area at random.",
      ],
      warning: "Smart swap and Shuffle aren't perfect. Always read what they chose before moving on." },
    { n: 5, title: "Change reps and supersets", seek: 169.5,
      bullets: [
        "Change Sets, Reps and Rest directly on the row.",
        "Supersets are already set up in a generated programme; to pair two exercises, click Superset on the row.",
        "Tick Each Side for single-leg or single-arm work.",
      ] },
    { n: 6, title: "Change what's tracked", seek: 169.5,
      bullets: [
        "Example: change reverse lunges to a 20 m walking lunge.",
        "Search for the new exercise, e.g. DB Walking Lunges.",
        "Click the tracking button (shows W×R). Pick Weight & Distance — it changes to W×D.",
        "Put the distance in Metre (e.g. 20). The KG box lets members log the weight they use.",
      ] },
    { n: 7, title: "Click Update Program", seek: 225.3,
      bullets: [
        "When you've been through weeks 1 to 4, scroll to the bottom and click Update Program (no need to save after each day).",
        "You'll see \"Program updated!\".",
      ] },
  ],
  quickRef: {
    habits: [
      "Only edit weeks 1 to 4, and let FitTrack copy the rest.",
      "Read whatever Smart swap or Shuffle picks before you move on.",
      "Make all your changes, then click Update Program once at the end.",
    ],
    trouble: [
      ["The same exercise keeps coming up", "Go through Full Program View week by week with pen and paper, then swap the repeats."],
      ["Smart swap's suggestion doesn't fit", "Pick another option, try Shuffle, or search for an exercise by name."],
      ["An exercise needs distance or time, not reps", "Change its tracking type (step 6), then fill in the new box."],
      ["Changes aren't showing for members", "Make sure you clicked Update Program and saw \"Program updated!\". If not, tell Michael."],
      ["You need to build a new programme", "That's the separate \"generate\" lesson. This one only covers editing."],
    ],
    glossary: [
      ["Smart swap", "Suggests like-for-like alternatives (same movement pattern, same main muscles)."],
      ["Shuffle", "Swaps in a random exercise from the same area."],
      ["W×R / W×D", "The tracking type — weight × reps or weight × distance (also time, distance, calories)."],
      ["Superset", "Two exercises done back to back. The green SUPERSET tag joins them."],
    ],
  },
};

export const STAFF_LESSONS: LessonConfig[] = [aiProgramme, edit12Week];
