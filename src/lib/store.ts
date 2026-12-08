import * as pdfjsLib from "pdfjs-dist";
import { getCurrentUser } from "@/lib/authUser";
import { supabase } from "./supabase";
import { logError } from "./errorLog";
import { safeLocalSet } from "./safeStorage";
import { cleanExercises } from "./exerciseSync";

pdfjsLib.GlobalWorkerOptions.workerSrc =
  "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";

// ── Dirty flag helpers ─────────────────────────────────────────────────────
// A "dirty" store has local writes that haven't confirmed to Supabase yet.
// syncFromSupabase will NOT overwrite a dirty store (it re-pushes instead).
const DIRTY_STORES = [
  "programs",
  "exercises",
  "history",
  "bodyweight",
  "habits",
  "macros",
  "macroLogs",
  "prs",
  "wowResults",
] as const;
type DirtyStore = (typeof DIRTY_STORES)[number];

export const markDirty = (store: DirtyStore) =>
  safeLocalSet(`fittrack_dirty_${store}`, "1");
export const clearDirty = (store: DirtyStore) =>
  localStorage.removeItem(`fittrack_dirty_${store}`);
export const isDirty = (store: DirtyStore) =>
  localStorage.getItem(`fittrack_dirty_${store}`) === "1";

// ── Sync status (drives the header indicator) ──────────────────────────────
export type SyncStatus = "idle" | "saving" | "saved" | "error";
const syncListeners: Set<(s: SyncStatus) => void> = new Set();

let _syncStatus: SyncStatus = "idle";
export const getSyncStatus = () => _syncStatus;
export const subscribeSyncStatus = (fn: (s: SyncStatus) => void) => {
  syncListeners.add(fn);
  return () => syncListeners.delete(fn);
};
const setSyncStatus = (s: SyncStatus) => {
  _syncStatus = s;
  syncListeners.forEach((fn) => fn(s));
  if (s === "saved")
    setTimeout(() => {
      if (_syncStatus === "saved") setSyncStatus("idle");
    }, 3000);
};

// ── Retry queue ────────────────────────────────────────────────────────────
// Persists failed writes; retried on: app load, regain connectivity, explicit call.
type QueuedWrite = { store: DirtyStore; timestamp: number };
const getQueue = (): QueuedWrite[] => {
  try {
    return JSON.parse(localStorage.getItem("fittrack_retry_queue") || "[]");
  } catch {
    return [];
  }
};
const setQueue = (q: QueuedWrite[]) =>
  safeLocalSet("fittrack_retry_queue", JSON.stringify(q));
const enqueue = (store: DirtyStore) => {
  const q = getQueue().filter((x) => x.store !== store);
  q.push({ store, timestamp: Date.now() });
  setQueue(q);
};
export const dequeue = (store: DirtyStore) =>
  setQueue(getQueue().filter((x) => x.store !== store));

// Flush all queued writes (called on load + online event)
export const flushRetryQueue = async () => {
  const q = getQueue();
  if (!q.length) return;
  const {
    data: { user },
  } = await getCurrentUser();
  if (!user) return;

  for (const item of q) {
    if (item.store === "programs") {
      // Only staff can write to the shared programme library
      const isStaff = localStorage.getItem("fittrack_is_staff") === "true";
      if (!isStaff) {
        dequeue("programs");
        clearDirty("programs");
        continue;
      }
      const local = localStorage.getItem("fittrack_programs");
      if (local) {
        await savePrograms(JSON.parse(local));
      }
    } else if (item.store === "exercises") {
      // Only staff can write to the shared exercise library
      const isStaff = localStorage.getItem("fittrack_is_staff") === "true";
      if (!isStaff) {
        dequeue("exercises");
        clearDirty("exercises");
        continue;
      }
      const local = localStorage.getItem("fittrack_exercises");
      if (local) {
        await saveExercises(JSON.parse(local));
      }
    } else if (item.store === "history") {
      const local = localStorage.getItem("fittrack_history");
      if (local) {
        const allHistory = JSON.parse(local);
        // Push every local row to the cloud, not just the newest one.
        for (const w of allHistory) {
          const { error: _e } = await supabase.from("workout_history").upsert(
            {
              id: w.id,
              user_id: user.id,
              date: w.date,
              name: w.name ?? null,
              exercises: w.exercises ?? [],
              volume: w.volume ?? 0,
              reward: w.reward ?? null,
              duration: w.duration ?? null,
              data: w,
            },
            { onConflict: "id" },
          );
          if (_e) logError("flushRetryQueue.history", "workout_history", _e);
        }
      }
    } else if (item.store === "bodyweight") {
      const local = localStorage.getItem("fittrack_bodyweight");
      if (local) {
        const bw = JSON.parse(local);
        if (bw.length > 0) {
          const latest = bw[bw.length - 1];
          const { error: _be } = await supabase
            .from("bodyweight_history")
            .upsert(
              { user_id: user.id, ...latest },
              { onConflict: "user_id, date" },
            );
          if (_be)
            logError("flushRetryQueue.bodyweight", "bodyweight_history", _be);
        }
      }
    } else if (item.store === "macros") {
      const local = localStorage.getItem("fittrack_member_macros");
      if (local) {
        await saveMemberMacros(JSON.parse(local));
      }
    } else if (item.store === "macroLogs") {
      const local = localStorage.getItem("fittrack_macro_logs");
      if (local) {
        const logs = JSON.parse(local);
        for (const log of logs) {
          const { error: _me } = await supabase
            .from("macro_logs")
            .upsert(
              { ...log, member_id: user.id },
              { onConflict: "member_id, date" },
            );
          if (_me) logError("flushRetryQueue.macroLogs", "macro_logs", _me);
        }
      }
    } else if (item.store === "prs") {
      const local = localStorage.getItem("fittrack_prs");
      if (local) {
        const prs = JSON.parse(local);
        if (prs.length > 0) {
          // Sanitise: coerce weight/reps to numbers so a stray string like
          // "10/10" (each-side rep notation) can never hit the integer column.
          const clean = prs.map((p: any) => ({
            ...p,
            weight: Number(p.weight) || 0,
            reps: parseInt(String(p.reps)) || 0,
          }));
          safeLocalSet("fittrack_prs", JSON.stringify(clean)); // heal local copy
          const rows = clean.map((p: any) => ({
            id: p.id,
            user_id: user.id,
            exercise: p.exercise ?? p.exerciseId,
            weight: Number(p.weight) || 0,
            reps: Number(p.reps) || 0,
            date: p.date,
          }));
          const { error: _pe } = await supabase
            .from("personal_records")
            .upsert(rows, { onConflict: "user_id, exercise" });
          if (_pe) logError("flushRetryQueue.prs", "personal_records", _pe);
        }
      }
    } else if (item.store === "wowResults") {
      const local = localStorage.getItem("fittrack_wow_results");
      if (local) {
        const results = JSON.parse(local);
        if (results.length > 0) {
          const rows = results.map((r: any) => ({ ...r, member_id: user.id }));
          const { error: _we } = await supabase
            .from("wow_results")
            .upsert(rows, { onConflict: "wow_id, member_id" });
          if (_we) logError("flushRetryQueue.wowResults", "wow_results", _we);
        }
      }
    }
  }
};

// Register online retry
if (typeof window !== "undefined") {
  window.addEventListener("online", () => {
    flushRetryQueue();
  });
}

// Nutrition & Habits Data
export const GOAL_PATHS: Record<string, number[]> = {
  fat_loss: [
    1, 4, 2, 3, 6, 8, 9, 12, 10, 13, 14, 11, 17, 24, 22, 23, 26, 27, 28,
  ],
  performance: [1, 5, 7, 3, 8, 11, 15, 19, 20, 21, 24, 25, 23, 16, 28],
  health: [1, 2, 3, 4, 8, 5, 9, 12, 16, 14, 10, 18, 22, 23, 26, 27, 28],
};

export const getHabits = async () => {
  const { data } = await supabase
    .from("habits")
    .select("*")
    .order("sort_order", { ascending: true });
  if (data) {
    safeLocalSet("fittrack_habits_library", JSON.stringify(data));
    return data;
  }
  const local = localStorage.getItem("fittrack_habits_library");
  if (local) return JSON.parse(local);
  return [];
};

export const getMemberNutrition = () => {
  const local = localStorage.getItem("fittrack_member_nutrition");
  return local ? JSON.parse(local) : null;
};

export const saveMemberNutrition = async (nutrition: any) => {
  safeLocalSet("fittrack_member_nutrition", JSON.stringify(nutrition));
  const {
    data: { user },
  } = await getCurrentUser();
  if (user) {
    await supabase
      .from("member_nutrition")
      .upsert(
        { ...nutrition, member_id: user.id },
        { onConflict: "member_id" },
      );
  }
};

export const getMemberHabits = () => {
  const local = localStorage.getItem("fittrack_member_habits");
  return local ? JSON.parse(local) : [];
};

export const saveMemberHabits = async (habits: any[]) => {
  safeLocalSet("fittrack_member_habits", JSON.stringify(habits));
  const {
    data: { user },
  } = await getCurrentUser();
  if (user) {
    const { data: existing } = await supabase
      .from("member_habits")
      .select("id, habit_id")
      .eq("member_id", user.id);
    const payload = habits.map((h) => {
      const { id, habits: _habits, ...rest } = h;
      const item: any = { ...rest, member_id: user.id };
      if (existing) {
        const match = existing.find((e) => e.habit_id === item.habit_id);
        if (match) item.id = match.id;
      }
      if (
        !item.id &&
        id &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
          id,
        )
      ) {
        item.id = id;
      }
      return item;
    });
    const { data, error } = await supabase
      .from("member_habits")
      .upsert(payload)
      .select();
    if (data) {
      safeLocalSet("fittrack_member_habits", JSON.stringify(data));
      return data;
    }
    if (error) console.error("Error saving member habits:", error);
  }
  return habits;
};

export const getHabitCheckins = () => {
  const local = localStorage.getItem("fittrack_habit_checkins");
  return local ? JSON.parse(local) : [];
};

