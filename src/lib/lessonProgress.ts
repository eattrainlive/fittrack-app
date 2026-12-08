/**
 * Staff Education completion tracking (shared, server-side).
 * Per-step ticks still live in localStorage (per device); this records the
 * fact that a staff member FINISHED a lesson so Michael can see who's done it.
 */
import { supabase } from "@/lib/supabase";
import { staffName } from "@/components/staffHubShared";

export interface LessonCompletion {
  user_id: string;
  lesson_id: string;
  lesson_title: string | null;
  staff_name: string | null;
  completed_at: string;
}

/** Record (or refresh) the current staff member's completion of a lesson. */
export async function markLessonComplete(lessonId: string, lessonTitle: string): Promise<void> {
  const { data: auth } = await supabase.auth.getUser();
  const uid = auth?.user?.id;
  if (!uid) return;
  await supabase
    .from("staff_lesson_progress")
    .upsert(
      {
        user_id: uid,
        lesson_id: lessonId,
        lesson_title: lessonTitle,
        staff_name: staffName(),
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id,lesson_id" },
    );
}

/** Remove the current staff member's completion (used by Reset). */
export async function clearLessonComplete(lessonId: string): Promise<void> {
  const { data: auth } = await supabase.auth.getUser();
  const uid = auth?.user?.id;
  if (!uid) return;
  await supabase
    .from("staff_lesson_progress")
    .delete()
    .eq("user_id", uid)
    .eq("lesson_id", lessonId);
}

/** All completions across staff, newest first. Staff-only (RLS enforced). */
export async function loadLessonCompletions(): Promise<LessonCompletion[]> {
  const { data, error } = await supabase
    .from("staff_lesson_progress")
    .select("user_id, lesson_id, lesson_title, staff_name, completed_at")
    .order("completed_at", { ascending: false });
  if (error) return [];
  return (data as LessonCompletion[]) || [];
}

/** Group completions by lesson_id → list of { name, at }. */
export function groupByLesson(
  rows: LessonCompletion[],
): Record<string, { name: string; at: string }[]> {
  const out: Record<string, { name: string; at: string }[]> = {};
  for (const r of rows) {
    (out[r.lesson_id] ||= []).push({
      name: r.staff_name || "Staff",
      at: r.completed_at,
    });
  }
  return out;
}
