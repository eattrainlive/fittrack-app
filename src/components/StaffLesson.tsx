/**
 * Generic Staff Education lesson renderer. Driven by a LessonConfig from
 * src/lib/staffLessons.ts — add a lesson there, not here.
 *
 * Video: one Vimeo video per lesson. Chapters + "Watch this step" seek the
 * already-loaded player via the Vimeo Player API (reliable on mobile).
 * Screenshots + handout page-images are served from /public under the lesson's
 * assetBase. Completion ticks are per staff login (localStorage).
 */
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import {
  ChevronLeft, Play, Download, Check, Copy, ExternalLink, FileText,
  ListChecks, Video, Repeat,
} from "lucide-react";
import type { LessonConfig } from "@/lib/staffLessons";
import { markLessonComplete, clearLessonComplete } from "@/lib/lessonProgress";

const staffKey = () =>
  localStorage.getItem("fittrack_staff_name") ||
  localStorage.getItem("fittrack_last_email") ||
  "staff";

export function StaffLesson({ lesson, onBack }: { lesson: LessonConfig; onBack?: () => void }) {
  const hasVideo = /^\d+$/.test(lesson.vimeoId || "");
  const vimeoSrc = `https://player.vimeo.com/video/${lesson.vimeoId}?title=0&byline=0&portrait=0&texttrack=en`;
  const PDF = `${lesson.assetBase}${lesson.pdf}`;

  const progKey = `fittrack_lesson_${lesson.id}_${staffKey()}`;
  const loadProgress = (): { done: number[]; completedAt?: string } => {
    try { return JSON.parse(localStorage.getItem(progKey) || "") || { done: [] }; }
    catch { return { done: [] }; }
  };

  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const playerRef = useRef<any>(null);
  const playerWrapRef = useRef<HTMLDivElement | null>(null);
  const [activeChapter, setActiveChapter] = useState(0);
  const [lightbox, setLightbox] = useState<string | null>(null);
  const [showRef, setShowRef] = useState(false);
  const [pdfOpen, setPdfOpen] = useState(false);
  const [done, setDone] = useState<number[]>(() => loadProgress().done);
  const [completedAt, setCompletedAt] = useState<string | undefined>(() => loadProgress().completedAt);

  useEffect(() => {
    if (!hasVideo) return;
    let cancelled = false;
    const init = () => {
      const V = (window as any).Vimeo;
      if (cancelled || !V || !iframeRef.current || playerRef.current) return;
      playerRef.current = new V.Player(iframeRef.current);
      playerRef.current.ready().then(() => playerRef.current.enableTextTrack("en").catch(() => {}));
      playerRef.current.on("timeupdate", (d: any) => {
        const t = d?.seconds ?? 0;
        let idx = 0;
        for (let i = 0; i < lesson.chapters.length; i++) if (t >= lesson.chapters[i].start - 0.25) idx = i;
        setActiveChapter(idx);
      });
    };
    if ((window as any).Vimeo) { init(); return () => { cancelled = true; }; }
    let s = document.getElementById("vimeo-player-api") as HTMLScriptElement | null;
    if (!s) {
      s = document.createElement("script");
      s.id = "vimeo-player-api";
      s.src = "https://player.vimeo.com/api/player.js";
      document.body.appendChild(s);
    }
    s.addEventListener("load", init);
    return () => { cancelled = true; s?.removeEventListener("load", init); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lesson.id]);

  const seekAndPlay = (t: number) => {
    const p = playerRef.current;
    if (!p) return;
    p.setCurrentTime(t).then(() => p.play()).catch(() => {});
  };
  const jumpTo = (i: number) => { setActiveChapter(i); seekAndPlay(lesson.chapters[i].start); };
  const watchStep = (seek: number) => {
    playerWrapRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    seekAndPlay(seek);
  };

  const toggleDone = (n: number) => {
    setDone((prev) => {
      const next = prev.includes(n) ? prev.filter((x) => x !== n) : [...prev, n];
      const allDone = next.length === lesson.steps.length;
      const wasComplete = !!completedAt;
      const at = allDone ? (completedAt || new Date().toISOString()) : undefined;
      setCompletedAt(at);
      try { localStorage.setItem(progKey, JSON.stringify({ done: next, completedAt: at })); } catch { /* ignore */ }
      if (allDone && !wasComplete) {
        toast.success("Lesson complete — nice one!");
        markLessonComplete(lesson.id, lesson.title).catch(() => {});
      } else if (!allDone && wasComplete) {
        // dropped below complete → remove the shared record
        clearLessonComplete(lesson.id).catch(() => {});
      }
      return next;
    });
  };
  const resetDone = () => {
    const wasComplete = !!completedAt;
    setDone([]); setCompletedAt(undefined);
    try { localStorage.removeItem(progKey); } catch { /* ignore */ }
    if (wasComplete) clearLessonComplete(lesson.id).catch(() => {});
  };
  const copy = (text: string) => {
    navigator.clipboard?.writeText(text).then(
      () => toast.success(`Copied: ${text}`),
      () => toast.error("Couldn't copy — select and copy manually"),
    );
  };
  const jumpAdmin = (tab: string) => {
    try { localStorage.setItem("fittrack_admin_jump_tab", tab); } catch { /* ignore */ }
    window.location.href = "/admin";
  };

  const progressPct = Math.round((done.length / lesson.steps.length) * 100);
  const q = lesson.quickRef;
  const hasQuickRef = !!(q.tips?.length || q.habits?.length || q.trouble?.length || q.glossary?.length);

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
          <h2 className="text-xl font-bold">{lesson.title}</h2>
          <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[11px] font-semibold text-primary">Staff only</span>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">{lesson.minutes}.</p>
        <p className="mt-2 text-sm">{lesson.intro}</p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setPdfOpen(true)}>
            <Download className="mr-1.5 h-4 w-4" /> Handout (PDF)
          </Button>
          {hasQuickRef && (
            <Button variant="outline" size="sm" onClick={() => setShowRef((s) => !s)}>
              <ListChecks className="mr-1.5 h-4 w-4" /> {showRef ? "Hide" : "Quick"} reference
            </Button>
          )}
          <span className="ml-auto text-xs text-muted-foreground">
            {done.length}/{lesson.steps.length} steps{completedAt ? ` · completed ${new Date(completedAt).toLocaleDateString()}` : ""}
          </span>
        </div>
        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted">
          <div className="h-full bg-primary transition-all" style={{ width: `${progressPct}%` }} />
        </div>
      </div>

      {/* Quick reference */}
      {showRef && hasQuickRef && (
        <div className="rounded-2xl border border-border bg-card p-5 text-sm">
          <h3 className="mb-2 font-semibold">Quick reference</h3>
          {q.tips?.length ? (<>
            <p className="mb-1 font-medium">Tips</p>
            <ul className="mb-3 list-disc space-y-1 pl-5 text-muted-foreground">{q.tips.map((t, i) => <li key={i}>{t}</li>)}</ul>
          </>) : null}
          {q.habits?.length ? (<>
            <p className="mb-1 font-medium">Good habits</p>
            <ul className="mb-3 list-disc space-y-1 pl-5 text-muted-foreground">{q.habits.map((t, i) => <li key={i}>{t}</li>)}</ul>
          </>) : null}
          {q.trouble?.length ? (<>
            <p className="mb-1 font-medium">If something goes wrong</p>
            <div className="mb-3 overflow-hidden rounded-lg border border-border">
              {q.trouble.map(([p, f], i) => (
                <div key={i} className={`grid grid-cols-1 gap-1 p-2 sm:grid-cols-2 ${i % 2 ? "bg-muted/30" : ""}`}>
                  <span className="font-medium">{p}</span><span className="text-muted-foreground">{f}</span>
                </div>
              ))}
            </div>
          </>) : null}
          {q.glossary?.length ? (<>
            <p className="mb-1 font-medium">Words you'll see</p>
            <ul className="space-y-1 text-muted-foreground">
              {q.glossary.map(([w, d], i) => <li key={i}><span className="font-medium text-foreground">{w}:</span> {d}</li>)}
            </ul>
          </>) : null}
        </div>
      )}

      {/* Video + chapters */}
      <div className="grid gap-4 lg:grid-cols-[1fr_260px]">
        <div ref={playerWrapRef} className="overflow-hidden rounded-2xl border border-border bg-black">
          {hasVideo ? (
            <div className="aspect-video w-full">
              <iframe ref={iframeRef} src={vimeoSrc} title="Walkthrough" className="h-full w-full"
                allow="autoplay; fullscreen; picture-in-picture" allowFullScreen />
            </div>
          ) : (
            <div className="flex aspect-video w-full flex-col items-center justify-center gap-2 bg-muted text-center text-sm text-muted-foreground">
              <Video className="h-8 w-8 opacity-50" /><span>Video not set yet.</span>
            </div>
          )}
        </div>
        <div className="rounded-2xl border border-border bg-card p-2">
          <p className="px-2 py-1 text-xs font-semibold uppercase text-muted-foreground">Chapters</p>
          <ol className="space-y-0.5">
            {lesson.chapters.map((c, i) => (
              <li key={c.step}>
                <button onClick={() => jumpTo(i)}
                  className={`flex w-full items-start gap-2 rounded-lg px-2 py-1.5 text-left text-sm ${activeChapter === i ? "bg-primary/15 text-primary" : "hover:bg-muted"}`}>
                  <span className="mt-0.5 font-mono text-xs opacity-60">{c.step}</span>
                  <span>{c.title}</span>
                </button>
              </li>
            ))}
          </ol>
        </div>
      </div>

      {/* Remember strip */}
      {lesson.remember && (
        <div className="rounded-2xl border border-primary/40 bg-primary/5 p-4">
          <div className="flex items-center gap-2 font-semibold">
            <Repeat className="h-4 w-4 text-primary" /> {lesson.remember.title}
          </div>
          <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
            {lesson.remember.rows.map((r, i) => (
              <div key={i} className="rounded-lg bg-background/60 px-3 py-1.5 text-sm">{r}</div>
            ))}
          </div>
        </div>
      )}

      {/* Step cards */}
      <div className="space-y-4">
        {lesson.steps.map((s) => {
          const isDone = done.includes(s.n);
          return (
            <div key={s.n} className={`rounded-2xl border p-5 ${isDone ? "border-primary/40 bg-primary/5" : "border-border bg-card"}`}>
              <div className="flex items-start gap-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">{s.n}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-semibold">{s.title}</h3>
                    {hasVideo && (
                      <Button variant="outline" size="sm" className="ml-auto" onClick={() => watchStep(s.seek)}>
                        <Play className="mr-1.5 h-3.5 w-3.5" /> Watch this step
                      </Button>
                    )}
                  </div>

                  {s.shots?.length ? (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {s.shots.map((sh) => (
                        <img key={sh} src={`${lesson.assetBase}${sh}`} alt={sh}
                          onClick={() => setLightbox(`${lesson.assetBase}${sh}`)}
                          className="h-24 cursor-zoom-in rounded-lg border border-border object-cover" loading="lazy" />
                      ))}
                    </div>
                  ) : null}

                  <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
                    {s.bullets.map((b, i) => <li key={i}>{b}</li>)}
                  </ul>

                  {s.copyPrompts?.length ? (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {s.copyPrompts.map((p) => (
                        <button key={p} onClick={() => copy(p)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-muted/40 px-2.5 py-1 text-xs hover:bg-muted">
                          <Copy className="h-3.5 w-3.5" /> {p}
                        </button>
                      ))}
                    </div>
                  ) : null}

                  {s.table ? (
                    <div className="mt-3 space-y-2">
                      <div className="overflow-hidden rounded-lg border border-border text-xs">
                        <div className="grid bg-muted/50 px-2 py-1 font-semibold" style={{ gridTemplateColumns: `repeat(${s.table.headers.length}, minmax(0,1fr))` }}>
                          {s.table.headers.map((h, i) => <span key={i}>{h}</span>)}
                        </div>
                        {s.table.rows.map((row, i) => (
                          <div key={i} className="grid px-2 py-1" style={{ gridTemplateColumns: `repeat(${s.table!.headers.length}, minmax(0,1fr))` }}>
                            {row.map((cell, j) => <span key={j} className={j === 1 ? "font-mono" : ""}>{cell}</span>)}
                          </div>
                        ))}
                      </div>
                      {s.copyExample ? (
                        <button onClick={() => copy(s.copyExample!)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-muted/40 px-2.5 py-1 text-xs hover:bg-muted">
                          <Copy className="h-3.5 w-3.5" /> {s.copyExample}
                        </button>
                      ) : null}
                    </div>
                  ) : null}

                  {s.warning ? (
                    <p className="mt-3 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-400">
                      ⚠ {s.warning}
                    </p>
                  ) : null}

                  {s.deepLink ? (
                    <Button variant="outline" size="sm" className="mt-3" onClick={() => jumpAdmin(s.deepLink!.tab)}>
                      <ExternalLink className="mr-1.5 h-3.5 w-3.5" /> {s.deepLink.label}
                    </Button>
                  ) : null}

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

      {/* Handout — page images, scrollable (X closes, works on mobile) */}
      <Dialog open={pdfOpen} onOpenChange={setPdfOpen}>
        <DialogContent className="flex h-[85vh] max-w-3xl flex-col p-3">
          <DialogHeader className="space-y-0"><DialogTitle>Handout</DialogTitle></DialogHeader>
          <div className="mt-2 flex-1 space-y-2 overflow-y-auto overscroll-contain rounded-lg">
            {Array.from({ length: lesson.handoutPages }, (_, i) => i + 1).map((n) => (
              <img key={n} src={`${lesson.assetBase}handout/page-${n}.png`} alt={`Handout page ${n}`}
                className="w-full rounded-lg border border-border" loading="lazy" />
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