export const saveHabitCheckin = async (checkin: any) => {
  const checkins = getHabitCheckins();
  const date = checkin.date;
  const habitId = checkin.habit_id;
  const existingIdx = checkins.findIndex(
    (c: any) => c.date === date && c.habit_id === habitId,
  );
  if (existingIdx >= 0) {
    checkins[existingIdx] = checkin;
  } else {
    checkins.push(checkin);
  }
  safeLocalSet("fittrack_habit_checkins", JSON.stringify(checkins));
  const {
    data: { user },
  } = await getCurrentUser();
  if (user) {
    await supabase
      .from("habit_checkins")
      .upsert(
        { ...checkin, member_id: user.id },
        { onConflict: "member_id, habit_id, date" },
      );
  }
};

export const getMemberMeasurements = () => {
  const local = localStorage.getItem("fittrack_member_measurements");
  return local ? JSON.parse(local) : [];
};

export const saveMemberMeasurement = async (measurement: any) => {
  const measurements = getMemberMeasurements();
  const newMeasurement = {
    ...measurement,
    id: measurement.id || Date.now().toString(),
  };
  measurements.push(newMeasurement);
  safeLocalSet(
    "fittrack_member_measurements",
    JSON.stringify(measurements),
  );
  const {
    data: { user },
  } = await getCurrentUser();
  if (user) {
    await supabase
      .from("member_measurements")
      .upsert({ ...newMeasurement, member_id: user.id });
  }
  return measurements;
};

export const getMemberPhotos = () => {
  const local = localStorage.getItem("fittrack_member_photos");
  return local ? JSON.parse(local) : [];
};

export const saveMemberPhoto = async (photo: any) => {
  const photos = getMemberPhotos();
  const newPhoto = { ...photo, id: photo.id || Date.now().toString() };
  photos.push(newPhoto);
  safeLocalSet("fittrack_member_photos", JSON.stringify(photos));
  const {
    data: { user },
  } = await getCurrentUser();
  if (user) {
    await supabase
      .from("member_photos")
      .upsert({ ...newPhoto, member_id: user.id });
  }
  return photos;
};

export const deleteMemberPhoto = async (photo: any) => {
  const {
    data: { user },
  } = await getCurrentUser();
  if (!user) return { success: false };
  // remove the DB row (by id), scoped to the owner
  const { error } = await supabase
    .from("member_photos")
    .delete()
    .eq("id", photo.id)
    .eq("member_id", user.id);
  // also remove the file from the media bucket (best-effort)
  try {
    const marker = "/object/public/media/";
    const i = String(photo.url || "").indexOf(marker);
    if (i !== -1)
      await supabase.storage
        .from("media")
        .remove([decodeURIComponent(photo.url.slice(i + marker.length))]);
  } catch (_) {}
  // update local cache
  const local = getMemberPhotos().filter(
    (p: any) => String(p.id) !== String(photo.id),
  );
  safeLocalSet("fittrack_member_photos", JSON.stringify(local));
  if (error) logError("deleteMemberPhoto", "member_photos", error);
  return { success: !error, error };
};

export const seedMemberHabits = async (goal: string) => {
  const path = GOAL_PATHS[goal] || GOAL_PATHS.health;
  const habits = path.map((habitId, index) => ({
    habit_id: habitId,
    status: index === 0 ? "active" : "queued",
    position: index,
    started_at: index === 0 ? new Date().toISOString() : null,
  }));
  const savedHabits = await saveMemberHabits(habits);
  return savedHabits;
};

export const resetMemberNutrition = async () => {
  localStorage.removeItem("fittrack_member_nutrition");
  localStorage.removeItem("fittrack_member_habits");
  localStorage.removeItem("fittrack_habit_checkins");
  localStorage.removeItem("fittrack_member_macros");
  localStorage.removeItem("fittrack_macro_logs");
  const {
    data: { user },
  } = await getCurrentUser();
  if (user) {
    await Promise.all([
      supabase.from("member_nutrition").delete().eq("member_id", user.id),
      supabase.from("member_habits").delete().eq("member_id", user.id),
      supabase.from("habit_checkins").delete().eq("member_id", user.id),
      supabase.from("member_macros").delete().eq("member_id", user.id),
      supabase.from("macro_logs").delete().eq("member_id", user.id),
    ]);
  }
};

export const getMemberMacros = () => {
  const local = localStorage.getItem("fittrack_member_macros");
  return local ? JSON.parse(local) : null;
};

export const saveMemberMacros = async (
  macros: any,
): Promise<{ success: boolean; error?: any }> => {
  safeLocalSet("fittrack_member_macros", JSON.stringify(macros));
  markDirty("macros");
  setSyncStatus("saving");
  try {
    const {
      data: { user },
    } = await getCurrentUser();
    if (user) {
      const { error } = await supabase
        .from("member_macros")
        .upsert({ ...macros, member_id: user.id }, { onConflict: "member_id" });
      if (error) {
        logError("saveMemberMacros", "member_macros", error);
        enqueue("macros");
        setSyncStatus("error");
        return { success: false, error };
      }
    }
    clearDirty("macros");
    dequeue("macros");
    setSyncStatus("saved");
    return { success: true };
  } catch (e) {
    logError("saveMemberMacros", "member_macros", e);
    enqueue("macros");
    setSyncStatus("error");
    return { success: false, error: e };
  }
};

export const getMacroLogs = () => {
  const local = localStorage.getItem("fittrack_macro_logs");
  return local ? JSON.parse(local) : [];
};

export const saveMacroLog = async (
  log: any,
): Promise<{ success: boolean; error?: any }> => {
  const logs = getMacroLogs();
  const date = log.date;
  const existingIdx = logs.findIndex((l: any) => l.date === date);
  if (existingIdx >= 0) logs[existingIdx] = log;
  else logs.push(log);

  safeLocalSet("fittrack_macro_logs", JSON.stringify(logs));
  markDirty("macroLogs");
  setSyncStatus("saving");
  try {
    const {
      data: { user },
    } = await getCurrentUser();
    if (user) {
      const { error } = await supabase
        .from("macro_logs")
        .upsert(
          { ...log, member_id: user.id },
          { onConflict: "member_id, date" },
        );
      if (error) {
        logError("saveMacroLog", "macro_logs", error);
        enqueue("macroLogs");
        setSyncStatus("error");
        return { success: false, error };
      }
    }
    clearDirty("macroLogs");
    dequeue("macroLogs");
    setSyncStatus("saved");
    return { success: true };
  } catch (e) {
    logError("saveMacroLog", "macro_logs", e);
    enqueue("macroLogs");
    setSyncStatus("error");
    return { success: false, error: e };
  }
};

export const defaultExercises = [
  {
    id: "bench",
    name: "Bench Press",
    category: "Strength",
    muscle: "Chest",
    equipment: "Barbell",
    difficulty: "Intermediate",
    videoUrl: "https://player.vimeo.com/video/147173661",
    movementType: "Push",
    trackingType: ["Weight & Reps"],
  },
  {
    id: "squat",
    name: "Squat",
    category: "Strength",
    muscle: "Legs",
    equipment: "Barbell",
    difficulty: "Advanced",
    videoUrl: "https://player.vimeo.com/video/147173661",
    movementType: "Knee",
    trackingType: ["Weight & Reps"],
  },
  {
    id: "deadlift",
    name: "Deadlift",
    category: "Strength",
    muscle: "Back",
    equipment: "Barbell",
    difficulty: "Advanced",
    videoUrl: "https://player.vimeo.com/video/147173661",
    movementType: "Hip",
    trackingType: ["Weight & Reps"],
  },
  {
    id: "pullup",
    name: "Pull-up",
    category: "Strength",
    muscle: "Back",
    equipment: "Bodyweight",
    difficulty: "Intermediate",
    videoUrl: "https://player.vimeo.com/video/147173661",
    movementType: "Pull",
    trackingType: ["Weight & Reps"],
  },
  {
    id: "pushup",
    name: "Push-up",
    category: "Strength",
    muscle: "Chest",
    equipment: "Bodyweight",
    difficulty: "Beginner",
    videoUrl: "https://player.vimeo.com/video/147173661",
    movementType: "Push",
    trackingType: ["Weight & Reps"],
  },
  {
    id: "curl",
    name: "Dumbbell Curl",
    category: "Strength",
    muscle: "Biceps",
    equipment: "Dumbbell",
    difficulty: "Beginner",
    videoUrl: "https://player.vimeo.com/video/147173661",
    movementType: "Accessory",
    trackingType: ["Weight & Reps"],
  },
  {
    id: "legpress",
    name: "Leg Press",
    category: "Strength",
    muscle: "Legs",
    equipment: "Machine",
    difficulty: "Beginner",
    videoUrl: "https://player.vimeo.com/video/147173661",
    movementType: "Knee",
    trackingType: ["Weight & Reps"],
  },
  {
    id: "ohp",
    name: "Overhead Press",
    category: "Strength",
    muscle: "Shoulders",
    equipment: "Barbell",
    difficulty: "Intermediate",
    videoUrl: "https://player.vimeo.com/video/147173661",
    movementType: "Push",
    trackingType: ["Weight & Reps"],
  },
  {
    id: "treadmill",
    name: "Treadmill Run",
    category: "Cardio",
    muscle: "Full Body",
    equipment: "Machine",
    difficulty: "Beginner",
    videoUrl: "",
    movementType: "Conditioning",
    trackingType: ["Distance & Time", "Calories"],
  },
  {
    id: "stretching",
    name: "Dynamic Stretching",
    category: "Mobility",
    muscle: "Full Body",
    equipment: "Bodyweight",
    difficulty: "Beginner",
    videoUrl: "",
    movementType: "Warm Up",
    trackingType: ["Time Only"],
  },
  {
    id: "glutebridge",
    name: "Glute Bridge",
    category: "Activation",
    muscle: "Legs",
    equipment: "Bodyweight",
    difficulty: "Beginner",
    videoUrl: "",
    movementType: "Fire Up",
    trackingType: ["Weight & Reps"],
  },
];

