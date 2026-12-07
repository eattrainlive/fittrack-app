/**
 * Staff Education lesson: "Generate next week's programme using AI".
 * Staff-only. Self-contained + data-driven (CHAPTERS/STEPS/QUICK_REF below) so
 * more lessons can be added in the same format later.
 *
 * Media (full video, per-step clips, captions, posters, screenshots, PDF) is
 * served from the Supabase Storage bucket `staff-education` (public). Upload the
 * builder_pack_staff_education folder to that bucket keeping the same paths —
 * see scripts/upload_staff_lesson.md.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { supabase } from "@/lib/supabase";
import { toast } from "sonner";
import {
  ChevronLeft,
  Play,
  Download,
  Check,
  Copy,
  ExternalLink,
  FileText,
  ListChecks,
} from "lucide-react";

const BUCKET = "staff-education";
const assetUrl = (path: string) =>
  supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;

const LESSON_ID = "ai_programme_v1";

// ── Data: video chapters (mirrors chapters.json — keep in sync if the video changes) ──
const FULL_VIDEO = "generate_programme_with_ai_full.mp4";
const FULL_CAPTIONS = "generate_programme_with_ai_full.vtt";
const CHAPTERS = [
  { step: "01", title: "What this covers", start: 0.0, clip: "clips/step01_what_this_covers.mp4", captions: "clips/step01_what_this_covers.vtt" },
  { step: "02", title: "Build the programme in Claude", start: 9.5, clip: "clips/step02_build_the_programme_in_claude.mp4", captions: "clips/step02_build_the_programme_in_claude.vtt" },
  { step: "03", title: "Paste it into AI Coach", start: 32.6, clip: "clips/step03_paste_it_into_ai_coach.mp4", captions: "clips/step03_paste_it_into_ai_coach.vtt" },
  { step: "04", title: "Check the draft", start: 59.6, clip: "clips/step04_check_the_draft.mp4", captions: "clips/step04_check_the_draft.vtt" },
  { step: "05", title: "Name it and set the dates", start: 83.6, clip: "clips/step05_name_it_and_set_the_dates.mp4", captions: "clips/step05_name_it_and_set_the_dates.vtt" },
  { step: "06", title: "Read through and make changes", start: 118.9, clip: "clips/step06_read_through_and_make_changes.mp4", captions: "clips/step06_read_through_and_make_changes.vtt" },
  { step: "07", title: "Save it and check the member view", start: 143.3, clip: "clips/step07_save_it_and_check_the_member_view.mp4", captions: "clips/step07_save_it_and_check_the_member_view.vtt" },
];

// ── Data: the 7 step cards (don't line up 1:1 with chapters) ──
interface StepCard {
  n: number;
  title: string;
  clip: string; // clip path for "Watch this step"
  shots: string[]; // screenshot file names under handout_screenshots/
  bullets: string[];
}
const STEPS: StepCard[] = [
  {
    n: 1,
    title: "Build it in Claude",
    clip: "clips/step02_build_the_programme_in_claude.mp4",
    shots: ["claude_reply.png"],
    bullets: [
      "Open Claude → ETL Programme Builder project → the thread for your stream (Build Fusion / Stronger / Foundations / Performance programmes).",
      "Type what you want, e.g. \"Build next week's programme\".",
      "Claude replies with a programme file card (e.g. Fusion_Block2.json) and a short coach round-up.",
      "Read the round-up. If Claude says \"two things to check\", sort those first by replying in the same thread.",
      "Click the .json card, select everything and copy it (or download it with the arrow and copy from the file).",
    ],
  },
  {
    n: 2,
    title: "Paste it into AI Coach",
    clip: "clips/step03_paste_it_into_ai_coach.mp4",
    shots: ["ai_coach.png", "pasted.png"],
    bullets: [
      "In FitTrack, go to Staff Hub → AI Coach.",
      "Set Stream (e.g. Fusion) and Weeks (1–4) to match what you built.",
      "Paste the whole thing into the chat box and send it.",
      "Wait while it shows \"Thinking…\" — usually 1–2 minutes, longer for longer programmes. Don't refresh.",
    ],
  },
  {
    n: 3,
    title: "Check the draft",
    clip: "clips/step04_check_the_draft.mp4",
    shots: ["draft.png"],
    bullets: [
      "The Draft programme panel fills in week by week, showing what members will see.",
      "Scan it: right number of days, sensible exercises, nothing missing.",
      "You can ask AI Coach to change things, but it's usually quicker in the editor.",
      "Click Open in editor.",
    ],
  },
  {
    n: 4,
    title: "Name it and set the dates",
    clip: "clips/step05_name_it_and_set_the_dates.mp4",
    shots: ["create_form.png", "week_dates.png"],
    bullets: [
      "Program Name: use the house style (below), e.g. Fusion W/C 7th December.",
      "Stream: check it's right. Check Category too.",
      "Length (Weeks): should match what you built.",
      "Set Week Label (e.g. W/C 07/12/2026) and Week Start Date (the Monday).",
      "Click Apply dates to all sessions, then check Day 2's date is the next day.",
    ],
  },
  {
    n: 5,
    title: "Read through and make changes",
    clip: "clips/step06_read_through_and_make_changes.mp4",
    shots: ["full_view.png", "superset.png"],
    bullets: [
      "Click Full Program View and read the whole week (one column per day, like Everfit).",
      "To change something, go into that day and edit the exercise directly (e.g. swap one half of a superset).",
      "Check any variety tips at the top of the week (e.g. \"same exercise on Day 1 & Day 5\") and change if it matters.",
    ],
  },
  {
    n: 6,
    title: "Save",
    clip: "clips/step07_save_it_and_check_the_member_view.mp4",
    shots: ["saved_list.png"],
    bullets: [
      "Scroll to the bottom and click Save Program. You'll see \"Program added!\".",
      "It appears in the programme list under its stream, e.g. Fusion W/C 7th December.",
    ],
  },
  {
    n: 7,
    title: "Check the member view",
    clip: "clips/step07_save_it_and_check_the_member_view.mp4",
    shots: ["member_card.png"],
    bullets: [
      "Open the member side → Workouts, and check the programme card is there with all its days and the right exercise counts.",
    ],
  },
];

const NAMING = [
  { len: "1 week", style: "<Stream> W/C <date>", eg: "Fusion W/C 7th December" },
  { len: "Multi-week", style: "<Stream>- <start>-<end>", eg: "Fusion- 2nd-30th November" },
];

const TIPS = [
  "Start with one week at a time until you're comfortable. Multi-week blocks take a bit more tidying up.",
  "Copy the whole JSON, from the first { to the last }. If any is missing, AI Coach can't read it.",
  "Make big changes in Claude before you paste. Small swaps are easier in the editor.",
  "Be careful with Regenerate and Shuffle All on a session: they can change exercises you've already checked.",
];
const TROUBLE = [
  ["AI Coach still \"Thinking…\" after 5 min", "Refresh, start a New chat with the same Stream and Weeks, and paste again."],
  ["Draft is missing days or weeks", "Check you copied the whole JSON and that Weeks matches what you built."],
  ["Members can't see it", "Check the Stream is right, the Week Start Date is this week, and that you clicked Save Program."],
  ["Not showing as the current week", "Check Week Start Date and Apply dates to all sessions, then save again. If it still won't show, tell Michael."],
  ["Claude flags something \"to check\"", "Reply in the same Claude thread to fix it, then copy the new file."],
];
const GLOSSARY = [
  ["Stream", "The programme (Fusion, Stronger, Foundations, Performance)."],
  ["JSON", "The file Claude gives you. You don't need to read it, just copy all of it."],
  ["minDays", "The fewest days a week a member trains and still gets this session (members pick 2–5 days)."],
  ["Block", "A section of the session (Warm Up, Fire Up, Block 1, Finisher…)."],
];

// ── Per-staff completion (localStorage; no new table needed) ──
const staffKey = () =>
  localStorage.getItem("fittrack_staff_name") ||
  localStorage.getItem("fittrack_last_email") ||
  "staff";
const progKey = () => `fittrack_lesson_${LESSON_ID}_${staffKey()}`;
const loadProgress = (): { done: number[]; completedAt?: string } => {
  try {
    return JSON.parse(localStorage.getItem(progKey()) || "") || { done: [] };
  } catch {
    return { done: [] };
  }
};

export function StaffAiLesson({ onBack }: { onBack?: () => void }) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [activeChapter, setActiveChapter] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [lightbox, setLightbox] = useState<string | null>(null);
  const [clip, setClip] = useState<{ title: string; src: string; cap: string } | null>(null);
  const [showRef, setShowRef] = useState(false);
  const [done, setDone] = useState<number[]>(() => loadProgress().done);
  const [completedAt, setCompletedAt] = useState<string | undefined>(() => loadProgress().completedAt);

  // keep active chapter in sync with playback
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    const onTime = () => {
      const t = v.currentTime;
      let idx = 0;
      for (let i = 0; i < CHAPTERS.length; i++) if (t >= CHAPTERS[i].start - 0.25) idx = i;
      setActiveChapter(idx);
    };
    v.addEventListener("timeupdate", onTime);
    return () => v.removeEventListener("timeupdate", onTime);
  }, []);

  useEffect(() => {
    if (videoRef.current) videoRef.current.playbackRate = speed;
  }, [speed]);

  const jumpTo = (i: number) => {
    const v = videoRef.current;
    if (!v) return;
    v.currentTime = CHAPTERS[i].start;
    setActiveChapter(i);
    v.play().catch(() => {});
  };

  const toggleDone = (n: number) => {
    setDone((prev) => {
      const next = prev.includes(n) ? prev.filter((x) => x !== n) : [...prev, n];
      const allDone = next.length === STEPS.length;
      const at = allDone ? (completedAt || new Date().toISOString()) : undefined;
      setCompletedAt(at);
      try {
        localStorage.setItem(progKey(), JSON.stringify({ done: next, completedAt: at }));
      } catch { /* storage full — ignore */ }
      if (allDone && !completedAt) toast.success("Lesson complete — nice one!");
      return next;
    });
  };
  const resetDone = () => {
    setDone([]);
    setCompletedAt(undefined);
    try { localStorage.removeItem(progKey()); } catch { /* ignore */ }
  };

  const copy = (text: string, label: string) => {
    navigator.clipboard?.writeText(text).then(
      () => toast.success(`Copied: ${label}`),
      () => toast.error("Couldn't copy — select and copy manually"),
    );
  };

  // Deep links to the Staff Hub admin tabs (Admin reads this key once on mount).
  const jumpAdmin = (tab: string) => {
    try { localStorage.setItem("fittrack_admin_jump_tab", tab); } catch { /* ignore */ }
    window.location.href = "/admin";
  };

  const progressPct = Math.round((done.length / STEPS.length) * 100);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="rounded-2xl border border-border bg-card p-5">
        {onBack && (
          <button onClick={onBack} className="mb-3 flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
            <ChevronLeft className="h-4 w-4" /> Back to Staff Education
          </button>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-xl font-bold">Generate next week's programme using AI</h2>
          <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[11px] font-semibold text-primary">Staff only</span>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">About 10 minutes per week of programme.</p>
        <p className="mt-2 text-sm">
          How to turn a Claude programme file into a live FitTrack programme. Claude is already set up with the
          programme rules; this covers getting its output into FitTrack.
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <a href={assetUrl("ETL_staff_guide_AI_programme.pdf")} target="_blank" rel="noopener noreferrer">
            <Button variant="outline" size="sm"><Download className="mr-1.5 h-4 w-4" /> Download the handout (PDF)</Button>
          </a>
          <Button variant="outline" size="sm" onClick={() => setShowRef((s) => !s)}>
            <ListChecks className="mr-1.5 h-4 w-4" /> {showRef ? "Hide" : "Quick"} reference
          </Button>
          <span className="ml-auto text-xs text-muted-foreground">
            {done.length}/{STEPS.length} steps{completedAt ? ` · completed ${new Date(completedAt).toLocaleDateString()}` : ""}
          </span>
        </div>
        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted">
          <div className="h-full bg-primary transition-all" style={{ width: `${progressPct}%` }} />
        </div>
      </div>

      {/* Quick reference */}
      {showRef && (
        <div className="rounded-2xl border border-border bg-card p-5 text-sm">
          <h3 className="mb-2 font-semibold">Quick reference</h3>
          <p className="mb-1 font-medium">Tips</p>
          <ul className="mb-3 list-disc space-y-1 pl-5 text-muted-foreground">
            {TIPS.map((t, i) => <li key={i}>{t}</li>)}
          </ul>
          <p className="mb-1 font-medium">If something goes wrong</p>
          <div className="mb-3 overflow-hidden rounded-lg border border-border">
            {TROUBLE.map(([p, f], i) => (
              <div key={i} className={`grid grid-cols-1 gap-1 p-2 sm:grid-cols-2 ${i % 2 ? "bg-muted/30" : ""}`}>
                <span className="font-medium">{p}</span><span className="text-muted-foreground">{f}</span>
              </div>
            ))}
          </div>
          <p className="mb-1 font-medium">Words you'll see</p>
          <ul className="space-y-1 text-muted-foreground">
            {GLOSSARY.map(([w, d], i) => <li key={i}><span className="font-medium text-foreground">{w}:</span> {d}</li>)}
          </ul>
        </div>
      )}

      {/* Video + chapters */}
      <div className="grid gap-4 lg:grid-cols-[1fr_260px]">
        <div className="overflow-hidden rounded-2xl border border-border bg-black">
          <video ref={videoRef} controls className="aspect-[16/10] w-full" poster={assetUrl(`posters/step01_what_this_covers.jpg`)}>
            <source src={assetUrl(FULL_VIDEO)} type="video/mp4" />
            <track default kind="captions" srcLang="en" label="English" src={assetUrl(FULL_CAPTIONS)} />
          </video>
          <div className="flex items-center gap-2 bg-card px-3 py-2">
            <span className="text-xs text-muted-foreground">Speed</span>
            {[1, 1.25, 1.5, 2].map((s) => (
              <button key={s} onClick={() => setSpeed(s)}
                className={`rounded px-2 py-0.5 text-xs ${speed === s ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>
                {s}×
              </button>
            ))}
          </div>
        </div>
        <div className="rounded-2xl border border-border bg-card p-2">
          <p className="px-2 py-1 text-xs font-semibold uppercase text-muted-foreground">Chapters</p>
          <ol className="space-y-0.5">
            {CHAPTERS.map((c, i) => (
              <li key={c.step}>
                <button onClick={() => jumpTo(i)}
                  className={`flex w-full items-start gap-2 rounded-lg px-2 py-1.5 text-left text-sm ${activeChapter === i ? "bg-primary/15 text-primary" : "hover:bg-muted"}`}>
                  <span className="mt-0.5 text-xs font-mono opacity-60">{c.step}</span>
                  <span>{c.title}</span>
                </button>
              </li>
            ))}
          </ol>
        </div>
      </div>

      {/* Step cards */}
      <div className="space-y-4">
        {STEPS.map((s) => {
          const isDone = done.includes(s.n);
          return (
            <div key={s.n} className={`rounded-2xl border p-5 ${isDone ? "border-primary/40 bg-primary/5" : "border-border bg-card"}`}>
              <div className="flex items-start gap-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">{s.n}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-semibold">{s.title}</h3>
                    <Button variant="outline" size="sm" className="ml-auto"
                      onClick={() => setClip({ title: s.title, src: assetUrl(s.clip), cap: assetUrl(s.clip.replace(/\.mp4$/, ".vtt")) })}>
                      <Play className="mr-1.5 h-3.5 w-3.5" /> Watch this step
                    </Button>
                  </div>

                  {s.shots.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {s.shots.map((sh) => (
                        <img key={sh} src={assetUrl(`handout_screenshots/${sh}`)} alt={sh}
                          onClick={() => setLightbox(assetUrl(`handout_screenshots/${sh}`))}
                          className="h-24 cursor-zoom-in rounded-lg border border-border object-cover" loading="lazy" />
                      ))}
                    </div>
                  )}

                  <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
                    {s.bullets.map((b, i) => <li key={i}>{b}</li>)}
                  </ul>

                  {/* Per-card extras */}
                  {s.n === 1 && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {["Build next week's programme", "Build the next 2 weeks, starting Monday 14 December"].map((p) => (
                        <button key={p} onClick={() => copy(p, p)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-muted/40 px-2.5 py-1 text-xs hover:bg-muted">
                          <Copy className="h-3.5 w-3.5" /> {p}
                        </button>
                      ))}
                    </div>
                  )}
                  {s.n === 2 && (
                    <Button variant="outline" size="sm" className="mt-3" onClick={() => jumpAdmin("ai-coach")}>
                      <ExternalLink className="mr-1.5 h-3.5 w-3.5" /> Open AI Coach
                    </Button>
                  )}
                  {s.n === 4 && (
                    <div className="mt-3 space-y-2">
                      <div className="overflow-hidden rounded-lg border border-border text-xs">
                        <div className="grid grid-cols-3 bg-muted/50 px-2 py-1 font-semibold">
                          <span>Length</span><span>Program Name</span><span>Example</span>
                        </div>
                        {NAMING.map((r, i) => (
                          <div key={i} className="grid grid-cols-3 px-2 py-1">
                            <span>{r.len}</span><span className="font-mono">{r.style}</span><span>{r.eg}</span>
                          </div>
                        ))}
                      </div>
                      <button onClick={() => copy("Fusion W/C 7th December", "Fusion W/C 7th December")}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-muted/40 px-2.5 py-1 text-xs hover:bg-muted">
                        <Copy className="h-3.5 w-3.5" /> Fusion W/C 7th December
                      </button>
                    </div>
                  )}
                  {s.n === 5 && (
                    <p className="mt-3 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-400">
                      ⚠ Be careful with <strong>Regenerate</strong> and <strong>Shuffle All</strong>: they can change exercises you've already checked.
                    </p>
                  )}
                  {s.n === 6 && (
                    <Button variant="outline" size="sm" className="mt-3" onClick={() => jumpAdmin("programs")}>
                      <ExternalLink className="mr-1.5 h-3.5 w-3.5" /> Open programme list
                    </Button>
                  )}

                  <label className="mt-4 flex w-fit cursor-pointer items-center gap-2 rounded-lg border border-border px-3 py-1.5 text-sm">
                    <input type="checkbox" checked={isDone} onChange={() => toggleDone(s.n)} className="h-4 w-4 accent-[var(--primary)]" />
                    <span className="inline-flex items-center gap-1">{isDone && <Check className="h-4 w-4 text-primary" />} Done</span>
                  </label>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
          <FileText className="h-3.5 w-3.5" /> Lesson progress saves to this device per staff login.
        </span>
        {done.length > 0 && (
          <button onClick={resetDone} className="text-xs text-muted-foreground underline hover:text-foreground">Reset</button>
        )}
      </div>

      {/* Screenshot lightbox */}
      <Dialog open={!!lightbox} onOpenChange={(o) => !o && setLightbox(null)}>
        <DialogContent className="max-w-3xl p-2">
          {lightbox && <img src={lightbox} alt="" className="w-full rounded-lg" />}
        </DialogContent>
      </Dialog>

      {/* Clip modal */}
      <Dialog open={!!clip} onOpenChange={(o) => !o && setClip(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader><DialogTitle>{clip?.title}</DialogTitle></DialogHeader>
          {clip && (
            <video controls autoPlay className="w-full rounded-lg">
              <source src={clip.src} type="video/mp4" />
              <track default kind="captions" srcLang="en" label="English" src={clip.cap} />
            </video>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