export const defaultPrograms = [
  {
    id: "t1",
    name: "Full Body Basics",
    description:
      "Perfect starting point for beginners focusing on compound movements.",
    exercises: [
      { name: "squat", sets: 3, reps: 10, weight: 0 },
      { name: "bench", sets: 3, reps: 10, weight: 0 },
      { name: "deadlift", sets: 1, reps: 5, weight: 0 },
    ],
  },
  {
    id: "t2",
    name: "Upper Body Power",
    description: "Focus on chest, back, and arms for upper body strength.",
    exercises: [
      { name: "bench", sets: 4, reps: 8, weight: 0 },
      { name: "pullup", sets: 3, reps: 8, weight: 0 },
    ],
  },
  {
    id: "t3",
    name: "Leg Day Crusher",
    description: "High volume lower body workout.",
    exercises: [
      { name: "squat", sets: 4, reps: 8, weight: 0 },
      { name: "deadlift", sets: 3, reps: 8, weight: 0 },
    ],
  },
];

export const getExercises = () => {
  const stored = localStorage.getItem("fittrack_exercises");
  if (stored) return JSON.parse(stored);
  return defaultExercises; // fallback so the app isn't blank before the first sync
};

export const getExerciseEnrichment = async () => {
  const { data } = await supabase.from("exercise_enrichment").select("*");
  const map: Record<string, any> = {};
  (data || []).forEach((r: any) => {
    map[String(r.exercise_id)] = r;
  });
  return map;
};

export const saveExercises = async (
  exercises: any[],
): Promise<{ success: boolean; error?: any }> => {
  safeLocalSet("fittrack_exercises", JSON.stringify(exercises));
  markDirty("exercises");
  setSyncStatus("saving");
  try {
    const {
      data: { user },
    } = await getCurrentUser();
    if (user) {
      if (exercises.length > 0) {
        // Whitelist fields to the columns that actually exist on the `exercises` table.
        const { buildSafeExerciseRow } =
          await import("@/lib/exercisePersistence");
        const safeExercises = exercises.map((e) =>
          buildSafeExerciseRow(e, user.id),
        );
        const { error } = await supabase
          .from("exercises")
          .upsert(safeExercises);
        if (error) {
          console.error("saveExercises upsert error:", error);
          logError("saveExercises", "exercises", error);
          enqueue("exercises");
          setSyncStatus("error");
          return { success: false, error };
        }
      }
      clearDirty("exercises");
      dequeue("exercises");
      setSyncStatus("saved");
      return { success: true };
    }
    setSyncStatus("saved");
    return { success: true };
  } catch (err) {
    console.error("saveExercises exception:", err);
    logError("saveExercises", "exercises", err);
    enqueue("exercises");
    setSyncStatus("error");
    return { success: false, error: err };
  }
};

export const getPrograms = () => {
  const stored = localStorage.getItem("fittrack_programs");
  if (stored) return JSON.parse(stored);
  return defaultPrograms;
};

export const savePrograms = async (
  programs: any[],
): Promise<{ success: boolean; error?: any }> => {
  safeLocalSet("fittrack_programs", JSON.stringify(programs));
  markDirty("programs");
  setSyncStatus("saving");
  try {
    const {
      data: { user },
    } = await getCurrentUser();
    if (user) {
      if (programs.length > 0) {
        // Whitelist fields to the columns that actually exist on the `programs` table.
        const safePrograms = programs.map((p) => {
          const w: any = {
            id: p.id,
            name: p.name,
            user_id: user.id,
          };
          if (p.description !== undefined) w.description = p.description;
          if (p.stream !== undefined) w.stream = p.stream;
          if (p.type !== undefined) w.type = p.type;
          if (p.weeks !== undefined) w.weeks = p.weeks;
          if (p.days !== undefined) w.days = p.days;
          if (p.workouts !== undefined) w.workouts = p.workouts;
          if (p.weekNotes !== undefined) w.weekNotes = p.weekNotes;
          // Plan-gating: programme-level mode + structure. (Per-session plans/
          // planOrder ride inside the workouts jsonb above.)
          if (p.gatingMode !== undefined) w.gatingMode = p.gatingMode;
          if (p.planStructure !== undefined) w.planStructure = p.planStructure;
          return w;
        });
        let { error } = await supabase
          .from("programs")
          .upsert(safePrograms, { onConflict: "id" });

        // Fallback: the full upsert failed — almost always because the plan-gating
        // columns (gatingMode/planStructure) don't exist yet. CRITICAL: retry WITHOUT
        // those two columns but KEEP `workouts` and every core field, so the sessions
        // are NEVER dropped from the row. Only the two plan-gating values get stashed
        // in user_settings (they're tiny), to be restored after the migration. We do
        // NOT fall back to a minimal {id,name,user_id} upsert — that NULLs the
        // workouts column on an existing row (this caused the Block 3 data loss).
        if (error) {
          console.warn(
            "Programs upsert failed; retrying without plan-gating columns (workouts preserved):",
            error.message,
          );
          const retryPrograms = safePrograms.map((p) => {
            const { gatingMode, planStructure, ...rest } = p;
            return rest; // keeps id, name, user_id, workouts, stream, weeks, …
          });
          const retryRes = await supabase
            .from("programs")
            .upsert(retryPrograms, { onConflict: "id" });
          if (!retryRes.error) {
            for (const p of safePrograms) {
              if (p.gatingMode === undefined && p.planStructure === undefined) continue;
              await supabase.from("user_settings").upsert(
                {
                  user_id: user.id,
                  key: `prog_extras_${p.id}`,
                  value: JSON.stringify({
                    gatingMode: p.gatingMode,
                    planStructure: p.planStructure,
                    // keep workouts here too as a belt-and-braces recovery copy
                    workouts: p.workouts,
                  }),
                },
                { onConflict: "user_id, key" },
              );
            }
            error = null;
          } else {
            // Retry ALSO failed — do NOT wipe the DB row. Keep localStorage as the
            // source of truth and surface a loud error so the coach knows.
            error = retryRes.error;
            console.error("Programs retry upsert failed — NOT overwriting the row:", error);
            logError("savePrograms.retry", "programs", error);
          }
        }

        if (!error) {
          clearDirty("programs");
          dequeue("programs");
          setSyncStatus("saved");
          return { success: true };
        }

        console.error("savePrograms error:", error);
        logError("savePrograms", "programs", error);
        enqueue("programs");
        setSyncStatus("error");
        return { success: false, error };
      } else {
        clearDirty("programs");
        dequeue("programs");
        setSyncStatus("saved");
        return { success: true };
      }
    }
    setSyncStatus("saved");
    return { success: true };
  } catch (err) {
    console.error("savePrograms exception:", err);
    logError("savePrograms", "programs", err);
    enqueue("programs");
    setSyncStatus("error");
    return { success: false, error: err };
  }
};

export const deleteProgramRow = async (
  id: string,
): Promise<{ success: boolean; error?: any }> => {
  const {
    data: { user },
  } = await getCurrentUser();
  if (!user) return { success: false, error: "not-authenticated" };
  const { error } = await supabase
    .from("programs")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);
  if (error) {
    console.error("deleteProgramRow failed", error);
    logError("deleteProgramRow", "programs", error);
  }
  return { success: !error, error };
};

export const getActiveProgram = () => {
  const stored = localStorage.getItem("fittrack_active_program");
  return stored ? JSON.parse(stored) : null;
};

export const saveActiveProgram = async (
  activeProgram: any,
): Promise<{ success: boolean; error?: any }> => {
  if (activeProgram)
    safeLocalSet(
      "fittrack_active_program",
      JSON.stringify(activeProgram),
    );
  else localStorage.removeItem("fittrack_active_program");
  try {
    const {
      data: { user },
    } = await getCurrentUser();
    if (user && activeProgram) {
      await supabase.from("user_settings").upsert(
        {
          user_id: user.id,
          key: "active_program",
          value: JSON.stringify(activeProgram),
        },
        { onConflict: "user_id, key" },
      );
    }
    return { success: true };
  } catch (e) {
    return { success: false, error: e };
  }
};

export const getPreferredDays = () => {
  const stored = localStorage.getItem("fittrack_preferred_days");
  return stored ? parseInt(stored, 10) : 3;
};

export const savePreferredDays = async (
  days: number,
): Promise<{ success: boolean; error?: any }> => {
  safeLocalSet("fittrack_preferred_days", days.toString());
  try {
    const {
      data: { user },
    } = await getCurrentUser();
    if (user) {
      await supabase
        .from("user_settings")
        .upsert(
          { user_id: user.id, key: "preferred_days", value: days.toString() },
          { onConflict: "user_id, key" },
        );
    }
    return { success: true };
  } catch (e) {
    return { success: false, error: e };
  }
};

export const getWorkoutHistory = () => {
  const stored = localStorage.getItem("fittrack_history");
  return stored ? JSON.parse(stored) : [];
};

// Guard against a network/auth call that never settles (the classic "stuck on
// Saving…" — the workout is already saved locally, we just can't let the cloud
// sync hang the UI forever). On timeout it rejects, the catch enqueues a retry.
const withTimeout = <T>(p: PromiseLike<T>, ms = 15000): Promise<T> =>
  Promise.race([
    Promise.resolve(p),
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error("sync-timeout")), ms),
    ),
  ]);

export const saveWorkoutToHistory = async (
  workout: any,
): Promise<{ success: boolean; error?: any; workout?: any }> => {
  const history = getWorkoutHistory();
  const newWorkout = {
    ...workout,
    date: workout.date || new Date().toISOString(),
    id: workout.id || Date.now().toString(),
  };
  // dedupe: don't add if same id already exists
  if (!history.find((h: any) => h.id === newWorkout.id)) {
    history.unshift(newWorkout);
    // Cache only the most-recent slice locally — the full history lives in the DB
    // and re-syncs. Caching the whole lot overflows localStorage over time (which
    // was starving other writes like fittrack_programs).
    safeLocalSet("fittrack_history", JSON.stringify(history.slice(0, 400)));
    markDirty("history");
  }
  setSyncStatus("saving");
  try {
    // Use getSession() (reads the stored session, no network) rather than
    // getUser() (a network call that can deadlock in PWAs and hang the save).
    const {
      data: { session },
    } = await withTimeout(supabase.auth.getSession());
    const user = session?.user;
    if (!user) {
      logError("saveWorkoutToHistory", "workout_history", {
        message: "not-authenticated",
      });
      enqueue("history");
      setSyncStatus("error");
      return {
        success: false,
        error: "not-authenticated",
        workout: newWorkout,
      };
    }
    // Write top-level columns (matching the existing table shape) AND keep data in sync.
    const { data: rows, error } = await withTimeout(
      supabase
        .from("workout_history")
        .upsert(
          {
            id: newWorkout.id,
            user_id: user.id,
            date: newWorkout.date,
            name: newWorkout.name ?? null,
            exercises: newWorkout.exercises ?? [],
            volume: newWorkout.volume ?? 0,
            reward: newWorkout.reward ?? null,
            duration: newWorkout.duration ?? null,
            type: newWorkout.type ?? "strength",
            data: newWorkout,
          },
          { onConflict: "id" },
        )
        .select(),
    );

    if (error) {
      logError("saveWorkoutToHistory", "workout_history", error);
      enqueue("history");
      setSyncStatus("error");
      return { success: false, error, workout: newWorkout };
    }
    if (!rows || rows.length === 0) {
      // Upsert returned nothing → RLS/policy silently dropped it
      logError("saveWorkoutToHistory", "workout_history", {
        message: "no-row-persisted (check RLS insert/update policy)",
      });
      enqueue("history");
      setSyncStatus("error");
      return {
        success: false,
        error: "no-row-persisted (check RLS insert/update policy)",
        workout: newWorkout,
      };
    }
    clearDirty("history");
    dequeue("history");
    setSyncStatus("saved");
    void import("./ergChallenge").then((m) =>
      m.syncWorkoutErgMetres(newWorkout).catch(() => {}),
    );
    return { success: true, workout: newWorkout };
  } catch (e) {
    logError("saveWorkoutToHistory", "workout_history", e);
    enqueue("history");
    setSyncStatus("error");
    return { success: false, error: e, workout: newWorkout };
  }
};

export const getPersonalRecords = () => {
  try {
    return JSON.parse(localStorage.getItem("fittrack_prs") || "[]");
  } catch {
    return [];
  }
};

export const detectAndSavePBs = async (exercises: any[]) => {
  const prs = getPersonalRecords();
  const byName: Record<string, any> = {};
  prs.forEach((p: any) => {
    byName[p.exercise || p.exerciseId] = p;
  });
  const newPBs: any[] = [];

  for (const ex of exercises) {
    if (ex.isSection || !ex.name) continue;
    const sets = Array.isArray(ex.setsData) ? ex.setsData : [];
    const best = sets.reduce(
      (m: number, s: any) => Math.max(m, Number(s.weight) || 0),
      0,
    );
    if (best <= 0) continue; // skip bodyweight/cardio/no-weight
    const bestSet = sets
      .filter((s: any) => (Number(s.weight) || 0) === best)
      .sort(
        (a: any, b: any) => (Number(b.reps) || 0) - (Number(a.reps) || 0),
      )[0];
    const prev = byName[ex.name];
    if (!prev || best > Number(prev.weight) || 0) {
      const rec = {
        id: Date.now().toString() + Math.random().toString(36).slice(2, 6),
        exercise: ex.name,
        weight: Number(best) || 0,
        reps: parseInt(String(bestSet?.reps)) || 0,
        date: new Date().toISOString().split("T")[0],
      };
      byName[ex.name] = rec;
      newPBs.push(rec);
    }
  }

  if (newPBs.length === 0) return [];

  const merged = Object.values(byName);
  safeLocalSet("fittrack_prs", JSON.stringify(merged));
  markDirty("prs");
  try {
    const {
      data: { session },
    } = await withTimeout(supabase.auth.getSession());
    const user = session?.user;
    if (user) {
      const rows = newPBs.map((p: any) => ({
            id: p.id,
            user_id: user.id,
            exercise: p.exercise ?? p.exerciseId,
            weight: Number(p.weight) || 0,
            reps: Number(p.reps) || 0,
            date: p.date,
          }));
      const { error } = await withTimeout(
        supabase
          .from("personal_records")
          .upsert(rows, { onConflict: "user_id, exercise" }),
      );
      if (error) {
        logError("detectAndSavePBs", "personal_records", error);
        enqueue("prs");
      } else {
        clearDirty("prs");
        dequeue("prs");
      }
    } else {
      clearDirty("prs");
    }
  } catch {
    enqueue("prs");
  }
  return newPBs;
};

export const savePersonalRecord = (exerciseId: string, weight: number) => {
  const prs = getPersonalRecords();
  const date = new Date().toISOString().split("T")[0];
  const newPr = {
    id: Date.now().toString(),
    exercise: exerciseId,
    exerciseId,
    weight: Number(weight) || 0,
    reps: 0,
    date,
  }; // kept exerciseId for backwards compat in Progress.tsx
  prs.push(newPr);
  safeLocalSet("fittrack_prs", JSON.stringify(prs));
  markDirty("prs");
  supabase.auth
    .getUser()
    .then(({ data: { user } }) => {
      if (user) {
        supabase
          .from("personal_records")
          .upsert(
            // Only real table columns — `exerciseId` is a localStorage-only field
            // (kept for Progress.tsx) and isn't a column, so spreading newPr caused
            // PGRST204. Send the explicit DB shape.
            {
              id: newPr.id,
              user_id: user.id,
              exercise: newPr.exercise,
              weight: newPr.weight,
              reps: newPr.reps,
              date: newPr.date,
            },
            { onConflict: "user_id, exercise" },
          )
          .then(({ error }) => {
            if (error) enqueue("prs");
            else {
              clearDirty("prs");
              dequeue("prs");
            }
          });
      }
    })
    .catch(() => enqueue("prs"));
  return prs;
};

export const deletePersonalRecord = (id: string) => {
  let prs = getPersonalRecords();
  prs = prs.filter((pr: any) => pr.id !== id);
  safeLocalSet("fittrack_prs", JSON.stringify(prs));
  markDirty("prs"); // using dirty mechanism for deletions might be complex, simplified for now
  getCurrentUser().then(({ data: { user } }) => {
    if (user)
      supabase
        .from("personal_records")
        .delete()
        .eq("id", id)
        .eq("user_id", user.id)
        .then();
  });
  return prs;
};

export const getLastExerciseStats = (exerciseName: string) => {
  const history = getWorkoutHistory(); // newest first
  for (const workout of history) {
    const ex = workout.exercises?.find(
      (e: any) => String(e.name) === String(exerciseName),
    );
    if (!ex) continue;
    const sets = Array.isArray(ex.setsData) ? ex.setsData : [];
    const hasVal = sets.some(
      (s: any) =>
        (+s.weight || 0) > 0 ||
        (+s.reps || 0) > 0 ||
        (+s.distance || 0) > 0 ||
        (+s.calories || 0) > 0 ||
        (+s.timeMins || 0) > 0 ||
        (+s.timeSecs || 0) > 0,
    );
    if (!hasVal) continue;

    const top = (key: string) =>
      sets.reduce((m: number, s: any) => Math.max(m, +s[key] || 0), 0);
    const bestWeightSet =
      sets
        .filter((s: any) => (+s.weight || 0) > 0)
        .sort((a: any, b: any) => +b.weight - +a.weight)[0] || {};
    return {
      date: workout.date,
      trackingType: ex.trackingType || null,
      weight: +bestWeightSet.weight || 0,
      reps: +bestWeightSet.reps || 0,
      calories: top("calories"),
      distance: top("distance"),
      timeMins: top("timeMins"),
      timeSecs: top("timeSecs"),
      sets: sets.length,
    };
  }
  return null;
};

// All past logged sessions for an exercise (newest first), with each session's sets.
// `limit` caps how many sessions to return (default 3 for Past Lifts).
export const getExerciseHistory = (exerciseName: string, limit = 3) => {
  const history = getWorkoutHistory(); // newest first
  const out: {
    date: string;
    trackingType: any;
    sets: {
      weight: number;
      reps: number;
      distance: number;
      calories: number;
      timeMins: number;
      timeSecs: number;
    }[];
    top: { weight: number; reps: number };
  }[] = [];
  for (const workout of history) {
    const ex = workout.exercises?.find(
      (e: any) => String(e.name) === String(exerciseName),
    );
    if (!ex) continue;
    const raw = Array.isArray(ex.setsData) ? ex.setsData : [];
    let sets = raw
      .filter(
        (s: any) =>
          (s.weight || 0) > 0 ||
          (s.reps || 0) > 0 ||
          (s.distance || 0) > 0 ||
          (s.calories || 0) > 0 ||
          (s.timeMins || 0) > 0 ||
          (s.timeSecs || 0) > 0,
      )
      .map((s: any) => ({
        weight: s.weight || 0,
        reps: s.reps || 0,
        distance: s.distance || 0,
        calories: s.calories || 0,
        timeMins: s.timeMins || 0,
        timeSecs: s.timeSecs || 0,
      }));
    if (!sets.length && (ex.weight || 0) > 0)
      sets = [
        {
          weight: ex.weight,
          reps: ex.reps || 0,
          distance: 0,
          calories: 0,
          timeMins: 0,
          timeSecs: 0,
        },
      ];
    if (!sets.length) continue;
    const top = sets.reduce((a, b) => (b.weight > a.weight ? b : a));
    out.push({
      date: workout.date,
      trackingType: ex.trackingType || null,
      sets,
      top,
    });
    if (out.length >= limit) break;
  }
  // Drop sessions where no weight was actually logged (junk 0kg entries),
  // but keep bodyweight exercises that have never had a weighted session.
  const hasAnyWeighted = out.some((h) => h.top.weight > 0);
  return hasAnyWeighted ? out.filter((h) => h.top.weight > 0) : out;
};

export const getBodyweightHistory = () => {
  const stored = localStorage.getItem("fittrack_bodyweight");
  return stored ? JSON.parse(stored) : [];
};

export const saveBodyweight = async (
  data: any,
): Promise<{ success: boolean; error?: any; history?: any[] }> => {
  const history = getBodyweightHistory();
  const date = new Date().toISOString().split("T")[0];
  history.push({ date, ...data });
  safeLocalSet("fittrack_bodyweight", JSON.stringify(history));
  markDirty("bodyweight");
  setSyncStatus("saving");
  try {
    const {
      data: { user },
    } = await getCurrentUser();
    if (user) {
      const { error } = await supabase
        .from("bodyweight_history")
        .upsert(
          { user_id: user.id, date, ...data },
          { onConflict: "user_id, date" },
        );
      if (error) {
        logError("saveBodyweight", "bodyweight_history", error);
        enqueue("bodyweight");
        setSyncStatus("error");
        return { success: false, error, history };
      }
    }
    clearDirty("bodyweight");
    dequeue("bodyweight");
    setSyncStatus("saved");
    return { success: true, history };
  } catch (e) {
    logError("saveBodyweight", "bodyweight_history", e);
    enqueue("bodyweight");
    setSyncStatus("error");
    return { success: false, error: e, history };
  }
};

export const getEducationFolders = () => {
  const local = localStorage.getItem("fittrack_education_folders");
  return local ? JSON.parse(local) : [];
};

export const saveEducationFolders = (folders: any[]) => {
  safeLocalSet("fittrack_education_folders", JSON.stringify(folders));
  getCurrentUser().then(async ({ data: { user } }) => {
    if (user)
      await supabase
        .from("education_folders")
        .upsert(folders.map((f) => ({ ...f, user_id: user.id })));
  });
};

export const getVimeoToken = () => {
  return localStorage.getItem("fittrack_vimeo_token") || "";
};

export const saveVimeoToken = (token: string) => {
  safeLocalSet("fittrack_vimeo_token", token);
  getCurrentUser().then(({ data: { user } }) => {
    if (user) {
      supabase
        .from("user_settings")
        .upsert(
          { user_id: user.id, key: "vimeo_token", value: token },
          { onConflict: "user_id, key" },
        )
        .then();
    }
  });
};

export const getAnthropicKey = () => {
  return localStorage.getItem("fittrack_anthropic_key") || "";
};

export const saveAnthropicKey = (key: string) => {
  safeLocalSet("fittrack_anthropic_key", key);
  getCurrentUser().then(({ data: { user } }) => {
    if (user) {
      supabase
        .from("user_settings")
        .upsert(
          { user_id: user.id, key: "anthropic_key", value: key },
          { onConflict: "user_id, key" },
        )
        .then();
    }
  });
};

export const getCommunityPosts = () => {
  const local = localStorage.getItem("fittrack_community_posts");
  return local ? JSON.parse(local) : [];
};

export const saveCommunityPost = (post: any) => {
  const posts = getCommunityPosts();
  posts.unshift(post);
  safeLocalSet("fittrack_community_posts", JSON.stringify(posts));
  return posts;
};

export const getCommunityComments = () => {
  const local = localStorage.getItem("fittrack_community_comments");
  return local ? JSON.parse(local) : [];
};

export const saveCommunityComment = (comment: any) => {
  const comments = getCommunityComments();
  comments.push(comment);
  safeLocalSet("fittrack_community_comments", JSON.stringify(comments));
  return comments;
};

export const getCommunityFeed = () => {
  const history = getWorkoutHistory();
  const customPosts = getCommunityPosts();
  const mockFeed = [
    {
      id: "mock1",
      user: { name: "Sarah Connor", avatar: "SC" },
      date: new Date(Date.now() - 3600000).toISOString(),
      workoutName: "Leg Day Crusher",
      exercises: [
        { name: "squat", sets: 4, reps: 8, weight: 100 },
        { name: "deadlift", sets: 3, reps: 8, weight: 120 },
      ],
      volume: 6080,
      reward: {
        name: "Ambulance",
        emoji: "🚑",
        count: 1,
        displayName: "Ambulance",
      },
      likes: 12,
      comments: 3,
    },
  ];
  const historyPosts = history.map((w: any) => ({
    id: w.id,
    user: { name: "You", avatar: "ME" },
    date: w.date,
    workoutName: w.name,
    exercises: w.exercises,
    volume: w.volume,
    reward: w.reward,
    likes: 0,
    comments: 0,
  }));
  return [...customPosts, ...historyPosts, ...mockFeed].sort(
    (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
  );
};

export const getMembers = async () => {
  const { data } = await supabase.from("members").select("*").order("name");
  return data || [];
};

export const getMemberActivity = async (memberId: string) => {
  const { data } = await supabase
    .from("workout_history")
    .select("*")
    .eq("user_id", memberId)
    .order("date", { ascending: false });
  return (data || []).map((r: any) => r.data ?? r);
};

export const sendNotification = async (
  userId: string,
  title: string,
  message: string,
) => {
  await supabase
    .from("notifications")
    .insert({ user_id: userId, title, message, is_read: false });
};

export const migrateLocalToSupabase = async () => {
  const {
    data: { user },
  } = await getCurrentUser();
  if (!user) return;
};

export const getEducationVideos = () => {
  const local = localStorage.getItem("fittrack_education_videos");
  return local ? JSON.parse(local) : [];
};

export const saveEducationVideos = (videos: any[]) => {
  safeLocalSet("fittrack_education_videos", JSON.stringify(videos));
  getCurrentUser().then(async ({ data: { user } }) => {
    if (user)
      await supabase
        .from("education_videos")
        .upsert(videos.map((v) => ({ ...v, user_id: user.id })));
  });
};

export const getNotifications = async () => {
  const { data } = await supabase
    .from("notifications")
    .select("*")
    .order("created_at", { ascending: false });
  return data || [];
};

export const markNotificationRead = async (id: string) => {
  await supabase.from("notifications").update({ is_read: true }).eq("id", id);
};

export const syncFromSupabase = async () => {
  try {
    const {
      data: { user },
    } = await getCurrentUser();
    if (!user) return;

    // Flush any pending queued writes BEFORE syncing (push local → cloud first)
    await flushRetryQueue();

    // The exercise library and the full programmes list are SHARED reference data
    // (every member pulls the whole gym's set) and they grow over time, so re-pulling
    // them on every sync is the biggest DB-memory cost during a login rush. Gate them
    // behind a short freshness window: if we refreshed within REF_TTL and we already
    // hold a cache (and have no pending local edits), reuse the cache instead of
    // re-reading. New programmes/exercises still appear within REF_TTL. Staff edits
    // (isDirty) always bypass the gate so publishing is never delayed.
    const REF_TTL = 10 * 60 * 1000; // 10 minutes
    const refFresh = (() => {
      const t = Number(localStorage.getItem("fittrack_refdata_synced_at") || 0);
      return t > 0 && Date.now() - t < REF_TTL;
    })();
    // Only skip the re-pull when we hold a NON-EMPTY cache. An empty array ("[]")
    // is still a truthy string, so checking the key alone would wrongly skip and
    // leave the screen blank — we must confirm there's actually cached content.
    const hasCached = (key: string): boolean => {
      try {
        const arr = JSON.parse(localStorage.getItem(key) || "[]");
        return Array.isArray(arr) && arr.length > 0;
      } catch {
        return false;
      }
    };
    const skipExercises =
      refFresh && !isDirty("exercises") && hasCached("fittrack_exercises");
    const skipPrograms =
      refFresh && !isDirty("programs") && hasCached("fittrack_programs");

    // Use allSettled so one failing query (e.g. a missing table) can't wipe out everything else.
    const results = await Promise.allSettled([
      skipExercises
        ? Promise.resolve({ data: null })
        : supabase.from("exercises").select("*"),
      skipPrograms
        ? Promise.resolve({ data: null })
        : supabase.from("programs").select("*"),
      supabase.from("workout_history").select("*").eq("user_id", user.id),
      supabase.from("bodyweight_history").select("*").eq("user_id", user.id),
      supabase.from("personal_records").select("*").eq("user_id", user.id),
      supabase
        .from("member_nutrition")
        .select("*")
        .eq("member_id", user.id)
        .maybeSingle(),
      supabase.from("member_habits").select("*").eq("member_id", user.id),
      supabase.from("habit_checkins").select("*").eq("member_id", user.id),
      supabase.from("member_measurements").select("*").eq("member_id", user.id),
      supabase.from("member_photos").select("*").eq("member_id", user.id),
      supabase
        .from("habits")
        .select("*")
        .order("sort_order", { ascending: true }),
      supabase
        .from("member_macros")
        .select("*")
        .eq("member_id", user.id)
        .maybeSingle(),
      supabase.from("macro_logs").select("*").eq("member_id", user.id),
      supabase
        .from("workout_of_week")
        .select("*")
        .order("week_start", { ascending: false }),
      supabase.from("wow_results").select("*").eq("member_id", user.id),
      supabase.from("education_folders").select("*"),
      supabase.from("education_videos").select("*"),
    ]);
    const val = (i: number) =>
      results[i].status === "fulfilled"
        ? (results[i] as any).value
        : { data: null };
    const ex = val(0),
      prg = val(1),
      hist = val(2),
      bw = val(3),
      prs = val(4),
      nut = val(5),
      mhab = val(6),
      chk = val(7),
      meas = val(8),
      phot = val(9),
      habLib = val(10),
      mac = val(11),
      mlogs = val(12),
      wows = val(13),
      wowRes = val(14),
      eduFolders = val(15),
      eduVideos = val(16);

    let settings: any[] | null = null;
    try {
      const { data: settingsData } = await supabase
        .from("user_settings")
        .select("*")
        .eq("user_id", user.id);
      settings = settingsData;
    } catch {
      /* table may not exist */
    }

    // Guard: only overwrite local if store is NOT dirty (no pending unconfirmed writes)
    if (ex.data && ex.data.length > 0 && !isDirty("exercises")) {
      safeLocalSet(
        "fittrack_exercises",
        JSON.stringify(cleanExercises(ex.data)),
      );
    } else if (isDirty("exercises")) {
      // Only staff should re-push the shared exercise library.
      const isStaff = localStorage.getItem("fittrack_is_staff") === "true";
      if (isStaff) {
        const local = localStorage.getItem("fittrack_exercises");
        if (local) saveExercises(JSON.parse(local));
      } else {
        clearDirty("exercises");
        dequeue("exercises");
        if (ex.data && ex.data.length > 0) {
          safeLocalSet(
            "fittrack_exercises",
            JSON.stringify(cleanExercises(ex.data)),
          );
        }
      }
    }

    if (prg.data && prg.data.length > 0 && !isDirty("programs")) {
      let activePrg = prg.data;
      if (settings) {
        activePrg = activePrg.map((p: any) => {
          const extraSetting = settings.find(
            (s: any) => s.key === `prog_extras_${p.id}`,
          );
          let extraData: any = {};
          if (extraSetting) {
            try {
              extraData = JSON.parse(extraSetting.value);
            } catch (e) {}
          }
          // Overlay ONLY the DB row's non-null fields onto the stash. A healthy row
          // overrides everything (stash ignored); a row damaged by a failed-save
          // fallback (NULLed workouts/stream/etc.) keeps those fields from the stash
          // instead of being clobbered by NULL. This recovers programmes damaged
          // before this fix (e.g. Block 3's 40 sessions + gatingMode live in extras).
          const nonNull: any = {};
          for (const [k, v] of Object.entries(p)) {
            if (v !== null && v !== undefined) nonNull[k] = v;
          }
          return { ...extraData, ...nonNull };
        });
      }
      safeLocalSet("fittrack_programs", JSON.stringify(activePrg));
    } else if (isDirty("programs")) {
      // Only staff should re-push programmes to the shared library.
      // For members, just clear the dirty flag and load from cloud.
      const isStaff = localStorage.getItem("fittrack_is_staff") === "true";
      if (isStaff) {
        const local = localStorage.getItem("fittrack_programs");
        if (local) savePrograms(JSON.parse(local));
      } else {
        clearDirty("programs");
        dequeue("programs");
        if (prg.data && prg.data.length > 0) {
          safeLocalSet("fittrack_programs", JSON.stringify(prg.data));
        }
      }
    }

    // Mark reference data (exercises + programmes) as freshly synced so the next
    // sync within REF_TTL can reuse the cache instead of re-pulling them. Only
    // stamp when we actually fetched at least one of them this run.
    if (!skipExercises || !skipPrograms) {
      try {
        localStorage.setItem("fittrack_refdata_synced_at", String(Date.now()));
      } catch {
        /* ignore */
      }
    }

    if (hist.data && hist.data.length > 0) {
      const cloudRows = hist.data.map((r: any) => r.data ?? r);
      const localHistCount = JSON.parse(
        localStorage.getItem("fittrack_history") || "[]",
      ).length;
      // Repopulate from cloud when NOT dirty, OR whenever the local cache is empty
      // (e.g. it was evicted to free localStorage, or never synced on this device).
      // An empty local cache has no local-only rows to lose, so this is always safe
      // and it self-heals a blank Past Lifts screen.
      if (!isDirty("history") || localHistCount === 0) {
        // Not dirty → cloud is source of truth, but still merge to preserve any local-only rows
        const localRows = JSON.parse(
          localStorage.getItem("fittrack_history") || "[]",
        );
        const byId = new Map<string, any>();
        // Cloud rows take priority
        cloudRows.forEach((r: any) => byId.set(String(r.id), r));
        // Local-only rows (not in cloud) are preserved and re-enqueued for push
        const localOnly: any[] = [];
        localRows.forEach((r: any) => {
          if (!byId.has(String(r.id))) {
            byId.set(String(r.id), r);
            localOnly.push(r);
          }
        });
        if (localOnly.length > 0) enqueue("history");
        // Cache only the most-recent 400 locally (the full history stays in the DB)
        // so a large history can't fill localStorage and starve other writes.
        const merged = Array.from(byId.values())
          .sort((a: any, b: any) => String(b.date || "").localeCompare(String(a.date || "")))
          .slice(0, 400);
        safeLocalSet("fittrack_history", JSON.stringify(merged));
      }
      // If dirty, the flushRetryQueue above already pushed everything; don't overwrite local.
    }

    if (bw.data && bw.data.length > 0 && !isDirty("bodyweight")) {
      safeLocalSet("fittrack_bodyweight", JSON.stringify(bw.data));
    }

    if (prs.data && prs.data.length > 0 && !isDirty("prs"))
      safeLocalSet("fittrack_prs", JSON.stringify(prs.data));
    else if (isDirty("prs")) {
      const local = localStorage.getItem("fittrack_prs");
      if (local) {
        const prsData = JSON.parse(local);
        // Map to real table columns only — drop localStorage-only `exerciseId`
        // (not a column → PGRST204 on sync).
        const rows = prsData.map((p: any) => ({
          id: p.id,
          user_id: user.id,
          exercise: p.exercise ?? p.exerciseId,
          weight: Number(p.weight) || 0,
          reps: Number(p.reps) || 0,
          date: p.date,
        }));
        supabase
          .from("personal_records")
          .upsert(rows, { onConflict: "user_id, exercise" })
          .then();
      }
    }

    if (wows.data)
      safeLocalSet("fittrack_wows", JSON.stringify(wows.data));
    if (wowRes.data && !isDirty("wowResults"))
      safeLocalSet("fittrack_wow_results", JSON.stringify(wowRes.data));
    if (nut.data)
      safeLocalSet(
        "fittrack_member_nutrition",
        JSON.stringify(nut.data),
      );
    if (mhab.data && mhab.data.length > 0)
      safeLocalSet("fittrack_member_habits", JSON.stringify(mhab.data));
    if (chk.data && chk.data.length > 0)
      safeLocalSet("fittrack_habit_checkins", JSON.stringify(chk.data));
    if (meas.data && meas.data.length > 0)
      safeLocalSet(
        "fittrack_member_measurements",
        JSON.stringify(meas.data),
      );
    if (phot.data && phot.data.length > 0)
      safeLocalSet("fittrack_member_photos", JSON.stringify(phot.data));
    if (habLib.data && habLib.data.length > 0)
      safeLocalSet(
        "fittrack_habits_library",
        JSON.stringify(habLib.data),
      );
    if (mac.data && !isDirty("macros"))
      safeLocalSet("fittrack_member_macros", JSON.stringify(mac.data));
    else if (isDirty("macros")) {
      const local = localStorage.getItem("fittrack_member_macros");
      if (local) saveMemberMacros(JSON.parse(local));
    }
    if (mlogs.data && mlogs.data.length > 0 && !isDirty("macroLogs"))
      safeLocalSet("fittrack_macro_logs", JSON.stringify(mlogs.data));
    else if (isDirty("macroLogs")) {
      const local = localStorage.getItem("fittrack_macro_logs");
      if (local) {
        const logs = JSON.parse(local);
        for (const log of logs) saveMacroLog(log);
      }
    }

    if (eduFolders.data && eduFolders.data.length > 0)
      safeLocalSet(
        "fittrack_education_folders",
        JSON.stringify(eduFolders.data),
      );
    if (eduVideos.data && eduVideos.data.length > 0)
      safeLocalSet(
        "fittrack_education_videos",
        JSON.stringify(eduVideos.data),
      );

    if (settings) {
      const active = settings.find((s) => s.key === "active_program");
      if (active) safeLocalSet("fittrack_active_program", active.value);

      const prefDays = settings.find((s) => s.key === "preferred_days");
      if (prefDays)
        safeLocalSet("fittrack_preferred_days", prefDays.value);
    }

    window.dispatchEvent(new Event("fittrack_synced"));
  } catch (e) {
    console.error("syncFromSupabase error:", e);
    window.dispatchEvent(new Event("fittrack_synced"));
  }
};

export const syncProfile = async () => {
  const {
    data: { user },
  } = await getCurrentUser();
  if (user) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .single();
    if (profile)
      safeLocalSet("fittrack_profile", JSON.stringify(profile));
  }
};

// ── Workout of the Week (WOW) ──────────────────────────────────────────────

export const getWorkoutsOfWeek = async () => {
  const { data } = await supabase
    .from("workout_of_week")
    .select("*")
    .order("week_start", { ascending: false });
  if (data) {
    safeLocalSet("fittrack_wows", JSON.stringify(data));
    return data;
  }
  const local = localStorage.getItem("fittrack_wows");
  return local ? JSON.parse(local) : [];
};

export const saveWorkoutOfWeek = async (
  wow: any,
): Promise<{ success: boolean; error?: any }> => {
  try {
    const { error } = await supabase.from("workout_of_week").upsert(wow);
    if (error) return { success: false, error };
    return { success: true };
  } catch (e) {
    return { success: false, error: e };
  }
};

export const getWowResults = async (wowId: string) => {
  const { data } = await supabase
    .from("wow_results")
    .select("*")
    .eq("wow_id", wowId);
  return data || [];
};

export const saveWowResult = async (
  result: any,
): Promise<{ success: boolean; error?: any }> => {
  const localResults = JSON.parse(
    localStorage.getItem("fittrack_wow_results") || "[]",
  );
  const existingIdx = localResults.findIndex(
    (r: any) => r.wow_id === result.wow_id,
  );
  if (existingIdx >= 0) {
    localResults[existingIdx] = result;
  } else {
    localResults.push(result);
  }
  safeLocalSet("fittrack_wow_results", JSON.stringify(localResults));
  markDirty("wowResults");
  setSyncStatus("saving");

  try {
    const {
      data: { user },
    } = await getCurrentUser();
    if (user) {
      const { error } = await supabase
        .from("wow_results")
        .upsert(
          { ...result, member_id: user.id },
          { onConflict: "wow_id, member_id" },
        );
      if (error) {
        enqueue("wowResults");
        setSyncStatus("error");
        return { success: false, error };
      }
    }
    clearDirty("wowResults");
    dequeue("wowResults");
    setSyncStatus("saved");
    return { success: true };
  } catch (e) {
    enqueue("wowResults");
    setSyncStatus("error");
    return { success: false, error: e };
  }
};

// ── Attendance & Retention ─────────────────────────────────────────────────

const normEmail = (e: string) => e.toLowerCase().trim();

// Canonicalise an email for matching: lowercase, trim, and treat googlemail.com
// as gmail.com (the GymOS webhook stores it that way). Keeps membership matching
// resilient to harmless address differences.
const canonEmail = (e: any): string => {
  let s = String(e || "").trim().toLowerCase();
  if (s.endsWith("@googlemail.com")) s = s.replace(/@googlemail\.com$/, "@gmail.com");
  return s;
};

// All emails that belong to the logged-in member: their login email plus any
// staff-linked alias emails (member_emails). This is why a member whose app
// login differs from the email GymOS holds still resolves to their membership —
// staff link the GymOS email as an alias and it matches here.
const myMemberEmails = async (user: any): Promise<string[]> => {
  const set = new Set<string>();
  if (user?.email) set.add(canonEmail(user.email));
  try {
    const { data: al } = await supabase
      .from("member_emails")
      .select("email")
      .eq("user_id", user.id);
    for (const a of al || []) if (a?.email) set.add(canonEmail(a.email));
  } catch {
    /* alias lookup failed — fall back to login email only */
  }
  return [...set].filter(Boolean);
};

// Build a PostgREST `.or(...)` expression matching gym_members.email against any
// of the member's emails (case-insensitive). Emails contain no %/_ wildcards.
const emailOrExpr = (emails: string[]): string =>
  emails.map((e) => `email.ilike.${e}`).join(",");

// Get the current member's gym_members row — matched by email (Quoox/GymOS webhook
// writes rows keyed on GymOS id + email, never sets member_id to the FitTrack auth id).
// Matches the login email OR any linked alias email.
export const getMyGymMember = async () => {
  const {
    data: { user },
  } = await getCurrentUser();
  if (!user?.email) return null;
  const emails = await myMemberEmails(user);
  if (!emails.length) return null;
  const { data: rows } = await supabase
    .from("gym_members")
    .select("*")
    .or(emailOrExpr(emails));
  if (!rows?.length) return null;
  // Prefer active, then paused, then the most recently ended row
  return (
    rows.find((r: any) => r.status === "active") ??
    rows.find((r: any) => r.status === "paused") ??
    rows.sort(
      (a: any, b: any) =>
        new Date(b.ended_on || 0).getTime() -
        new Date(a.ended_on || 0).getTime(),
    )[0]
  );
};

// ── Membership Sync (staff import) ─────────────────────────────────────────
// Moved to src/lib/membershipImport.ts (inserts new roster rows on import).
export { importMemberships, type ImportResults } from "./membershipImport";

// ── At-Risk Reports ────────────────────────────────────────────────────────

export const getMemberFlags = async () => {
  const { data, error } = await supabase
    .from("member_flags")
    .select("*, gym_members(*)")
    .order("computed_at", { ascending: false });
  if (error) return [];
  return data || [];
};

export const getFlagRules = async () => {
  const { data, error } = await supabase
    .from("flag_rules")
    .select("*")
    .order("product");
  if (error) return [];
  return data || [];
};

export const saveFlagRule = async (rule: any) => {
  const { error } = await supabase.from("flag_rules").upsert(
    {
      ...rule,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "product" },
  );
  return { success: !error, error };
};

export const recomputeFlags = async () => {
  const { error } = await supabase.rpc("compute_member_flags");
  return { success: !error, error };
};

export const overrideFlag = async (flagId: string, note: string) => {
  const { error } = await supabase
    .from("member_flags")
    .update({ status: "overridden", override_note: note })
    .eq("id", flagId);
  return { success: !error, error };
};

// ── Membership Access Gate ─────────────────────────────────────────────────

export const getMembershipAccess = async (): Promise<{
  allowed: boolean;
  reason: string;
}> => {
  // Staff always in
  if (localStorage.getItem("fittrack_is_staff") === "true")
    return { allowed: true, reason: "staff" };

  const {
    data: { user },
  } = await getCurrentUser();
  if (!user?.email) return { allowed: true, reason: "no-user" }; // fail-open

  const email = user.email.toLowerCase();
  // Login email + any linked alias emails, so a member whose app login differs
  // from the email GymOS holds still resolves to their real membership.
  const emails = await myMemberEmails(user);
  const orExpr = emailOrExpr(emails.length ? emails : [email]);

  // Online coaching clients (and any staff account) keep app access regardless of gym
  // membership status — they may have no gym membership, or a lapsed one, but still train
  // online with us. This must run BEFORE the gym_members status checks so the new
  // inactive / end-date logic can never lock a paying online client out.
  try {
    const { data: meRows } = await supabase
      .from("members")
      .select("online_client")
      .or(orExpr)
      .limit(1);
    if (meRows?.[0]?.online_client) return { allowed: true, reason: "online-client" };
  } catch {
    /* members lookup failed — fall through to membership checks (fail-open elsewhere) */
  }

  const { data: rows, error } = await supabase
    .from("gym_members")
    .select("status, ended_on, end_date, manual_inactive_at")
    .or(orExpr);

  if (error) return { allowed: true, reason: "lookup-error" }; // fail-open on error
  if (!rows || rows.length === 0) return { allowed: true, reason: "unmatched" }; // not synced yet → allow

  const GRACE_MS = 7 * 24 * 60 * 60 * 1000;
  const today = new Date().toISOString().slice(0, 10);

  // Manual "has left" flag wins over Quoox status (Quoox may be stale / still 'active').
  // If a coach has marked them inactive by hand, access runs on a 7-day grace from that
  // moment and then cuts — regardless of what the roster status says.
  const manualInactive = rows.reduce((max: number, r: any) => {
    const t = r.manual_inactive_at ? new Date(r.manual_inactive_at).getTime() : 0;
    return t > max ? t : max;
  }, 0);
  if (manualInactive) {
    return Date.now() - manualInactive < GRACE_MS
      ? { allowed: true, reason: "grace" }
      : { allowed: false, reason: "left" };
  }

  // A membership is LIVE if it's active/paused AND hasn't passed its scheduled end date.
  // end_date catches fixed-term trials and end-of-period cancellations that Quoox never
  // sends a cancellation webhook for.
  const live = (r: any) =>
    (r.status === "active" || r.status === "paused") && (!r.end_date || r.end_date >= today);
  if (rows.some(live)) return { allowed: true, reason: "active" };

  // Otherwise expired/cancelled — 7-day grace from the most recent end (end_date or ended_on).
  const latestEnd = rows.reduce((max: number, r: any) => {
    const t = Math.max(
      r.end_date ? new Date(r.end_date).getTime() : 0,
      r.ended_on ? new Date(r.ended_on).getTime() : 0,
    );
    return t > max ? t : max;
  }, 0);
  if (latestEnd && Date.now() - latestEnd < GRACE_MS)
    return { allowed: true, reason: "grace" };

  return { allowed: false, reason: "cancelled" };
};

// ── App settings (shared feature flags) ────────────────────────────────────

// ── Resources (sections + items per page) ───────────────────────────────────

export const getResourceSections = async (page: string) => {
  const { data } = await supabase
    .from("resource_sections")
    .select("*")
    .eq("page", page)
    .order("sort_order")
    .order("created_at");
  return data || [];
};

export const addResourceSection = async (page: string, name: string) => {
  const { error } = await supabase
    .from("resource_sections")
    .insert({ page, name });
  return { error };
};

export const deleteResourceSection = async (id: string) => {
  const { error } = await supabase
    .from("resource_sections")
    .delete()
    .eq("id", id);
  return { error };
};

export const getResources = async (page: string) => {
  const { data } = await supabase
    .from("resources")
    .select("*")
    .eq("page", page)
    .order("sort_order")
    .order("created_at");
  return data || [];
};

export const addResource = async (r: {
  page: string;
  section_id: string | null;
  title: string;
  url: string;
  type: string;
  description?: string;
  thumbnail_url?: string | null;
}) => {
  const { error } = await supabase.from("resources").insert(r);
  return { error };
};

export const deleteResource = async (id: string) => {
  const { error } = await supabase.from("resources").delete().eq("id", id);
  return { error };
};

export const updateResource = async (
  id: string,
  patch: {
    title?: string;
    description?: string;
    section_id?: string | null;
    url?: string;
    type?: string;
    thumbnail_url?: string | null;
  },
) => {
  const { error } = await supabase.from("resources").update(patch).eq("id", id);
  return { error };
};

export const reorderResources = async (orderedIds: string[]) => {
  await Promise.all(
    orderedIds.map((id, i) =>
      supabase.from("resources").update({ sort_order: i }).eq("id", id),
    ),
  );
};

export const reorderSections = async (orderedIds: string[]) => {
  await Promise.all(
    orderedIds.map((id, i) =>
      supabase.from("resource_sections").update({ sort_order: i }).eq("id", id),
    ),
  );
};

async function uploadBlob(blob: Blob, name: string): Promise<string | null> {
  const path = `${Date.now()}-${name}`;
  const { error } = await supabase.storage
    .from("resources")
    .upload(path, blob, { upsert: false });
  if (error) {
    console.error(error);
    return null;
  }
  return supabase.storage.from("resources").getPublicUrl(path).data.publicUrl;
}

export const uploadResourceFile = async (
  file: File,
): Promise<string | null> => {
  const path = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
  const { error } = await supabase.storage
    .from("resources")
    .upload(path, file, { upsert: false });
  if (error) {
    console.error(error);
    return null;
  }
  return supabase.storage.from("resources").getPublicUrl(path).data.publicUrl;
};

// Render PDF page 1 → JPEG thumbnail (~500px wide). Returns a public URL or null.
export const makePdfCover = async (file: File): Promise<string | null> => {
  try {
    const data = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data }).promise;
    const page = await pdf.getPage(1);
    const base = page.getViewport({ scale: 1 });
    const scale = 500 / base.width;
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement("canvas");
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    await page.render({ canvasContext: canvas.getContext("2d")!, viewport })
      .promise;
    const blob: Blob | null = await new Promise((res) =>
      canvas.toBlob(res, "image/jpeg", 0.82),
    );
    return blob ? uploadBlob(blob, "cover.jpg") : null;
  } catch (e) {
    console.warn("PDF cover failed", e);
    return null;
  }
};

// Returns { title, thumbnail_url } from a PDF in a single parse — title from
// embedded metadata (fallback to filename), cover from page 1 rendered to JPEG.
export const processPdf = async (
  file: File,
): Promise<{ title: string; thumbnail_url: string | null }> => {
  const cleanName =
    file.name
      .replace(/\.[^.]+$/, "")
      .replace(/[_-]+/g, " ")
      .trim() || "Untitled";
  try {
    const data = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data }).promise;
    const meta = await pdf.getMetadata().catch(() => null);
    const metaTitle = (meta?.info as any)?.Title;
    const title =
      metaTitle && String(metaTitle).trim()
        ? String(metaTitle).trim()
        : cleanName;

    const page = await pdf.getPage(1);
    const base = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: 500 / base.width });
    const canvas = document.createElement("canvas");
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    await page.render({ canvasContext: canvas.getContext("2d")!, viewport })
      .promise;
    const blob: Blob | null = await new Promise((res) =>
      canvas.toBlob(res, "image/jpeg", 0.82),
    );
    let thumbnail_url: string | null = null;
    if (blob) {
      const path = `${Date.now()}-cover.jpg`;
      const { error } = await supabase.storage
        .from("resources")
        .upload(path, blob, { upsert: false });
      if (!error)
        thumbnail_url = supabase.storage.from("resources").getPublicUrl(path)
          .data.publicUrl;
    }
    return { title, thumbnail_url };
  } catch (e) {
    console.warn("processPdf failed", e);
    return { title: cleanName, thumbnail_url: null };
  }
};

export const getAppSettings = async () => {
  const cached = localStorage.getItem("fittrack_app_settings");
  let cachedData: any = null;
  try {
    cachedData = cached ? JSON.parse(cached) : null;
  } catch {}

  const { data } = await supabase
    .from("app_settings")
    .select("*")
    .eq("id", 1)
    .maybeSingle();
  if (data) {
    safeLocalSet("fittrack_app_settings", JSON.stringify(data));
    return data;
  }
  return cachedData;
};

export const saveAppSettings = async (patch: Record<string, boolean>) => {
  const { error } = await supabase
    .from("app_settings")
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq("id", 1);
  if (!error) {
    const cur = JSON.parse(
      localStorage.getItem("fittrack_app_settings") || "{}",
    );
    safeLocalSet(
      "fittrack_app_settings",
      JSON.stringify({ ...cur, ...patch }),
    );
  }
  return { error };
};

// ── Recipes ─────────────────────────────────────────────────────────────────

export const getRecipes = async (meal?: string) => {
  let query = supabase
    .from("recipes")
    .select("*")
    .order("band")
    .order("calories");
  if (meal) query = query.eq("meal", meal);
  const { data } = await query;
  if (data) {
    // Cache for offline use, but NEVER let a storage-quota error (Safari/WebKit
    // has a much smaller localStorage limit than Chrome) stop us returning the
    // recipes. This was why recipes loaded in Chrome but not Safari / the app.
    try {
      safeLocalSet("fittrack_recipes", JSON.stringify(data));
    } catch (e) {
      console.warn("recipes cache skipped (storage full)", e);
    }
    return data;
  }
  const local = localStorage.getItem("fittrack_recipes");
  if (local) {
    const all = JSON.parse(local);
    return meal ? all.filter((r: any) => r.meal === meal) : all;
  }
  return [];
};

export const saveRecipe = async (
  recipe: any,
): Promise<{ success: boolean; error?: any }> => {
  try {
    const { error } = await supabase.from("recipes").upsert(recipe);
    if (error) return { success: false, error };
    return { success: true };
  } catch (e) {
    return { success: false, error: e };
  }
};

export const deleteRecipe = async (
  id: string,
): Promise<{ success: boolean; error?: any }> => {
  try {
    const { error } = await supabase.from("recipes").delete().eq("id", id);
    if (error) return { success: false, error };
    return { success: true };
  } catch (e) {
    return { success: false, error: e };
  }
};

export const uploadRecipeImage = async (file: File): Promise<string | null> => {
  const path = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
  const { error } = await supabase.storage
    .from("recipe-images")
    .upload(path, file, { upsert: false });
  if (error) {
    console.error(error);
    return null;
  }
  return supabase.storage.from("recipe-images").getPublicUrl(path).data
    .publicUrl;
};

// ── Food Diary (saved, dated food log) ───────────────────────────────────────

export const getDiary = async (date: string) => {
  const {
    data: { user },
  } = await getCurrentUser();
  if (!user) return [];
  const { data } = await supabase
    .from("food_diary")
    .select("*")
    .eq("member_id", user.id)
    .eq("date", date)
    .order("created_at");
  return data || [];
};

export const addDiaryItem = async (item: {
  date: string;
  meal?: string;
  source: "recipe" | "custom";
  recipe_id?: string | null;
  name: string;
  calories: number;
  protein: number;
  carbs: number;
  fats: number;
  servings?: number;
}): Promise<{ success: boolean; error?: any }> => {
  const {
    data: { user },
  } = await getCurrentUser();
  if (!user) return { success: false, error: "not signed in" };
  const { error } = await supabase
    .from("food_diary")
    .insert({ servings: 1, ...item, member_id: user.id });
  if (error) {
    console.error("addDiaryItem error:", error);
    logError("addDiaryItem", "food_diary", error);
  }
  return { success: !error, error };
};

/** Delete every diary item for a given date (used when a saved plan is loaded
 *  with "replace"). */
export const clearDiary = async (
  date: string,
): Promise<{ success: boolean; error?: any }> => {
  const {
    data: { user },
  } = await getCurrentUser();
  if (!user) return { success: false, error: "not signed in" };
  const { error } = await supabase
    .from("food_diary")
    .delete()
    .eq("member_id", user.id)
    .eq("date", date);
  if (error) logError("clearDiary", "food_diary", error);
  return { success: !error, error };
};

export const removeDiaryItem = async (
  id: string,
): Promise<{ success: boolean; error?: any }> => {
  const { error } = await supabase.from("food_diary").delete().eq("id", id);
  if (error) {
    console.error("removeDiaryItem error:", error);
    logError("removeDiaryItem", "food_diary", error);
  }
  return { success: !error, error };
};

export const updateDiaryItem = async (
  id: string,
  patch: {
    servings?: number;
    name?: string;
    meal?: string;
    calories?: number;
    protein?: number;
    carbs?: number;
    fats?: number;
  },
): Promise<{ success: boolean; error?: any }> => {
  const { error } = await supabase
    .from("food_diary")
    .update(patch)
    .eq("id", id);
  if (error) {
    console.error("updateDiaryItem error:", error);
    logError("updateDiaryItem", "food_diary", error);
  }
  return { success: !error, error };
};

export const getRecipeById = async (id: string) => {
  const { data } = await supabase
    .from("recipes")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  return data || null;
};

// ── Member recipes (private or shared) ──────────────────────────────────────

export const addRecipe = async (
  r: {
    meal: string;
    name: string;
    calories: number;
    protein: number;
    carbs: number;
    fats: number;
    fibre?: number;
    serves?: string;
    time?: string;
    ingredients?: string;
    method?: string;
    image_url?: string | null;
  },
  visibility: "private" | "shared",
): Promise<{ success: boolean; error?: any; recipe?: any }> => {
  const {
    data: { user },
  } = await getCurrentUser();
  if (!user) return { success: false, error: "not signed in" };
  const { data, error } = await supabase
    .from("recipes")
    .insert({ ...r, created_by: user.id, visibility })
    .select()
    .maybeSingle();
  if (error) {
    console.error("addRecipe failed", error);
    logError("addRecipe", "recipes", error);
  }
  return { success: !error, error, recipe: data };
};

export const getMyRecipes = async () => {
  const {
    data: { user },
  } = await getCurrentUser();
  if (!user) return [];
  const { data } = await supabase
    .from("recipes")
    .select("*")
    .eq("created_by", user.id)
    .order("meal");
  return data || [];
};

export const updateRecipe = async (
  id: string,
  patch: any,
): Promise<{ success: boolean; error?: any }> => {
  const { error } = await supabase.from("recipes").update(patch).eq("id", id);
  return { success: !error, error };
};

// deleteRecipe already declared above at line 1484

// ── Open Food Facts search (free, no API key, CORS-enabled) ──────────────────

const mapOffProducts = (products: any[]) =>
  (products || [])
    .filter(
      (p: any) => p.product_name && p.nutriments?.["energy-kcal_100g"] != null,
    )
    .map((p: any) => ({
      name:
        p.product_name +
        (p.brands ? ` · ${String(p.brands).split(",")[0].trim()}` : ""),
      per100: {
        cal: Math.round(p.nutriments["energy-kcal_100g"] || 0),
        protein: Math.round(p.nutriments["proteins_100g"] || 0),
        carbs: Math.round(p.nutriments["carbohydrates_100g"] || 0),
        fats: Math.round(p.nutriments["fat_100g"] || 0),
      },
      serving: p.serving_size || null,
      servingG:
        p.serving_quantity != null && !isNaN(Number(p.serving_quantity))
          ? Number(p.serving_quantity)
          : (() => {
              // Fall back to parsing grams out of the serving_size string
              // (e.g. "40 g", "2 slices (80g)"). Ignore ml/cl (liquids).
              const m = String(p.serving_size || "").match(
                /(\d+(?:\.\d+)?)\s*g\b/i,
              );
              return m ? Number(m[1]) : null;
            })(),
      image: p.image_small_url || null,
    }));

const fetchJson = async (url: string, timeoutMs = 8000) => {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: ctrl.signal });
    if (!res.ok) throw new Error(`OFF HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(t);
  }
};

const FIELDS =
  "product_name,brands,nutriments,serving_size,serving_quantity,image_small_url";

export const searchFoods = async (q: string) => {
  if (!q || q.trim().length < 2) return [];
  const term = encodeURIComponent(q.trim());
  // Primary: our Netlify proxy (sends a descriptive User-Agent server-side —
  // Open Food Facts blocks/rate-limits anonymous browser requests, which is why
  // direct calls returned nothing).
  try {
    const data = await fetchJson(`/.netlify/functions/off-search?q=${term}`);
    const mapped = mapOffProducts(data.products);
    if (mapped.length) return mapped;
  } catch (e) {
    console.warn("off-search proxy failed, trying OFF directly", e);
  }
  // Fallback: hit Open Food Facts directly (legacy cgi — it ranks by the query,
  // unlike the v2 API). Works in some browsers/networks when the proxy can't.
  const cgi =
    `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${term}` +
    `&search_simple=1&json=1&page_size=20&sort_by=popularity_key&fields=${FIELDS}`;
  try {
    const data = await fetchJson(cgi);
    return mapOffProducts(data.products);
  } catch (e) {
    console.warn("searchFoods failed", e);
    return [];
  }
};
