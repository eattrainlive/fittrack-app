import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { validatePlansProgram } from "@/lib/planGating";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Accordion,
  AccordionItem,
  AccordionTrigger,
  AccordionContent,
} from "@/components/ui/accordion";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { cn, getEmbedUrl } from "@/lib/utils";
import {
  getExercises,
  saveExercises,
  getPrograms,
  savePrograms,
  saveVimeoToken,
  getMembers,
  getMemberActivity,
  sendNotification,
  getAnthropicKey,
  saveAnthropicKey,
  getVimeoToken,
  getHabits,
  getWorkoutsOfWeek,
  saveWorkoutOfWeek,
  getAppSettings,
  saveAppSettings,
  getExerciseEnrichment,
  deleteProgramRow,
} from "@/lib/store";
import { bigSet } from "@/lib/bigStore";
import { dateAllSessions, dateWeekSessions } from "@/lib/programDates";
import {
  dateWeekSessionsForCategory,
  dateAllSessionsForCategory,
} from "@/lib/programDateAdmin";
import {
  addWeek as addProgWeek,
  addDay as addProgDay,
  repeatBlockTo as repeatProgBlock,
  daysForType as daysForProgType,
  deriveWeekMeta,
} from "@/lib/programEditorActions";
import { resolveTrackingType } from "@/lib/tracking";
import { mapProgramExercise } from "@/lib/programExerciseMapper";
import { Badge } from "@/components/ui/badge";
import {
  Plus,
  Trash2,
  Dumbbell,
  PlayCircle,
  GripVertical,
  Copy,
  Video,
  Loader2,
  Edit,
  Users,
  History,
  Calendar as CalendarIcon,
  Bell,
  Send,
  Download,
  Link2,
  Link2Off,
  Heading,
  Upload,
  Sparkles,
  Target,
  Check,
  ChevronsUpDown,
} from "lucide-react";
import JSZip from "jszip";
import { DragDropContext, Droppable, Draggable } from "@hello-pangea/dnd";
import { toast } from "sonner";
import { Navigate, useNavigate } from "react-router-dom";
import { QrCode, ArrowRightLeft, Eye, Utensils, Newspaper } from "lucide-react";
import { supabase } from "@/lib/supabase";
import ExistingProgramsList from "@/components/ExistingProgramsList";
import { PROG_CATEGORIES, guessCategory } from "@/lib/programCategories";
import { MembersGrid } from "@/components/MembersGrid";
import { StaffTodayFeed } from "@/components/StaffTodayFeed";
import { ContactHub } from "@/components/ContactHub";
import { NumbersDashboard } from "@/components/NumbersDashboard";
import { FinanceTab } from "@/components/FinanceTab";
import { XmasChallengeStaff } from "@/components/XmasChallengeStaff";
import { FaultReportCentre } from "@/components/FaultReportCentre";
import { StaffPlanner } from "@/components/StaffPlanner";
import { SuppliesBoard } from "@/components/SuppliesBoard";
import { DailyChecklists } from "@/components/DailyChecklists";
import {
  loadRosterMembers,
  bulkInviteNotOnApp,
  type AdoptionStats,
} from "@/lib/rosterMembers";
import { SmartSwapButton } from "@/components/SmartSwapButton";
import { VarietyBadge } from "@/components/VarietyBadge";
import { ExerciseTagsEditor } from "@/components/ExerciseTagsEditor";
import { guessTagsFromName } from "@/lib/exerciseTags";
import SyncErrorsPanel from "@/components/SyncErrorsPanel";
import { AccountabilitySettings } from "@/components/AccountabilitySettings";
import { TrialHubSettings } from "@/components/TrialHubSettings";
import { CoachWhatsAppSettings } from "@/components/CoachWhatsAppSettings";
import { TrialWeekContentEditor } from "@/components/TrialWeekContentEditor";
import { AccountabilityCoachPanel } from "@/components/AccountabilityCoachPanel";
import {
  propagateAcrossRounds,
  propagateSessionAcrossRounds,
  otherRoundWeeks,
} from "@/lib/groupPtRounds";
import { linkRoundField, linkRoundFields } from "@/lib/programRoundLink";
import {
  CARDIO_MACHINES,
  MACHINE_RE,
  WARMUP_MOBILITY_COUNT,
  fixWarmup,
  applyWarmupFireupSupersets,
} from "@/lib/warmupHelpers";
import { exportExercisesData, exportProgramsData } from "@/lib/exerciseExport";
import {
  useByName,
  useExById,
  useSortedExercises,
  rulesBasedPool,
  sectionRole,
  enclosingSectionName,
  fitsSection,
  mt,
  isStrengthMove,
  norm,
} from "@/lib/exercisePool";
import { handleGenerateEngineWorkout as handleGenerateEngineWorkoutGen } from "@/lib/engineWorkoutGen";
import { TvDisplayTab } from "@/components/TvDisplayTab";
import { SettingsTab } from "@/components/SettingsTab";
import { AiCoachTab } from "@/components/AiCoachTab";
import { ExerciseCardPreview } from "@/components/ExerciseCardPreview";
import { TrackingTypeSelector } from "@/components/TrackingTypeSelector";
import { useApplyDraft } from "@/lib/useApplyDraft";
import { LeaderboardSectionFields } from "@/components/LeaderboardSectionFields";
import { InsightsTab } from "@/components/InsightsTab";
import { StaffHubTab } from "@/components/StaffHubTab";
import { StaffParqList } from "@/components/StaffParqList";

const Admin = () => {
  const navigate = useNavigate();
  const isStaff = localStorage.getItem("fittrack_is_staff") === "true";

  if (!isStaff) {
    return <Navigate to="/" replace />;
  }

  const [exercises, setExercises] = useState<any[]>([]);
  const [programs, setPrograms] = useState<any[]>([]);
  const [wows, setWows] = useState<any[]>([]);
  const [enrichment, setEnrichment] = useState<Record<string, any>>({});
  const [editingProgramId, setEditingProgramId] = useState<string | null>(null);
  const editingProgramIdRef = useRef<string | null>(null);

  // WOW State
  const [wowName, setWowName] = useState("");
  const [wowDesc, setWowDesc] = useState("");
  const [wowScoreType, setWowScoreType] = useState("time");
  const [wowScaledAllowed, setWowScaledAllowed] = useState(true);
  const [wowWeekStart, setWowWeekStart] = useState("");
  const [wowExercises, setWowExercises] = useState<any[]>([]);
  const [wowEditingId, setWowEditingId] = useState<string | null>(null);

  // New Exercise State
  const [newExName, setNewExName] = useState("");
  const [newExCategory, setNewExCategory] = useState<string[]>(["Strength"]);
  const [newExMuscle, setNewExMuscle] = useState("");
  const [newExEq, setNewExEq] = useState("Barbell");
  const [newExDiff, setNewExDiff] = useState("Beginner");
  const [newExVid, setNewExVid] = useState("");
  const [newExMovement, setNewExMovement] = useState<string[]>(["Push"]);
  const [newExTracking, setNewExTracking] = useState<string[]>([
    "Weight & Reps",
  ]);
  const [newExTags, setNewExTags] = useState<any>({});

  const MOVEMENT_TYPES = [
    "Warm Up",
    "Knee",
    "Hip",
    "Push",
    "Horizontal Push",
    "Vertical Push",
    "Pull",
    "Horizontal Pull",
    "Vertical Pull",
    "Conditioning",
    "Core",
    "Carries",
    "Fire Up",
    "Accessory",
  ];
  const TRACKING_TYPES = [
    "Weight & Reps",
    "Reps Only",
    "Time Only",
    "Distance & Time",
    "Weight & Distance",
    "Calories",
    "Calories & Time",
  ];

  // Search State for Program Builder
  const [exerciseSearch, setExerciseSearch] = useState("");
  // Pagination for exercise library cards (render ~60, load more on demand)
  const [exCardLimit, setExCardLimit] = useState(60);

  // New Program State
  const [newProgName, setNewProgName] = useState("");
  const [newProgDesc, setNewProgDesc] = useState("");
  const [newProgStream, setNewProgStream] = useState("Foundations");
  const [newProgStartDate, setNewProgStartDate] = useState("");
  const [newProgCover, setNewProgCover] = useState("");
  const [newProgWeeks, setNewProgWeeks] = useState(4);
  const [newProgDays, setNewProgDays] = useState(5);
  const [newProgType, setNewProgType] = useState<
    "program" | "session_folder" | "GroupPT" | "wow"
  >("program");
  const [newProgCategory, setNewProgCategory] = useState<string>("Foundations");
  const [progWorkouts, setProgWorkouts] = useState<any[]>([]);
  const [progWeekNotes, setProgWeekNotes] = useState<Record<number, any>>({});
  const weekLabel = (n: number) => {
    const custom = (progWeekNotes[n]?.label || "").trim();
    if (custom) return custom;
    const wc = progWeekNotes[n]?.start_date;
    if (!wc) return `Week ${n}`;
    const d = new Date(wc + "T00:00:00");
    return `W/C ${d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}`;
  };
  // Date helpers (ordinal, addDaysISO, sessionDateName, dateSession) live in @/lib/programDates.
  const [selectedWorkoutIndex, setSelectedWorkoutIndex] = useState(0);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [selectedWeek, setSelectedWeek] = useState(1);
  const [selectedDay, setSelectedDay] = useState(1);
  const [progViewMode, setProgViewMode] = useState<"day" | "full">("day");
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [linkRounds, setLinkRounds] = useState(true);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    try {
      const file = e.target.files?.[0];
      if (!file) return;

      setIsUploadingImage(true);
      const fileExt = file.name.split(".").pop();
      const fileName = `${Date.now()}-${Math.random().toString(36).substring(2)}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from("images")
        .upload(fileName, file);

      if (uploadError) throw uploadError;

      const { data } = supabase.storage.from("images").getPublicUrl(fileName);
      setNewProgCover(data.publicUrl);
      toast.success("Image uploaded successfully!");
    } catch (error: any) {
      toast.error("Upload failed: " + error.message);
    } finally {
      setIsUploadingImage(false);
      e.target.value = "";
    }
  };

  // Integrations & Settings
  const [vimeoToken, setVimeoToken] = useState(
    () => localStorage.getItem("fittrack_vimeo_token") || "",
  );
  const [anthropicKey, setAnthropicKey] = useState(() => getAnthropicKey());
  const [isSyncing, setIsSyncing] = useState(false);
  const [isGeneratingAI, setIsGeneratingAI] = useState(false);

  // Edit Exercise State
  const [editingExercise, setEditingExercise] = useState<any | null>(null);
  const [librarySearch, setLibrarySearch] = useState("");
  const [catF, setCatF] = useState("All");
  const [muscleF, setMuscleF] = useState("All");
  const [moveF, setMoveF] = useState("All");
  const [equipF, setEquipF] = useState("All");
  const [diffF, setDiffF] = useState("All");
  const [trackF, setTrackF] = useState("All");

  // Members State
  const [activeTab, setActiveTab] = useState("today");
  // Deep-link: a Staff Education lesson can ask us to open a specific tab once.
  useEffect(() => {
    try {
      const jt = localStorage.getItem("fittrack_admin_jump_tab");
      if (jt) {
        localStorage.removeItem("fittrack_admin_jump_tab");
        setActiveTab(jt);
      }
    } catch {
      /* ignore */
    }
  }, []);

  // Nutrition section flags
  const [appFlags, setAppFlags] = useState<any>(null);
  useEffect(() => {
    getAppSettings().then(setAppFlags);
  }, []);
  const toggleFlag = async (flag: string, value: boolean) => {
    const { error } = await saveAppSettings({ [flag]: value });
    if (error) {
      toast.error("Couldn't save setting");
      return;
    }
    setAppFlags((prev: any) => ({ ...prev, [flag]: value }));
    toast.success(value ? "Section enabled" : "Section hidden");
  };

  const [members, setMembers] = useState<any[]>([]);
  const [adoption, setAdoption] = useState<AdoptionStats | null>(null);
  const [selectedMember, setSelectedMember] = useState<any | null>(null);
  const [memberActivity, setMemberActivity] = useState<any[]>([]);
  const [isLoadingActivity, setIsLoadingActivity] = useState(false);
  // Access is derived from the member's membership on the server at invite
  // time — the form no longer sends an explicit `allowed` set (which used to
  // override the membership rule). Coaches can fine-tune streams later from
  // the member's card, which sets the manual override.
  const [inviteName, setInviteName] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [isInviting, setIsInviting] = useState(false);
  const [isBulkInviting, setIsBulkInviting] = useState(false);
  const inviteCardRef = useRef<HTMLDivElement>(null);

  // Pre-fill the Invite Member form from the Current Trialists board's
  // "Invite to app" button, then scroll the invite card into view.
  const handleInviteFromBoard = (m: { name: string; email: string }) => {
    setInviteName(m.name);
    setInviteEmail(m.email);
    setActiveTab("members");
    setTimeout(() => {
      inviteCardRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
      (
        inviteCardRef.current?.querySelector("input") as HTMLInputElement | null
      )?.focus();
    }, 80);
  };

  // Notification State
  const [nutritionMembers, setNutritionMembers] = useState<any[]>([]);
  const [nutritionHabits, setNutritionHabits] = useState<any[]>([]);
  const [nutritionSearch, setNutritionSearch] = useState("");
  const [nutritionFilter, setNutritionFilter] = useState<
    "all" | "attention" | "coached"
  >("all");
  const [notifTitle, setNotifTitle] = useState("");
  const [notifMessage, setNotifMessage] = useState("");
  const [isSendingNotif, setIsSendingNotif] = useState(false);
  const [nutritionSubView, setNutritionSubView] = useState<
    "coaching" | "library"
  >("coaching");
  const [habitLibrary, setHabitLibrary] = useState<any[]>([]);
  const [isUpdatingHabit, setIsUpdatingHabit] = useState<number | null>(null);

  // Export State
  const [isZipping, setIsZipping] = useState(false);

  // Calendar State
  // Calendar State
  const [scheduledEvents, setScheduledEvents] = useState<any[]>(() => {
    const saved = localStorage.getItem("fittrack_scheduled_events");
    return saved ? JSON.parse(saved) : [];
  });
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(
    new Date(),
  );
  const [scheduleProgramId, setScheduleProgramId] = useState("");
  const [scheduleWorkoutId, setScheduleWorkoutId] = useState("");

  const saveScheduledEvents = (events: any[]) => {
    setScheduledEvents(events);
    localStorage.setItem("fittrack_scheduled_events", JSON.stringify(events));
  };

  // TV Display State
  // TV Display state + presets now live in <TvDisplayTab />.

  const staffSecret =
    import.meta.env.VITE_STAFF_SECRET ||
    "42a37f4a3f9ceed78d7928187bfc339d25af43d79d5fb0b0";

  const loadMembers = async () => {
    try {
      const { members: roster, adoption } =
        await loadRosterMembers(staffSecret);
      setMembers(roster);
      if (adoption) setAdoption(adoption);
    } catch (e) {
      console.error("Failed to load members", e);
    }
  };

  const loadNutritionMembers = async () => {
    try {
      const { data, error } = await supabase.functions.invoke(
        "manage-nutrition",
        { body: { action: "list", staffSecret } },
      );
      if (error) throw new Error(error.message);
      if (data?.error) throw new Error(data.error);
      if (data?.members) setNutritionMembers(data.members);
    } catch (e) {
      console.error("Failed to load nutrition members", e);
    }
  };

  const loadHabitLibrary = async () => {
    try {
      const data = await manageNutrition({ action: "listHabits" });
      if (data?.habits) setHabitLibrary(data.habits);
    } catch (e) {
      console.error("Failed to load habit library", e);
    }
  };

  const handleUpdateHabit = async (habitId: number, updates: any) => {
    setIsUpdatingHabit(habitId);
    try {
      await manageNutrition({ action: "updateHabit", habitId, ...updates });
      toast.success("Habit updated");
      loadHabitLibrary();
    } catch (e: any) {
      toast.error(`Failed: ${e.message}`);
    } finally {
      setIsUpdatingHabit(null);
    }
  };

  // Track which lazy data has been loaded so we don't refetch (ref avoids stale closures)
  const loadedTabsRef = useRef<Set<string>>(new Set());
  const ensureTabData = useCallback((tab: string) => {
    if (loadedTabsRef.current.has(tab)) return;
    loadedTabsRef.current.add(tab);
    if (tab === "members") loadMembers();
    if (tab === "nutrition") {
      loadNutritionMembers();
      loadHabitLibrary();
      getHabits().then(setNutritionHabits);
    }
  }, []);
  const applyDraft = useApplyDraft({
    editingProgramIdRef,
    setEditingProgramId,
    setNewProgName,
    setNewProgDesc,
    setNewProgStream,
    setNewProgStartDate,
    setNewProgCover,
    setNewProgType,
    setNewProgWeeks,
    setNewProgDays,
    setProgWorkouts,
    setProgWeekNotes,
    setSelectedWorkoutIndex,
    setProgViewMode,
    setActiveTab,
  });
  useEffect(() => {
    const handleSync = async () => {
      setExercises(await getExercises());
      setPrograms(await getPrograms());
      setWows(await getWorkoutsOfWeek());
      setEnrichment(await getExerciseEnrichment());
    };

    handleSync();
    // Load data for the initially-active tab
    ensureTabData(activeTab);

    window.addEventListener("fittrack_synced", handleSync);
    return () => window.removeEventListener("fittrack_synced", handleSync);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const manageMembers = async (body: any) => {
    const { data, error } = await supabase.functions.invoke("manage-members", {
      body,
    });
    if (error) throw new Error(error.message);
    if (data?.error) throw new Error(data.error);
    return data;
  };

  const manageNutrition = async (body: any) => {
    const { data, error } = await supabase.functions.invoke(
      "manage-nutrition",
      { body: { ...body, staffSecret } },
    );
    if (error) throw new Error(error.message);
    if (data?.error) throw new Error(data.error);
    return data;
  };

  const handleSetNextHabit = async (memberId: string, habitId: number) => {
    try {
      await manageNutrition({ action: "setNextHabit", memberId, habitId });
      toast.success("Next habit updated");
      loadNutritionMembers();
    } catch (e: any) {
      toast.error(`Failed: ${e.message}`);
    }
  };

  const handleAddCoachNote = async (
    memberId: string,
    habitId: number | undefined,
    note: string,
  ) => {
    try {
      await manageNutrition({ action: "addNote", memberId, habitId, note });
      toast.success("Note added");
      loadNutritionMembers();
    } catch (e: any) {
      toast.error(`Failed: ${e.message}`);
    }
  };

  const handleSetCoached = async (memberId: string, coached: boolean) => {
    try {
      await manageNutrition({ action: "setCoached", memberId, coached });
      toast.success(coached ? "Marked as coached" : "Un-coached");
      loadNutritionMembers();
    } catch (e: any) {
      toast.error(`Failed: ${e.message}`);
    }
  };

  const handleSetMacros = async (memberId: string, macros: any) => {
    try {
      await manageNutrition({ action: "setMacros", memberId, ...macros });
      toast.success("Macros updated");
      loadNutritionMembers();
    } catch (e: any) {
      toast.error(`Failed: ${e.message}`);
    }
  };

  const handleSetStaff = async (memberId: string, isStaff: boolean) => {
    const member = members.find(
      (m) => m.id === memberId || m.user_id === memberId,
    );
    // Optimistic update
    setMembers(
      members.map((m) =>
        m.id === memberId || m.user_id === memberId
          ? { ...m, is_staff: isStaff }
          : m,
      ),
    );
    try {
      await manageMembers({
        action: "setStaff",
        memberId,
        isStaff,
        staffSecret,
      });
      toast.success(isStaff ? "Staff access granted" : "Staff access removed");
      await loadMembers();
    } catch (e: any) {
      console.error("setStaff error:", e);
      toast.error(`Failed to update staff status: ${e.message}`);
      await loadMembers();
    }
  };

  const handleSetOnlineClient = async (memberId: string, value: boolean) => {
    setMembers(
      members.map((m: any) =>
        m.id === memberId || m.user_id === memberId
          ? { ...m, online_client: value }
          : m,
      ),
    );
    try {
      await manageMembers({
        action: "setOnlineClient",
        memberId,
        value,
        staffSecret,
      });
      toast.success(
        value ? "Marked as online client" : "Removed online client flag",
      );
      await loadMembers();
    } catch (e: any) {
      toast.error(`Failed to update: ${e.message}`);
      await loadMembers();
    }
  };

  const handleSetAccess = async (
    memberId: string,
    acc: string,
    checked: boolean,
  ) => {
    const member = members.find(
      (m) => m.id === memberId || m.user_id === memberId,
    );
    if (!member) return;

    const allowed = member.allowed_access || [];
    const nextAllowedArray = checked
      ? [...allowed, acc]
      : allowed.filter((a: string) => a !== acc);

    // Optimistic update
    setMembers(
      members.map((m) =>
        m.id === memberId || m.user_id === memberId
          ? { ...m, allowed_access: nextAllowedArray, access_override: true }
          : m,
      ),
    );

    const toastId = toast.loading(`Updating ${member.full_name}'s access...`);

    try {
      await manageMembers({
        action: "setAccess",
        memberId,
        allowed: nextAllowedArray,
        staffSecret,
      });
      toast.success("Access updated", { id: toastId });
    } catch (e: any) {
      console.error("setAccess error:", e);
      toast.error(`Failed to update access: ${e.message}`, { id: toastId });
      await loadMembers(); // revert
    }
  };

  const handleInvite = async () => {
    if (!inviteName || !inviteEmail) return;
    setIsInviting(true);
    try {
      // No `allowed` field — the server derives the member's streams from
      // their membership so the invite never overrides the membership rule.
      await manageMembers({
        action: "invite",
        name: inviteName,
        email: inviteEmail,
        staffSecret,
      });
      toast.success("Member invited");
      setInviteName("");
      setInviteEmail("");
      await loadMembers();
    } catch (e: any) {
      console.error("Invite error:", e);
      toast.error(`Failed to invite member: ${e.message}`, { duration: 8000 });
    } finally {
      setIsInviting(false);
    }
  };

  const handleBulkInvite = async (e: any) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsBulkInviting(true);
    try {
      const text = await file.text();
      const rows = text.split("\n").map((r: string) => r.split(","));
      const headers = rows[0].map((h: string) => h.trim().toLowerCase());
      const nameIdx = headers.indexOf("name");
      const emailIdx = headers.indexOf("email");
      const accessIdx = headers.indexOf("access");

      if (nameIdx === -1 || emailIdx === -1) {
        throw new Error("CSV must have 'name' and 'email' columns");
      }

      const newMembers = rows
        .slice(1)
        .filter(
          (r: string[]) =>
            r.length > Math.max(nameIdx, emailIdx) && r[emailIdx],
        )
        .map((r: string[]) => {
          let allowed = [
            "Foundations",
            "Stronger",
            "Fusion",
            "Performance",
            "Group PT",
          ];
          if (accessIdx !== -1 && r[accessIdx]) {
            allowed = r[accessIdx]
              .split(";")
              .map((s) => s.trim())
              .filter(Boolean);
          }
          return {
            name: r[nameIdx].trim(),
            email: r[emailIdx].trim(),
            allowed,
          };
        });

      const data = await manageMembers({
        action: "bulkInvite",
        members: newMembers,
        staffSecret,
      });

      toast.success(
        `Bulk invite complete. Invited: ${data.invited?.length || 0}, Failed: ${data.failed?.length || 0}`,
      );
      loadMembers();
    } catch (err: any) {
      toast.error(`Bulk invite failed: ${err.message}`);
    } finally {
      setIsBulkInviting(false);
      e.target.value = "";
    }
  };

  const handleViewActivity = async (member: any) => {
    setSelectedMember(member);
    setIsLoadingActivity(true);
    const activity = await getMemberActivity(member.id);
    setMemberActivity(activity);
    setIsLoadingActivity(false);
  };

  const handleSyncVimeo = async () => {
    if (!vimeoToken) return;
    setIsSyncing(true);
    try {
      let addedCount = 0;
      const currentExercises = [...exercises];
      let page = 1;
      let hasMore = true;

      while (hasMore) {
        const response = await fetch(
          `https://api.vimeo.com/me/videos?per_page=100&page=${page}`,
          {
            headers: {
              Authorization: `Bearer ${vimeoToken}`,
              "Content-Type": "application/json",
              Accept: "application/vnd.vimeo.*+json;version=3.4",
            },
          },
        );

        if (!response.ok) {
          throw new Error("Failed to fetch videos. Check your token.");
        }

        const data = await response.json();
        const vimeoVideos = data.data || [];

        if (vimeoVideos.length === 0) {
          hasMore = false;
          break;
        }

        vimeoVideos.forEach((video: any) => {
          const name = video.name;
          const link = video.link;
          const id = name.toLowerCase().replace(/\s+/g, "-");

          if (!currentExercises.find((e) => e.id === id)) {
            currentExercises.push({
              id,
              name,
              category: ["Strength"],
              muscle: "Uncategorized",
              equipment: "Bodyweight",
              difficulty: "Beginner",
              videoUrl: link,
              movementType: ["Push"],
            });
            addedCount++;
          }
        });

        if (data.paging && data.paging.next) {
          page++;
        } else {
          hasMore = false;
        }
      }

      if (addedCount > 0) {
        setExercises(currentExercises);
        const sr = await saveExercises(currentExercises);
        if (sr.success)
          toast.success(
            `Successfully synced ${addedCount} new videos as exercises!`,
          );
        else toast.warning(`Synced ${addedCount} locally — cloud sync failed`);
      } else {
        toast.info("No new videos found to sync.");
      }
    } catch (error: any) {
      toast.error(error.message || "Error syncing with Vimeo");
    } finally {
      setIsSyncing(false);
    }
  };

  const handleAddExercise = () => {
    if (!newExName || !newExMuscle) {
      toast.error("Please fill out name and muscle group.");
      return;
    }
    const newEx = {
      id: newExName.toLowerCase().replace(/\s+/g, "-"),
      name: newExName,
      category: newExCategory,
      muscle: newExMuscle,
      equipment: newExEq,
      difficulty: newExDiff,
      videoUrl: newExVid,
      movementType: newExMovement,
      trackingType: newExTracking,
      movement_pattern: newExTags.movement_pattern ?? null,
      movement_family: newExTags.movement_family ?? null,
      role: newExTags.role ?? null,
      unilateral: newExTags.unilateral ?? null,
      is_compound: newExTags.is_compound ?? null,
      primary_muscles: newExTags.primary_muscles ?? null,
      contraindications: newExTags.contraindications ?? null,
    };
    const updated = [...exercises, newEx];
    setExercises(updated);
    saveExercises(updated).then((r) => {
      if (r.success) toast.success("Exercise added!");
      else toast.warning("Exercise saved locally — cloud sync failed");
    });
    setNewExName("");
    setNewExMuscle("");
    setNewExVid("");
    setNewExTracking(["Weight & Reps"]);
    setNewExTags({});
  };

  const handleDeleteExercise = (id: string) => {
    const updated = exercises.filter((e) => e.id !== id);
    setExercises(updated);
    saveExercises(updated).then((r) => {
      if (r.success) toast.success("Exercise deleted!");
      else toast.warning("Deleted locally — cloud sync failed");
    });
  };

  const handleUpdateExercise = () => {
    if (!editingExercise) return;
    const updated = exercises.map((e) =>
      e.id === editingExercise.id ? editingExercise : e,
    );
    setExercises(updated);
    saveExercises(updated).then((r) => {
      if (!r.success) toast.warning("Updated locally — cloud sync failed");
      else toast.success("Exercise updated!");
    });
    setEditingExercise(null);
  };

  const toArr = (v: any) =>
    Array.isArray(v)
      ? v
      : v == null
        ? []
        : String(v)
            .split(/[;,]/)
            .map((s) => s.trim())
            .filter(Boolean);
  const uniq = (vals: string[]) => [
    "All",
    ...Array.from(new Set(vals)).filter(Boolean).sort(),
  ];

  const filteredLibrary = useMemo(
    () =>
      exercises.filter((ex) => {
        const n = ex.name?.toLowerCase() || "";
        return (
          n.includes(librarySearch.toLowerCase()) &&
          (catF === "All" || toArr(ex.category).includes(catF)) &&
          (muscleF === "All" || ex.muscle === muscleF) &&
          (moveF === "All" || toArr(ex.movementType).includes(moveF)) &&
          (equipF === "All" || ex.equipment === equipF) &&
          (diffF === "All" || ex.difficulty === diffF) &&
          (trackF === "All" || toArr(ex.trackingType).includes(trackF))
        );
      }),
    [exercises, librarySearch, catF, muscleF, moveF, equipF, diffF, trackF],
  );

  // Reset pagination when filters change
  useEffect(() => {
    setExCardLimit(60);
  }, [librarySearch, catF, muscleF, moveF, equipF, diffF, trackF]);

  const catOpts = useMemo(
    () => uniq(exercises.flatMap((ex) => toArr(ex.category))),
    [exercises],
  );
  const muscleOpts = useMemo(
    () => uniq(exercises.map((ex) => ex.muscle)),
    [exercises],
  );
  const moveOpts = useMemo(
    () => uniq(exercises.flatMap((ex) => toArr(ex.movementType))),
    [exercises],
  );
  const equipOpts = useMemo(
    () => uniq(exercises.map((ex) => ex.equipment)),
    [exercises],
  );
  const diffOpts = useMemo(
    () => uniq(exercises.map((ex) => ex.difficulty)),
    [exercises],
  );
  const trackOpts = useMemo(
    () => uniq(exercises.flatMap((ex) => toArr(ex.trackingType))),
    [exercises],
  );

  const handleBulkDelete = () => {
    if (
      !librarySearch &&
      catF === "All" &&
      muscleF === "All" &&
      moveF === "All" &&
      equipF === "All" &&
      diffF === "All" &&
      trackF === "All"
    )
      return;
    if (filteredLibrary.length === 0) return;

    const idsToDelete = filteredLibrary.map((e) => e.id);
    const updated = exercises.filter((e) => !idsToDelete.includes(e.id));
    setExercises(updated);
    saveExercises(updated).then((r) => {
      if (r.success)
        toast.success(`Deleted ${filteredLibrary.length} exercises!`);
      else toast.warning(`Deleted locally — cloud sync failed`);
    });
    setLibrarySearch("");
    setCatF("All");
    setMuscleF("All");
    setMoveF("All");
    setEquipF("All");
    setDiffF("All");
    setTrackF("All");
  };

  const handleExportData = () => exportExercisesData(exercises);
  const handleExportProgramsData = () => exportProgramsData(programs);

  const handleGenerateWorkoutSlots = () => {
    if (newProgType === "session_folder") {
      setProgWorkouts([
        {
          id: `w_${Date.now()}_0`,
          name: `Session 1`,
          exercises: [],
        },
      ]);
    } else {
      const weeks = newProgType === "GroupPT" ? 12 : newProgWeeks;
      const days =
        newProgType === "program"
          ? newProgStream === "Stronger"
            ? 7
            : 5
          : newProgDays;
      const totalWorkouts = weeks * days;
      const newWorkouts = [];
      for (let i = 0; i < totalWorkouts; i++) {
        const week = Math.floor(i / days) + 1;
        const day = (i % days) + 1;
        newWorkouts.push({
          id: `w_${Date.now()}_${i}`,
          name: `Day ${day}`,
          week,
          day,
          exercises: [],
        });
      }
      setProgWorkouts(newWorkouts);
    }
    setSelectedWorkoutIndex(0);
    setSelectedWeek(1);
  };

  const handleAddSession = () => {
    const updatedWorkouts = [...progWorkouts];
    updatedWorkouts.push({
      id: `w_${Date.now()}_${updatedWorkouts.length}`,
      name: `Session ${updatedWorkouts.length + 1}`,
      exercises: [],
    });
    setProgWorkouts(updatedWorkouts);
    setSelectedWorkoutIndex(updatedWorkouts.length - 1);
  };

  const handleAddProgExercise = () => {
    const updatedWorkouts = [...progWorkouts];
    updatedWorkouts[selectedWorkoutIndex] = {
      ...updatedWorkouts[selectedWorkoutIndex],
      exercises: [
        ...updatedWorkouts[selectedWorkoutIndex].exercises,
        {
          id: Date.now(),
          blockType: "Strength",
          name: "",
          sets: 3,
          reps: 10,
          weight: 0,
          rest: 0,
          linkedToNext: false,
          eachSide: false,
          coachingNotes: "",
        },
      ],
    };
    setProgWorkouts(updatedWorkouts);
  };

  const handleAddProgSection = (type: string = "Normal") => {
    const updatedWorkouts = [...progWorkouts];
    let name = type === "Normal" ? "New Section" : `${type} Block`;
    let description = "";
    if (type === "AI Engine") {
      name = "AI Engine Builder";
      description = "30-60 min scalable cardio focus";
    }
    updatedWorkouts[selectedWorkoutIndex] = {
      ...updatedWorkouts[selectedWorkoutIndex],
      exercises: [
        ...updatedWorkouts[selectedWorkoutIndex].exercises,
        {
          id: Date.now(),
          isSection: true,
          name,
          description,
          sectionType: type,
        },
      ],
    };
    setProgWorkouts(updatedWorkouts);
  };

  const handleRemoveProgExercise = (id: number | string) => {
    const updatedWorkouts = [...progWorkouts];
    updatedWorkouts[selectedWorkoutIndex] = {
      ...updatedWorkouts[selectedWorkoutIndex],
      exercises: updatedWorkouts[selectedWorkoutIndex].exercises.filter(
        (e: any) => String(e.id) !== String(id),
      ),
    };
    setProgWorkouts(updatedWorkouts);
  };

  const updateProgExercise = (id: number | string, field: string, val: any) => {
    const updatedWorkouts = [...progWorkouts];
    const session = updatedWorkouts[selectedWorkoutIndex];
    const exIndex = session.exercises.findIndex(
      (e: any) => String(e.id) === String(id),
    );
    updatedWorkouts[selectedWorkoutIndex] = {
      ...session,
      exercises: session.exercises.map((e: any) =>
        String(e.id) === String(id) ? { ...e, [field]: val } : e,
      ),
    };
    // Group PT round-linking: ripple identity + section-flag changes to sibling
    // round-weeks (including pickOne on a finisher section), preserving loading.
    {
      const r = linkRoundField(
        updatedWorkouts,
        session,
        exIndex,
        field,
        val,
        newProgType === "GroupPT",
        linkRounds,
      );
      if (r.propagated) {
        setProgWorkouts(r.workouts);
        if (r.siblings.length)
          toast.success("Updated across weeks " + r.siblings.join(", "));
      } else {
        setProgWorkouts(updatedWorkouts);
      }
    }
  };

  // Multi-field version — patches several fields on one exercise in a single state update (avoids stale-state race).
  const updateProgExerciseFields = (
    id: number | string,
    patch: Record<string, any>,
  ) => {
    const updatedWorkouts = [...progWorkouts];
    const session = updatedWorkouts[selectedWorkoutIndex];
    const exIndex = session.exercises.findIndex(
      (e: any) => String(e.id) === String(id),
    );
    updatedWorkouts[selectedWorkoutIndex] = {
      ...session,
      exercises: session.exercises.map((e: any) =>
        String(e.id) === String(id) ? { ...e, ...patch } : e,
      ),
    };
    // Group PT round-linking: ripple identity + section-flag changes across
    // sibling round-weeks (including pickOne on a finisher section).
    {
      const r = linkRoundFields(
        updatedWorkouts,
        session,
        exIndex,
        patch,
        newProgType === "GroupPT",
        linkRounds,
      );
      if (r.propagated) {
        setProgWorkouts(r.workouts);
        if (r.siblings.length)
          toast.success("Updated across weeks " + r.siblings.join(", "));
      } else {
        setProgWorkouts(updatedWorkouts);
      }
    }
  };

  // Resolve a library exercise's default tracking type as a string array.
  const defaultTrackingFor = (ex: any): string[] =>
    Array.isArray(ex?.trackingType)
      ? ex.trackingType
      : ex?.trackingType
        ? [ex.trackingType]
        : ["Weight & Reps"];

  const onDragEnd = (result: any) => {
    if (!result.destination) return;
    const updatedWorkouts = [...progWorkouts];
    const items = Array.from(updatedWorkouts[selectedWorkoutIndex].exercises);
    const [reorderedItem] = items.splice(result.source.index, 1);
    items.splice(result.destination.index, 0, reorderedItem);
    updatedWorkouts[selectedWorkoutIndex] = {
      ...updatedWorkouts[selectedWorkoutIndex],
      exercises: items,
    };
    setProgWorkouts(updatedWorkouts);
  };

  const handleCopyFromPrevious = () => {
    if (selectedWorkoutIndex === 0) return;
    const updatedWorkouts = [...progWorkouts];
    const previousExercises = JSON.parse(
      JSON.stringify(updatedWorkouts[selectedWorkoutIndex - 1].exercises),
    );
    const newExercises = previousExercises.map((e: any) => ({
      ...e,
      id: Date.now() + Math.random(),
    }));
    updatedWorkouts[selectedWorkoutIndex] = {
      ...updatedWorkouts[selectedWorkoutIndex],
      exercises: newExercises,
    };
    setProgWorkouts(updatedWorkouts);
    toast.success("Copied exercises from previous workout!");
  };

  const handleDuplicateDayTo = (targetWeek: number, targetDay: number) => {
    const updatedWorkouts = [...progWorkouts];
    const currentExercises = JSON.parse(
      JSON.stringify(updatedWorkouts[selectedWorkoutIndex].exercises),
    );
    const newExercises = currentExercises.map((e: any) => ({
      ...e,
      id: Date.now() + Math.random(),
    }));

    const targetIdx = updatedWorkouts.findIndex(
      (w) => w.week === targetWeek && w.day === targetDay,
    );
    if (targetIdx >= 0) {
      updatedWorkouts[targetIdx] = {
        ...updatedWorkouts[targetIdx],
        exercises: newExercises,
      };
      setProgWorkouts(updatedWorkouts);
      toast.success(`Copied to Week ${targetWeek}, Day ${targetDay}!`);
    }
  };

  const handleCopyWeekFromPrevious = () => {
    if (selectedWeek <= 1) return;
    const updatedWorkouts = [...progWorkouts];

    const daysToCopy =
      newProgType === "program"
        ? newProgStream === "Stronger"
          ? 7
          : 5
        : newProgDays;
    for (let d = 1; d <= daysToCopy; d++) {
      const sourceIdx = updatedWorkouts.findIndex(
        (w) => w.week === selectedWeek - 1 && w.day === d,
      );
      const targetIdx = updatedWorkouts.findIndex(
        (w) => w.week === selectedWeek && w.day === d,
      );

      if (sourceIdx >= 0 && targetIdx >= 0) {
        const sourceExercises = JSON.parse(
          JSON.stringify(updatedWorkouts[sourceIdx].exercises),
        );
        updatedWorkouts[targetIdx] = {
          ...updatedWorkouts[targetIdx],
          exercises: sourceExercises.map((e: any) => ({
            ...e,
            id: Date.now() + Math.random(),
          })),
        };
      }
    }

    setProgWorkouts(updatedWorkouts);
    toast.success(`Copied all days from Week ${selectedWeek - 1}!`);
  };

  const handleDuplicateWeekTo = (targetWeek: number) => {
    const maxWeeks = newProgType === "GroupPT" ? 12 : newProgWeeks;
    if (targetWeek === selectedWeek || targetWeek < 1 || targetWeek > maxWeeks)
      return;
    const updatedWorkouts = [...progWorkouts];

    const daysToDup =
      newProgType === "program"
        ? newProgStream === "Stronger"
          ? 7
          : 5
        : newProgDays;
    for (let d = 1; d <= daysToDup; d++) {
      const sourceIdx = updatedWorkouts.findIndex(
        (w) => w.week === selectedWeek && w.day === d,
      );
      const targetIdx = updatedWorkouts.findIndex(
        (w) => w.week === selectedWeek && w.day === d,
      );

      if (sourceIdx >= 0 && targetIdx >= 0) {
        const sourceExercises = JSON.parse(
          JSON.stringify(updatedWorkouts[sourceIdx].exercises),
        );
        updatedWorkouts[targetIdx] = {
          ...updatedWorkouts[targetIdx],
          exercises: sourceExercises.map((e: any) => ({
            ...e,
            id: Date.now() + Math.random(),
          })),
        };
      }
    }

    setProgWorkouts(updatedWorkouts);
    toast.success(`Copied Week ${selectedWeek} to Week ${targetWeek}!`);
  };
  const handleAddWeek = () => {
    const days = daysForProgType(newProgType, newProgStream, newProgDays);
    const r = addProgWeek(
      progWorkouts,
      days,
      progWeekNotes,
      newProgType === "GroupPT" ? 12 : newProgWeeks,
    );
    setProgWorkouts(r.workouts);
    setNewProgWeeks(r.newWeekCount);
    setSelectedWeek(r.newWeek);
    setSelectedDay(1);
    const idx = r.workouts.findIndex(
      (w: any) => Number(w.week) === r.newWeek && Number(w.day) === 1,
    );
    if (idx >= 0) setSelectedWorkoutIndex(idx);
    toast.success(`Added ${weekLabel(r.newWeek)}`);
  };
  const handleAddDay = () => {
    const r = addProgDay(progWorkouts, newProgDays);
    if (r.newDay === newProgDays) return;
    setProgWorkouts(r.workouts);
    setNewProgDays(r.newDay);
    setSelectedDay(r.newDay);
    const idx = r.workouts.findIndex(
      (w: any) => Number(w.week) === selectedWeek && Number(w.day) === r.newDay,
    );
    if (idx >= 0) setSelectedWorkoutIndex(idx);
    toast.success(`Added Day ${r.newDay}`);
  };
  const [repeatTarget, setRepeatTarget] = useState(12);
  const handleRepeatBlock = () => {
    const days = daysForProgType(newProgType, newProgStream, newProgDays);
    const r = repeatProgBlock(
      progWorkouts,
      repeatTarget,
      days,
      progWeekNotes,
      newProgType === "GroupPT" ? 12 : newProgWeeks,
    );
    if (r.toast && !r.blockLen) {
      toast.error(r.toast);
      return;
    }
    if (!r.toast) return;
    setProgWorkouts(r.workouts);
    setNewProgWeeks(r.newWeekCount);
    toast.success(r.toast);
  };

  // ── Rules-based shuffle pool (enrichment alternates first, then tightened fallback) ──
  // Exercise-pool + shuffle helpers live in @/lib/exercisePool (extracted).
  const byName = useByName(exercises);
  const exById = useExById(exercises);
  const sortedExercises = useSortedExercises(exercises);
  const rulesBasedPoolLocal = (libEx: any) =>
    rulesBasedPool(libEx, exercises, enrichment);

  const handleShuffleExercise = (exerciseId: number | string) => {
    const workoutItems = progWorkouts[selectedWorkoutIndex].exercises;
    const itemIdx = workoutItems.findIndex(
      (e: any) => String(e.id) === String(exerciseId),
    );
    const currentEx = workoutItems[itemIdx];
    if (!currentEx || !currentEx.name) return;

    const libEx = exById[String(currentEx.name)];
    if (!libEx) return;

    const role = sectionRole(enclosingSectionName(workoutItems, itemIdx));
    let pool = rulesBasedPool(libEx, exercises, enrichment).filter((e: any) =>
      fitsSection(e, role),
    );
    if (!pool.length) {
      const specific =
        mt(libEx).find((t: string) => /Horizontal|Vertical/.test(t)) ||
        mt(libEx)[0];
      pool = exercises.filter(
        (e: any) =>
          e.id !== libEx.id &&
          fitsSection(e, role) &&
          (!specific || mt(e).includes(specific)),
      );
      if (!pool.length)
        pool = exercises.filter(
          (e: any) => e.id !== libEx.id && fitsSection(e, role),
        );
    }

    if (pool.length > 0) {
      const randomEx = pool[Math.floor(Math.random() * pool.length)];
      const updatedWorkouts = [...progWorkouts];
      updatedWorkouts[selectedWorkoutIndex] = {
        ...updatedWorkouts[selectedWorkoutIndex],
        exercises: workoutItems.map((e: any) =>
          String(e.id) === String(exerciseId)
            ? {
                ...e,
                name: randomEx.id,
                trackingType: defaultTrackingFor(randomEx),
                trackingMode: undefined,
              }
            : e,
        ),
      };
      let finalWorkouts = updatedWorkouts;
      if (linkRounds && newProgType === "GroupPT") {
        const session = updatedWorkouts[selectedWorkoutIndex];
        finalWorkouts = propagateAcrossRounds(
          updatedWorkouts,
          Number(session.week),
          Number(session.day),
          itemIdx,
          { name: randomEx.id, trackingType: defaultTrackingFor(randomEx) },
        );
      }
      setProgWorkouts(finalWorkouts);
      toast.success(`Swapped for ${randomEx.name}`);
      if (linkRounds && newProgType === "GroupPT") {
        const session = updatedWorkouts[selectedWorkoutIndex];
        const sibs = otherRoundWeeks(Number(session.week));
        if (sibs.length)
          toast.success("Updated across weeks " + sibs.join(", "));
      }
    } else {
      toast.error("No matching exercises found to swap with.");
    }
  };

  const handleApplyToWeek = (exerciseId: number | string) => {
    const currentEx = progWorkouts[selectedWorkoutIndex].exercises.find(
      (e: any) => String(e.id) === String(exerciseId),
    );
    if (!currentEx) return;

    const updatedWorkouts = [...progWorkouts];
    let appliedCount = 0;

    const daysToApply =
      newProgType === "program"
        ? newProgStream === "Stronger"
          ? 7
          : 5
        : newProgDays;
    for (let d = 1; d <= daysToApply; d++) {
      if (d === selectedDay) continue;
      const targetIdx = updatedWorkouts.findIndex(
        (w) => w.week === selectedWeek && w.day === d,
      );
      if (targetIdx >= 0) {
        const exIndex = updatedWorkouts[
          selectedWorkoutIndex
        ].exercises.findIndex((e: any) => String(e.id) === String(exerciseId));
        if (updatedWorkouts[targetIdx].exercises[exIndex]) {
          const targetEx = updatedWorkouts[targetIdx].exercises[exIndex];
          if (!targetEx.isSection) {
            updatedWorkouts[targetIdx] = {
              ...updatedWorkouts[targetIdx],
              exercises: updatedWorkouts[targetIdx].exercises.map(
                (e: any, i: number) =>
                  i === exIndex
                    ? {
                        ...e,
                        sets: currentEx.sets,
                        reps: currentEx.reps,
                        distance: currentEx.distance,
                        timeMins: currentEx.timeMins,
                        timeSecs: currentEx.timeSecs,
                        rest: currentEx.rest,
                      }
                    : e,
              ),
            };
            appliedCount++;
          }
        }
      }
    }

    setProgWorkouts(updatedWorkouts);
    toast.success(`Applied settings to ${appliedCount} other days this week!`);
  };

  const handleShuffleAll = () => {
    const updatedWorkouts = [...progWorkouts];
    const workoutItems = updatedWorkouts[selectedWorkoutIndex].exercises;
    let shuffledCount = 0;

    workoutItems.forEach((currentEx: any, idx: number) => {
      if (currentEx.isSection || !currentEx.name) return;

      const libEx = exById[String(currentEx.name)];
      if (!libEx) return;

      const role = sectionRole(enclosingSectionName(workoutItems, idx));
      let pool = rulesBasedPool(libEx, exercises, enrichment).filter((e: any) =>
        fitsSection(e, role),
      );
      if (!pool.length) {
        const specific =
          mt(libEx).find((t: string) => /Horizontal|Vertical/.test(t)) ||
          mt(libEx)[0];
        pool = exercises.filter(
          (e: any) =>
            e.id !== libEx.id &&
            fitsSection(e, role) &&
            (!specific || mt(e).includes(specific)),
        );
        if (!pool.length)
          pool = exercises.filter(
            (e: any) => e.id !== libEx.id && fitsSection(e, role),
          );
      }

      if (pool.length > 0) {
        const randomEx = pool[Math.floor(Math.random() * pool.length)];
        currentEx.name = randomEx.id;
        currentEx.trackingType = defaultTrackingFor(randomEx);
        currentEx.trackingMode = undefined;
        shuffledCount++;
      }
    });

    let finalWorkouts = updatedWorkouts;
    if (linkRounds && newProgType === "GroupPT") {
      const session = updatedWorkouts[selectedWorkoutIndex];
      finalWorkouts = propagateSessionAcrossRounds(
        updatedWorkouts,
        Number(session.week),
        Number(session.day),
        session.exercises,
      );
    }
    setProgWorkouts(finalWorkouts);
    if (shuffledCount > 0) {
      toast.success(`Shuffled ${shuffledCount} exercises!`);
      if (linkRounds && newProgType === "GroupPT") {
        const session = updatedWorkouts[selectedWorkoutIndex];
        const sibs = otherRoundWeeks(Number(session.week));
        if (sibs.length)
          toast.success("Updated across weeks " + sibs.join(", "));
      }
    } else {
      toast.error("No exercises could be shuffled.");
    }
  };

  const handleGenerateEngineWorkout = (sectionId: number) =>
    handleGenerateEngineWorkoutGen(sectionId, {
      anthropicKey,
      exercises,
      progWorkouts,
      selectedWorkoutIndex,
      setIsGeneratingAI,
      setProgWorkouts,
    });

  const handleAddProgram = () => {
    if (!newProgName) {
      toast.error("Please provide a program name.");
      return;
    }
    const week1Start = progWeekNotes[1]?.start_date || newProgStartDate || null;
    if (newProgType === "wow") {
      const wow = {
        id: editingProgramId || `wow_${Date.now()}`,
        name: newProgName,
        description: newProgDesc,
        score_type: wowScoreType,
        scaled_allowed: wowScaledAllowed,
        week_start: wowWeekStart,
        exercises:
          progWorkouts[0]?.exercises?.map((e: any) => mapProgramExercise(e)) ||
          [],
      };
      saveWorkoutOfWeek(wow).then(async (r) => {
        if (r.success) {
          toast.success(editingProgramId ? "WOW updated!" : "WOW created!");
          setWows(await getWorkoutsOfWeek());
          setEditingProgramId(null);
          setNewProgName("");
          setNewProgDesc("");
          setProgWorkouts([]);
          setActiveTab("wow");
        } else {
          toast.error("Failed to save WOW: " + r.error?.message);
        }
      });
    } else {
      // Plan gating: if the generated sessions carry `plans` (Stronger), this is a
      // plans-mode programme. Derive planStructure (sessions per plan) from week 1.
      // A genuine plans programme has EVERY session tagged with `plans`. An old
      // minDays programme that merely picked up a stray plans tag (e.g. leftover
      // contamination) must NOT be flipped to plans — that would brick its save.
      // So: treat as plans only when every session is tagged, OR the programme was
      // already a plans programme (so a partially-tagged edit is flagged by the
      // validator rather than silently downgraded).
      const taggedCount = progWorkouts.filter(
        (w: any) => Array.isArray(w.plans) && w.plans.length,
      ).length;
      const origProg = editingProgramId
        ? programs.find((p) => p.id === editingProgramId)
        : null;
      const wasPlans = (origProg as any)?.gatingMode === "plans";
      const isPlans =
        taggedCount > 0 &&
        (taggedCount === progWorkouts.length || wasPlans);
      const planStructure = (() => {
        if (!isPlans) return undefined;
        const firstWeek = progWorkouts[0]?.week ?? 1;
        const counts: Record<string, number> = {};
        for (const w of progWorkouts.filter((x: any) => x.week === firstWeek))
          for (const p of w.plans || [])
            counts[String(p)] = (counts[String(p)] || 0) + 1;
        return { plans: counts };
      })();
      const newProg = {
        id: editingProgramId || "p_" + Date.now(),
        name: newProgName,
        description: newProgDesc,
        stream: newProgStream,
        category: newProgCategory || guessCategory(newProgName),
        start_date: week1Start,
        coverImage: newProgCover,
        type: newProgType,
        gatingMode: isPlans ? "plans" : "minDays",
        planStructure,
        weeks:
          newProgType === "GroupPT"
            ? 12
            : Number(newProgWeeks) > 0
              ? newProgWeeks
              : deriveWeekMeta(progWorkouts, newProgType).weeks,
        daysPerWeek:
          newProgType === "GroupPT"
            ? 6
            : Number(newProgDays) > 0
              ? newProgDays
              : deriveWeekMeta(progWorkouts, newProgType).daysPerWeek,
        weekNotes: progWeekNotes,
        workouts: progWorkouts.map((w) => {
          const exercises = w.exercises.map((e: any) =>
            mapProgramExercise(e, resolveTrackingType(e, w.exercises)),
          );
          applyWarmupFireupSupersets(exercises);
          return {
            name: w.name,
            week: w.week,
            day: w.day,
            minDays: w.minDays,
            dayCounts: w.dayCounts,
            // Only carry plan tags on a real plans programme; strip stray tags
            // off a minDays programme so it saves clean and stays minDays.
            plans: isPlans ? w.plans : undefined,
            planOrder: isPlans ? w.planOrder : undefined,
            date: w.date,
            exercises,
          };
        }),
      };

      // Plans-mode programmes are validated against their own planStructure before
      // save (minDays programmes skip this). Reject with a clear message.
      const planErrors = validatePlansProgram(newProg);
      if (planErrors.length) {
        toast.error("Plan structure invalid: " + planErrors[0]);
        console.warn("Plan validation errors:", planErrors);
        return;
      }

      let updated;
      if (editingProgramId) {
        updated = programs.map((p) =>
          p.id === editingProgramId ? newProg : p,
        );
      } else {
        updated = [...programs, newProg];
      }

      setPrograms(updated);
      const isEdit = !!editingProgramId;
      savePrograms(updated).then(async (r) => {
        if (!r.success) {
          toast.warning(
            "Saved locally — cloud sync failed. It will retry automatically.",
          );
          return;
        }
        toast.success(isEdit ? "Program updated!" : "Program added!");
        // Reload-from-DB verification: read back what ACTUALLY landed in the
        // database and compare to what we saved, so a silent partial/degraded
        // save (e.g. sessions or plans dropped) is surfaced immediately instead
        // of discovered later.
        try {
          const expectedSessions = (newProg.workouts || []).length;
          const expectPlans = newProg.gatingMode === "plans";
          const { data: saved } = await supabase
            .from("programs")
            .select('workouts, "gatingMode"')
            .eq("id", newProg.id)
            .maybeSingle();
          const got = (saved?.workouts as any[]) || [];
          const problems: string[] = [];
          if (got.length !== expectedSessions)
            problems.push(`sessions ${got.length}/${expectedSessions}`);
          if (expectPlans) {
            if ((saved as any)?.gatingMode !== "plans") problems.push("gatingMode lost");
            const missingPlans = got.some((w: any) => !Array.isArray(w.plans) || !w.plans.length);
            if (missingPlans) problems.push("plan tags dropped");
          }
          if (problems.length) {
            console.error("Programme save verification FAILED:", problems, newProg.id);
            toast.error(
              `Saved, but the database copy looks wrong (${problems.join(", ")}). Don't rely on it — tell your developer.`,
              { duration: 12000 },
            );
          }
        } catch (e) {
          console.warn("save verification skipped:", e);
        }
      });
    }

    setNewProgName("");
    setNewProgDesc("");
    setNewProgStream("Foundations");
    setNewProgCategory("Foundations");
    setNewProgStartDate("");
    setNewProgDays(5);
    setNewProgCover("");
    setProgWorkouts([]);
    setProgWeekNotes({});
    editingProgramIdRef.current = null;
    setEditingProgramId(null);
  };

  const handleEditProgram = (prog: any) => {
    editingProgramIdRef.current = prog.id;
    setEditingProgramId(prog.id);
    setNewProgName(prog.name);
    setNewProgDesc(prog.description || "");
    setNewProgStream(prog.stream || "Fusion");
    setNewProgCategory(prog.category || guessCategory(prog.name || ""));
    setNewProgStartDate(prog.start_date || "");
    setNewProgCover(prog.coverImage || "");
    setNewProgType(
      (prog.type as "program" | "session_folder" | "GroupPT") || "program",
    );
    // Derive length + days from the saved row, with type-aware fallbacks and an
    // inference safety net (highest day present) so the editor never hides days.
    const inferredDays =
      Array.isArray(prog.workouts) && prog.workouts.length
        ? Math.max(
            0,
            ...prog.workouts
              .filter((w: any) => (w.exercises?.length ?? 0) > 0)
              .map((w: any) => Number(w.day) || 1),
          )
        : 0;
    const defaultDays =
      prog.type === "GroupPT" ? 6 : prog.stream === "Stronger" ? 7 : 5;
    setNewProgWeeks(prog.type === "GroupPT" ? 12 : prog.weeks || 4);
    setNewProgDays(
      prog.type === "GroupPT"
        ? 6
        : prog.daysPerWeek || inferredDays || defaultDays,
    );
    const loadedNotes = prog.weekNotes || {};
    const normalizedNotes: Record<number, any> = {};
    Object.keys(loadedNotes).forEach((k) => {
      const key = Number(k);
      if (typeof loadedNotes[key] === "string") {
        normalizedNotes[key] = { notes: loadedNotes[key] };
      } else {
        normalizedNotes[key] = loadedNotes[key] || {};
      }
    });
    setProgWeekNotes(normalizedNotes);

    const workouts = prog.workouts?.length
      ? prog.workouts.map((w: any, idx: number) => ({
          id: `w_${Date.now()}_${idx}`,
          name: w.name,
          week: w.week,
          day: w.day,
          minDays: w.minDays,
          dayCounts: w.dayCounts,
          // Plan gating: MUST carry these through the editor, else opening + saving
          // a plans-mode programme strips them and reverts it to minDays.
          plans: w.plans,
          planOrder: w.planOrder,
          date: w.date,
          exercises: w.exercises.map((e: any, eIdx: number) => ({
            id: Date.now() + eIdx + Math.random(),
            ...mapProgramExercise(e, e.trackingType || undefined),
          })),
        }))
      : [];

    // Backfill: if any exercise has a missing/empty trackingType, resolve it
    // from the library now so the saved programme is member-independent. This
    // is a one-touch self-correction — the next save bakes it permanently.
    let needsBackfill = false;
    const backfilled = workouts.map((w: any) => ({
      ...w,
      exercises: (w.exercises || []).map((e: any) => {
        const tt = e.trackingType;
        const hasTT =
          (Array.isArray(tt) && tt.length > 0) ||
          (typeof tt === "string" && tt.trim());
        if (!hasTT) {
          needsBackfill = true;
          return {
            ...e,
            trackingType: resolveTrackingType(e, exercises),
          };
        }
        return e;
      }),
    }));
    setProgWorkouts(backfilled);
    if (needsBackfill) {
      // Persist the backfilled tracking types so members get them immediately.
      const progId = prog.id;
      const allProgs = programs.map((p) =>
        p.id === progId ? { ...p, workouts: backfilled } : p,
      );
      setPrograms(allProgs);
      savePrograms(allProgs);
    }
    setSelectedWorkoutIndex(0);
    setProgViewMode("day");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleDeleteProgram = async (id: string) => {
    const updated = programs.filter((p) => p.id !== id);
    setPrograms(updated);
    bigSet("fittrack_programs", JSON.stringify(updated));
    const res = await deleteProgramRow(id);
    toast[res.success ? "success" : "error"](
      res.success ? "Program deleted" : "Delete failed",
    );
  };

  const handleDuplicateProgram = (id: string) => {
    const programToDuplicate = programs.find((p) => p.id === id);
    if (!programToDuplicate) return;

    const newProg = {
      ...programToDuplicate,
      id: "p_" + Date.now(),
      name: `${programToDuplicate.name} (Copy)`,
    };

    const updated = [...programs, newProg];
    setPrograms(updated);
    savePrograms(updated).then((r) => {
      if (r.success) toast.success("Program duplicated!");
      else
        toast.warning(
          "Duplicated locally — cloud sync failed. It will retry automatically.",
        );
    });
  };

  const handleSendBroadcast = async () => {
    if (!notifTitle || !notifMessage) {
      toast.error("Please fill in both title and message.");
      return;
    }
    setIsSendingNotif(true);
    try {
      await Promise.all(
        members.map((m) => sendNotification(m.id, notifTitle, notifMessage)),
      );
      toast.success("Broadcast notification sent!");
      setNotifTitle("");
      setNotifMessage("");
    } catch (error) {
      toast.error("Failed to send notification.");
    } finally {
      setIsSendingNotif(false);
    }
  };

  const handleDownloadSource = async () => {
    setIsZipping(true);
    try {
      toast.info("Bundling files... this might take a few seconds.");
      const zip = new JSZip();

      const srcFiles = import.meta.glob("/src/**/*", { query: "?raw" });
      const publicFiles = import.meta.glob("/public/**/*", { query: "?raw" });
      const rootFiles = import.meta.glob("/*.{html,json,js,ts,md,cjs,mjs}", {
        query: "?raw",
      });

      const allFiles: Record<string, any> = {
        ...srcFiles,
        ...publicFiles,
        ...rootFiles,
      };
      let fileCount = 0;

      for (const path in allFiles) {
        try {
          const module = await (
            allFiles[path] as () => Promise<{ default: string }>
          )();
          const content = module.default;
          const cleanPath = path.startsWith("/") ? path.slice(1) : path;
          zip.file(cleanPath, content);
          fileCount++;
        } catch (e) {
          console.warn(`Could not read ${path}`, e);
        }
      }

      if (fileCount === 0) {
        throw new Error("No files found to bundle.");
      }

      const blob = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "fittrack-source.zip";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success(`Source code downloaded! (${fileCount} files)`);
    } catch (error) {
      console.error(error);
      toast.error("Failed to download source code.");
    } finally {
      setIsZipping(false);
    }
  };

  const autoSaveProgram = async (workoutsToSave: any[]) => {
    const progId =
      editingProgramIdRef.current || editingProgramId || "p_" + Date.now();
    editingProgramIdRef.current = progId; // synchronous — every loop iteration reuses it
    if (!editingProgramId) setEditingProgramId(progId);
    const week1Start = progWeekNotes[1]?.start_date || newProgStartDate || null;
    const newProg = {
      id: progId,
      name: newProgName || "Untitled AI Program",
      description: newProgDesc,
      stream: newProgStream,
      category: newProgCategory || guessCategory(newProgName || ""),
      start_date: week1Start,
      coverImage: newProgCover,
      type: newProgType,
      weeks:
        newProgType === "GroupPT"
          ? 12
          : Number(newProgWeeks) > 0
            ? newProgWeeks
            : deriveWeekMeta(workoutsToSave, newProgType).weeks,
      daysPerWeek:
        newProgType === "GroupPT"
          ? 6
          : Number(newProgDays) > 0
            ? newProgDays
            : deriveWeekMeta(workoutsToSave, newProgType).daysPerWeek,
      weekNotes: progWeekNotes,
      workouts: workoutsToSave.map((w) => {
        const exercises = w.exercises.map((e: any) =>
          mapProgramExercise(e, resolveTrackingType(e, w.exercises)),
        );
        applyWarmupFireupSupersets(exercises);
        return {
          name: w.name,
          week: w.week,
          day: w.day,
          minDays: w.minDays,
          dayCounts: w.dayCounts,
          date: w.date,
          exercises,
        };
      }),
    };

    const exists = programs.some((p) => p.id === progId);
    let updated;
    if (exists) {
      updated = programs.map((p) => (p.id === progId ? newProg : p));
    } else {
      updated = [...programs, newProg];
    }
    setPrograms(updated);
    const result = await savePrograms(updated);
    if (!result.success)
      toast.warning(
        "AI programme saved locally — cloud sync failed. It will retry automatically.",
      );
    return result;
  };

  const [genProgress, setGenProgress] = useState<string | null>(null);

  const mergeCells = (grid: any[], cells: any[]) => {
    const next = [...grid];
    for (const c of cells) {
      const i = next.findIndex((x) => x.week === c.week && x.day === c.day);
      if (i !== -1) {
        next[i] = {
          ...next[i],
          exercises: c.exercises,
          ...(c.name && { name: c.name }),
          ...(c.dayCounts && { dayCounts: c.dayCounts }),
          ...(c.minDays && { minDays: c.minDays }),
        };
      } else {
        next.push({
          ...c,
          id: `w_${Date.now()}_${Math.random()}`,
          name: c.name || `Week ${c.week}, Day ${c.day}`,
        });
      }
    }
    return next;
  };

  const streamCfg = () => ({
    weeks: newProgWeeks,
    days: newProgType === "program" ? 5 : newProgDays,
    stream: newProgStream,
  });
  const exPayload = () => {
    const pool =
      newProgStream === "Foundations"
        ? exercises.filter(
            (ex) => String(ex.difficulty || "").toLowerCase() === "beginner",
          )
        : exercises;
    return pool.map((ex) => ({
      id: ex.id,
      name: ex.name,
      category: ex.category,
      movementType: ex.movementType,
      equipment: ex.equipment,
      difficulty: ex.difficulty,
    }));
  };

  const handleGenerateQuick = async () => {
    setIsGeneratingAI(true);
    let grid = [...progWorkouts];
    let previousWeekWorkouts: any[] = [];
    const previousProgramWorkouts =
      programs.find(
        (p: any) => p.type !== "GroupPT" && p.id !== editingProgramId,
      )?.workouts || [];
    const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
    const generateWeekWithRetry = async (
      w: number,
      tries = 3,
    ): Promise<any[]> => {
      let lastErr;
      for (let i = 0; i < tries; i++) {
        try {
          const { data, error } = await supabase.functions.invoke(
            "generate-workout",
            {
              body: {
                action: "week",
                program: streamCfg(),
                currentWorkouts: [],
                week: w,
                exercises: exPayload(),
                previousWeekWorkouts,
                previousProgramWorkouts,
              },
            },
          );
          if (error) throw new Error(error.message);
          if (data?.error) throw new Error(data.error);
          return data.workouts || [];
        } catch (e) {
          lastErr = e;
          await sleep(2000 * (i + 1));
        }
      }
      throw lastErr;
    };
    try {
      const failed: number[] = [];
      for (let w = 1; w <= newProgWeeks; w++) {
        setGenProgress(`Quick draft — week ${w}/${newProgWeeks}…`);
        let cells: any[] = [];
        try {
          cells = await generateWeekWithRetry(w);
        } catch {
          failed.push(w);
          continue;
        }
        cells.forEach((c: any) => {
          if (c.exercises) {
            c.exercises = fixWarmup(c.exercises, c.day - 1, exercises);
            applyWarmupFireupSupersets(c.exercises);
          }
        });
        grid = mergeCells(grid, cells);
        previousWeekWorkouts = cells;
        setProgWorkouts([...grid]);
      }
      await autoSaveProgram(grid);
      if (failed.length)
        toast.warning(
          `Generated, but weeks ${failed.join(", ")} failed — re-run to fill them.`,
        );
      else toast.success("Quick draft generated!");
    } catch (e: any) {
      toast.error(`Generation failed: ${e.message}`);
    } finally {
      setIsGeneratingAI(false);
      setGenProgress(null);
    }
  };

  const handleGenerateFullAI = async () => {
    setIsGeneratingAI(true);
    let grid = [...progWorkouts];
    const byWeek = (w: number) => grid.filter((c) => c.week === w);

    const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

    const generateCellWithRetry = async (bodyPayload: any, tries = 3) => {
      let lastErr;
      for (let i = 0; i < tries; i++) {
        try {
          const { data, error } = await supabase.functions.invoke(
            "generate-workout",
            { body: bodyPayload },
          );
          if (error) throw new Error(error.message);
          if (data?.error) throw new Error(data.error);
          const cell = (data.workouts || [])[0];
          if (cell?.exercises) {
            cell.exercises = fixWarmup(cell.exercises, cell.day - 1, exercises);
            applyWarmupFireupSupersets(cell.exercises);
          }
          return cell;
        } catch (e) {
          lastErr = e;
          await sleep(2000 * (i + 1));
        }
      }
      throw lastErr;
    };

    try {
      let generatedCount = 0;
      const previousProgramWorkouts =
        programs.find(
          (p: any) => p.type !== "GroupPT" && p.id !== editingProgramId,
        )?.workouts || [];
      for (let w = 1; w <= newProgWeeks; w++) {
        const previousWeekWorkouts = w > 1 ? byWeek(w - 1) : [];
        const daysToGen =
          newProgType === "program"
            ? newProgStream === "Stronger"
              ? 7
              : 5
            : newProgDays;
        for (let d = 1; d <= daysToGen; d++) {
          const existingCell = grid.find((c) => c.week === w && c.day === d);
          if (
            existingCell &&
            existingCell.exercises &&
            existingCell.exercises.length > 0
          ) {
            continue;
          }

          setGenProgress(`Full AI plan — week ${w}, day ${d}…`);
          const cell = await generateCellWithRetry({
            action: "single",
            program: streamCfg(),
            currentWorkouts: [],
            week: w,
            day: d,
            exercises: exPayload(),
            previousWeekWorkouts,
            weekSoFar: byWeek(w),
            previousProgramWorkouts,
          });

          if (cell) {
            grid = mergeCells(grid, [cell]);
            setProgWorkouts([...grid]);
            await autoSaveProgram(grid);
            generatedCount++;
          }
          await sleep(600);
        }
      }
      if (generatedCount > 0) {
        toast.success("Full AI plan generated!");
      } else {
        toast.info("Program is already fully generated.");
      }
    } catch (e: any) {
      toast.error(`Generation failed: ${e.message}`);
    } finally {
      setIsGeneratingAI(false);
      setGenProgress(null);
    }
  };

  const handleEdgeFunctionAI = async (
    workoutIndex: number | null,
    action: "generate" | "regenerate" | "edit",
  ) => {
    setIsGeneratingAI(true);
    const previousProgramWorkouts =
      programs.find(
        (p: any) => p.type !== "GroupPT" && p.id !== editingProgramId,
      )?.workouts || [];
    try {
      const t = progWorkouts[workoutIndex ?? -1];
      const wk = t?.week,
        dy = t?.day;
      const previousWeekWorkouts =
        wk && wk > 1 ? progWorkouts.filter((c: any) => c.week === wk - 1) : [];
      const weekSoFar = wk
        ? progWorkouts.filter((c: any) => c.week === wk && c.day !== dy)
        : [];

      const { data, error } = await supabase.functions.invoke(
        "generate-workout",
        {
          body: {
            action: "single",
            program: streamCfg(),
            targetWorkoutIndex: workoutIndex,
            currentWorkouts: progWorkouts,
            exercises: exPayload(),
            previousWeekWorkouts,
            weekSoFar,
            previousProgramWorkouts,
          },
        },
      );

      if (error) throw new Error(error.message || "Failed to generate workout");
      if (!data || !data.workouts)
        throw new Error("No workouts returned from AI");

      const workouts = data.workouts;
      workouts.forEach((c: any) => {
        if (c.exercises) {
          c.exercises = fixWarmup(c.exercises, c.day - 1, exercises);
          applyWarmupFireupSupersets(c.exercises);
        }
      });

      setProgWorkouts(workouts);
      await autoSaveProgram(workouts);
      toast.success(`AI successfully completed: ${action}!`);
    } catch (err: any) {
      console.error(err);
      toast.error(`AI Generation failed: ${err.message}`);
    } finally {
      setIsGeneratingAI(false);
    }
  };

  const GROUP_PT_WEEKS = 12;
  const [genCycle, setGenCycle] = useState(0);

  async function callGroupGen(body: any) {
    const { data, error } = await supabase.functions.invoke(
      "generate-group-pt",
      { body },
    );
    if (error) throw new Error(error.message);
    if (data?.error) throw new Error(data.error);
    const cells = data.workouts || [];
    cells.forEach((c: any) => {
      if (c.exercises) {
        c.exercises = fixWarmup(c.exercises, c.day - 1, exercises);
        applyWarmupFireupSupersets(c.exercises);
      }
    });
    return cells;
  }

  const _grpSleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

  // Per-day call with retry — each day is a fast ~15-40s call (can't time out).
  async function genGroupDay(body: any, tries = 3): Promise<any[]> {
    let lastErr: any;
    for (let i = 0; i < tries; i++) {
      try {
        return await callGroupGen(body);
      } catch (e: any) {
        lastErr = e;
        await _grpSleep(1500 * (i + 1));
      }
    }
    throw lastErr;
  }

  async function generateGroupBlock() {
    setIsGeneratingAI(true);
    let grid = progWorkouts;
    const previousBlock =
      programs.find(
        (p: any) => p.type === "GroupPT" && p.id !== editingProgramId,
      )?.workouts || [];
    const failed: string[] = [];
    try {
      for (let cw = 1; cw <= 4; cw++) {
        setGenCycle(cw);
        for (let d = 1; d <= newProgDays; d++) {
          try {
            grid = await genGroupDay({
              action: "day",
              program: { weeks: GROUP_PT_WEEKS, days: newProgDays },
              currentWorkouts: grid,
              exercises: exPayload(),
              cycleWeek: cw,
              day: d,
              stampRounds: true,
              previousBlockWorkouts: previousBlock,
            });
            setProgWorkouts([...grid]);
            await autoSaveProgram(grid);
          } catch {
            failed.push(`W${cw}D${d}`);
          }
        }
      }
      if (failed.length) {
        toast.warning(
          `Generated, but ${failed.join(", ")} failed — press Generate again to fill gaps.`,
        );
      } else {
        toast.success("Group PT block generated successfully!");
      }
    } finally {
      setIsGeneratingAI(false);
      setGenCycle(0);
    }
  }

  async function regenerateGroupCell(index: number) {
    setIsGeneratingAI(true);
    const previousGroupPTProgram = programs.find(
      (p: any) => p.type === "GroupPT" && p.id !== editingProgramId,
    );
    const previousBlock = previousGroupPTProgram?.workouts || [];

    try {
      const updated = await callGroupGen({
        action: "single",
        program: { weeks: GROUP_PT_WEEKS, days: newProgDays },
        currentWorkouts: progWorkouts,
        exercises: exPayload(),
        targetWorkoutIndex: index,
        previousBlockWorkouts: previousBlock,
      });
      setProgWorkouts(updated);
      await autoSaveProgram(updated);
      toast.success("Session regenerated!");
    } catch (e: any) {
      toast.error("Regenerate failed: " + e.message);
    } finally {
      setIsGeneratingAI(false);
    }
  }

  async function generateGroupTestWeek() {
    setIsGeneratingAI(true);
    let grid = progWorkouts;
    try {
      for (let d = 1; d <= newProgDays; d++) {
        setGenCycle(d);
        grid = await genGroupDay({
          action: "day",
          program: { weeks: GROUP_PT_WEEKS, days: newProgDays },
          currentWorkouts: grid,
          exercises: exPayload(),
          cycleWeek: 1,
          day: d,
          stampRounds: false,
        });
        setProgWorkouts([...grid]);
        await autoSaveProgram(grid);
      }
      toast.success("Test week generated — review Week 1.");
    } catch (e: any) {
      toast.error(`Test week failed: ${e?.message ?? e}`);
    } finally {
      setIsGeneratingAI(false);
      setGenCycle(0);
    }
  }

  const handleDeleteWow = async (id: string) => {
    if (!confirm("Are you sure you want to delete this Workout of the Week?"))
      return;
    const { error } = await supabase
      .from("workout_of_week")
      .delete()
      .eq("id", id);
    if (!error) {
      toast.success("WOW deleted");
      setWows(await getWorkoutsOfWeek());
    } else {
      toast.error(`Failed to delete WOW: ${error.message}`);
    }
  };

  return (
    <div className="flex-1 space-y-6 p-8 pt-6 max-w-5xl mx-auto w-full">
      <div className="flex items-center justify-between space-y-2">
        <h2 className="text-4xl font-heading tracking-wider">Staff Hub</h2>
        <div className="flex gap-2 shrink-0">
          <Button
            variant="outline"
            onClick={() => navigate("/admin/foods")}
            className="gap-2"
          >
            <Utensils className="h-4 w-4" /> Food Database
          </Button>
          <Button
            variant="outline"
            onClick={() => navigate("/admin/newsletters")}
            className="gap-2"
          >
            <Newspaper className="h-4 w-4" /> Newsletters
          </Button>
          <Button onClick={() => navigate("/checkin")} className="gap-2">
            <QrCode className="h-4 w-4" /> Check-in Kiosk
          </Button>
        </div>
      </div>

      <Tabs
        value={activeTab}
        onValueChange={(v) => {
          setActiveTab(v);
          ensureTabData(v);
        }}
        className="w-full"
      >
        <TabsList className="flex w-full max-w-[1300px] overflow-x-auto justify-start h-auto p-1">
          <TabsTrigger value="today">Today</TabsTrigger>
          <TabsTrigger value="numbers">Numbers</TabsTrigger>
          <TabsTrigger value="finance">Finance</TabsTrigger>
          <TabsTrigger value="contact">Contact</TabsTrigger>
          <TabsTrigger value="planner">Planner</TabsTrigger>
          <TabsTrigger value="checklists">Checklists</TabsTrigger>
          <TabsTrigger value="faults">Faults</TabsTrigger>
          <TabsTrigger value="stock">Stock</TabsTrigger>
          <TabsTrigger value="exercises">Manage Exercises</TabsTrigger>
          <TabsTrigger value="programs">Manage Programs</TabsTrigger>
          <TabsTrigger value="wow">Workout of the Week</TabsTrigger>
          <TabsTrigger value="calendar">Calendar</TabsTrigger>
          <TabsTrigger value="display">TV Display</TabsTrigger>
          <TabsTrigger value="members">Members</TabsTrigger>
          <TabsTrigger value="nutrition">Nutrition</TabsTrigger>
          <TabsTrigger value="accountability">Accountability</TabsTrigger>
          <TabsTrigger value="ai-coach">AI Coach</TabsTrigger>
          <TabsTrigger value="notifications">Notifications</TabsTrigger>
          <TabsTrigger value="integrations">Integrations</TabsTrigger>
          <TabsTrigger value="settings">Settings</TabsTrigger>
          <TabsTrigger value="insights">Insights</TabsTrigger>
          <TabsTrigger value="calllists">Call Lists</TabsTrigger>
          <TabsTrigger value="parq">PAR-Q</TabsTrigger>
        </TabsList>
        <TabsContent value="today" className="space-y-6 mt-6">
          <XmasChallengeStaff staffSecret={staffSecret} />
          <StaffTodayFeed staffSecret={staffSecret} onGoto={setActiveTab} />
        </TabsContent>
        <TabsContent value="numbers" className="space-y-6 mt-6">
          <NumbersDashboard staffSecret={staffSecret} />
        </TabsContent>
        <TabsContent value="finance" className="space-y-6 mt-6">
          <FinanceTab staffSecret={staffSecret} />
        </TabsContent>
        <TabsContent value="contact" className="space-y-6 mt-6">
          <ContactHub staffSecret={staffSecret} />
        </TabsContent>
        <TabsContent value="planner" className="space-y-6 mt-6">
          <StaffPlanner staffSecret={staffSecret} />
        </TabsContent>
        <TabsContent value="checklists" className="space-y-6 mt-6">
          <DailyChecklists />
        </TabsContent>
        <TabsContent value="faults" className="space-y-6 mt-6">
          <FaultReportCentre />
        </TabsContent>
        <TabsContent value="stock" className="space-y-6 mt-6">
          <SuppliesBoard />
        </TabsContent>
        <TabsContent value="exercises" className="space-y-6 mt-6">
          <Card className="bg-card border-border">
            <CardHeader>
              <CardTitle>Add New Exercise</CardTitle>
              <CardDescription>
                Add a new exercise to the global library.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Name</Label>
                  <Input
                    value={newExName}
                    onChange={(e) => {
                      setNewExName(e.target.value);
                      const g = guessTagsFromName(e.target.value);
                      setNewExTags((prev: any) => ({ ...g, ...prev }));
                    }}
                    placeholder="e.g. Incline Press"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Categories (Block Types)</Label>
                  <div className="flex flex-wrap gap-4 pt-2">
                    {["Strength", "Cardio", "Mobility", "Activation"].map(
                      (cat) => (
                        <div key={cat} className="flex items-center space-x-2">
                          <Checkbox
                            id={`new-cat-${cat}`}
                            checked={newExCategory.includes(cat)}
                            onCheckedChange={(checked) => {
                              if (checked)
                                setNewExCategory([...newExCategory, cat]);
                              else
                                setNewExCategory(
                                  newExCategory.filter((c) => c !== cat),
                                );
                            }}
                          />
                          <label
                            htmlFor={`new-cat-${cat}`}
                            className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                          >
                            {cat}
                          </label>
                        </div>
                      ),
                    )}
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Muscle Group</Label>
                  <Input
                    value={newExMuscle}
                    onChange={(e) => setNewExMuscle(e.target.value)}
                    placeholder="e.g. Chest"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Movement Type</Label>
                  <div className="flex flex-wrap gap-4 pt-2">
                    {MOVEMENT_TYPES.map((m) => (
                      <div key={m} className="flex items-center space-x-2">
                        <Checkbox
                          id={`new-mov-${m}`}
                          checked={newExMovement.includes(m)}
                          onCheckedChange={(checked) => {
                            if (checked)
                              setNewExMovement([...newExMovement, m]);
                            else
                              setNewExMovement(
                                newExMovement.filter((v) => v !== m),
                              );
                          }}
                        />
                        <label
                          htmlFor={`new-mov-${m}`}
                          className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                        >
                          {m}
                        </label>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Equipment</Label>
                  <Select value={newExEq} onValueChange={setNewExEq}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Barbell">Barbell</SelectItem>
                      <SelectItem value="Dumbbell">Dumbbell</SelectItem>
                      <SelectItem value="Kettlebell">Kettlebell</SelectItem>
                      <SelectItem value="Machine">Machine</SelectItem>
                      <SelectItem value="Bodyweight">Bodyweight</SelectItem>
                      <SelectItem value="Cable">Cable</SelectItem>
                      <SelectItem value="Bands">Bands</SelectItem>
                      <SelectItem value="Wall Balls">Wall Balls</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Difficulty</Label>
                  <Select value={newExDiff} onValueChange={setNewExDiff}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Beginner">Beginner</SelectItem>
                      <SelectItem value="Intermediate">Intermediate</SelectItem>
                      <SelectItem value="Advanced">Advanced</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Tracking Style</Label>
                  <div className="flex flex-wrap gap-4 pt-2">
                    {TRACKING_TYPES.map((t) => (
                      <div key={t} className="flex items-center space-x-2">
                        <Checkbox
                          id={`new-track-${t}`}
                          checked={newExTracking.includes(t)}
                          onCheckedChange={(checked) => {
                            if (checked)
                              setNewExTracking([...newExTracking, t]);
                            else
                              setNewExTracking(
                                newExTracking.filter((v) => v !== t),
                              );
                          }}
                        />
                        <label
                          htmlFor={`new-track-${t}`}
                          className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                        >
                          {t}
                        </label>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="space-y-2 md:col-span-2">
                  <Label>Video URL (Vimeo embedded link)</Label>
                  <Input
                    value={newExVid}
                    onChange={(e) => setNewExVid(e.target.value)}
                    placeholder="e.g. https://player.vimeo.com/video/147173661"
                  />
                </div>
                <div className="md:col-span-2">
                  <ExerciseTagsEditor
                    value={newExTags}
                    onChange={(patch) =>
                      setNewExTags((prev: any) => ({ ...prev, ...patch }))
                    }
                    existingFamilies={exercises
                      .map((e: any) => e.movement_family)
                      .filter(Boolean)}
                  />
                </div>
              </div>
              <Button onClick={handleAddExercise} className="gap-2">
                <Plus className="h-4 w-4" /> Add Exercise
              </Button>
            </CardContent>
          </Card>

          <div className="flex flex-col gap-4 mt-6 mb-4">
            <div className="flex flex-col sm:flex-row gap-4 items-center flex-wrap">
              <Input
                placeholder="Search exercises to edit or delete..."
                value={librarySearch}
                onChange={(e) => setLibrarySearch(e.target.value)}
                className="max-w-md w-full sm:w-auto"
              />

              <Select value={catF} onValueChange={setCatF}>
                <SelectTrigger className="w-full sm:w-[150px]">
                  <SelectValue placeholder="Category" />
                </SelectTrigger>
                <SelectContent>
                  {catOpts.map((o) => (
                    <SelectItem key={o} value={o}>
                      {o === "All" ? "All Categories" : o}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={muscleF} onValueChange={setMuscleF}>
                <SelectTrigger className="w-full sm:w-[150px]">
                  <SelectValue placeholder="Muscle Group" />
                </SelectTrigger>
                <SelectContent>
                  {muscleOpts.map((o) => (
                    <SelectItem key={o} value={o}>
                      {o === "All" ? "All Muscles" : o}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={moveF} onValueChange={setMoveF}>
                <SelectTrigger className="w-full sm:w-[150px]">
                  <SelectValue placeholder="Movement Type" />
                </SelectTrigger>
                <SelectContent>
                  {moveOpts.map((o) => (
                    <SelectItem key={o} value={o}>
                      {o === "All" ? "All Movements" : o}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={equipF} onValueChange={setEquipF}>
                <SelectTrigger className="w-full sm:w-[150px]">
                  <SelectValue placeholder="Equipment" />
                </SelectTrigger>
                <SelectContent>
                  {equipOpts.map((o) => (
                    <SelectItem key={o} value={o}>
                      {o === "All" ? "All Equipment" : o}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={diffF} onValueChange={setDiffF}>
                <SelectTrigger className="w-full sm:w-[150px]">
                  <SelectValue placeholder="Difficulty" />
                </SelectTrigger>
                <SelectContent>
                  {diffOpts.map((o) => (
                    <SelectItem key={o} value={o}>
                      {o === "All" ? "All Difficulties" : o}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={trackF} onValueChange={setTrackF}>
                <SelectTrigger className="w-full sm:w-[150px]">
                  <SelectValue placeholder="Tracking Style" />
                </SelectTrigger>
                <SelectContent>
                  {trackOpts.map((o) => (
                    <SelectItem key={o} value={o}>
                      {o === "All" ? "All Tracking Styles" : o}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center gap-4 flex-wrap">
              <Button
                variant="outline"
                onClick={() => {
                  setLibrarySearch("");
                  setCatF("All");
                  setMuscleF("All");
                  setMoveF("All");
                  setEquipF("All");
                  setDiffF("All");
                  setTrackF("All");
                }}
              >
                Clear filters
              </Button>
              <span className="text-sm text-muted-foreground">
                Showing {filteredLibrary.length} of {exercises.length} exercises
              </span>

              {(librarySearch ||
                catF !== "All" ||
                muscleF !== "All" ||
                moveF !== "All" ||
                equipF !== "All" ||
                diffF !== "All" ||
                trackF !== "All") && (
                <Button variant="destructive" onClick={handleBulkDelete}>
                  Delete All Showing ({filteredLibrary.length})
                </Button>
              )}

              <div className="flex gap-2 ml-auto">
                <Button
                  variant="outline"
                  className="gap-2"
                  onClick={() => {
                    const input = document.createElement("input");
                    input.type = "file";
                    input.accept = ".csv";
                    input.onchange = (e: any) => {
                      const file = e.target.files[0];
                      if (!file) return;
                      const reader = new FileReader();
                      reader.onload = (event) => {
                        try {
                          const text = event.target?.result as string;
                          const rows = text
                            .split("\n")
                            .filter((row) => row.trim());
                          if (rows.length <= 1) return;

                          const newExercises = rows.slice(1).map((row) => {
                            const cols = [];
                            let curr = "";
                            let inQuotes = false;
                            for (let i = 0; i < row.length; i++) {
                              if (row[i] === '"') inQuotes = !inQuotes;
                              else if (row[i] === "," && !inQuotes) {
                                cols.push(curr.trim().replace(/^"|"$/g, ""));
                                curr = "";
                              } else {
                                curr += row[i];
                              }
                            }
                            cols.push(curr.trim().replace(/^"|"$/g, ""));

                            const name = cols[1] || "";
                            return {
                              id:
                                cols[0] ||
                                name.toLowerCase().replace(/\s+/g, "-") ||
                                `ex_${Date.now()}_${Math.random()}`,
                              name: name,
                              category: cols[2]
                                ? cols[2]
                                    .split(";")
                                    .map((s) => s.trim())
                                    .filter(Boolean)
                                : ["Strength"],
                              muscle: cols[3],
                              equipment: cols[4],
                              difficulty: cols[5],
                              movementType: cols[6]
                                ? cols[6]
                                    .split(";")
                                    .map((s) => s.trim())
                                    .filter(Boolean)
                                : ["Push"],
                              videoUrl: cols[7] || "",
                              trackingType: cols[8]
                                ? cols[8]
                                    .split(";")
                                    .map((s) => s.trim())
                                    .filter(Boolean)
                                : ["Weight & Reps"],
                            };
                          });

                          let validExercises = newExercises.filter(
                            (ex) => ex.name,
                          );
                          const uniqueMap = new Map();
                          validExercises.forEach((ex) =>
                            uniqueMap.set(ex.id, ex),
                          );
                          validExercises = Array.from(uniqueMap.values());

                          setExercises(validExercises);
                          toast.info("Saving and syncing to cloud...");
                          saveExercises(validExercises).then((res: any) => {
                            if (res && res.error) {
                              toast.error(
                                "Cloud sync failed: " + res.error.message,
                                { duration: 10000 },
                              );
                            } else {
                              toast.success(
                                `Imported ${validExercises.length} exercises!`,
                              );
                            }
                          });
                        } catch (err) {
                          toast.error("Failed to parse CSV.");
                        }
                      };
                      reader.readAsText(file);
                    };
                    input.click();
                  }}
                >
                  <Download className="h-4 w-4 rotate-180" /> Import CSV
                </Button>
                <Button
                  variant="outline"
                  className="gap-2"
                  onClick={handleExportData}
                >
                  <Download className="h-4 w-4" /> Backup to CSV
                </Button>
              </div>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {filteredLibrary.slice(0, exCardLimit).map((ex) => (
              <Card
                key={ex.id}
                className="bg-muted/50 border-border flex flex-col"
              >
                <CardHeader className="pb-2">
                  <CardTitle className="text-lg flex items-center justify-between">
                    {ex.name}
                    <div className="flex gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-muted-foreground hover:text-foreground"
                        onClick={() => setEditingExercise(ex)}
                      >
                        <Edit className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="text-destructive h-8 w-8"
                        onClick={() => handleDeleteExercise(ex.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </CardTitle>
                  <CardDescription>
                    {Array.isArray(ex.category)
                      ? ex.category.join(", ")
                      : ex.category}{" "}
                    • {ex.muscle} • {ex.equipment}
                    {ex.movementType
                      ? ` • ${Array.isArray(ex.movementType) ? ex.movementType.join(", ") : ex.movementType}`
                      : ""}
                  </CardDescription>
                </CardHeader>
              </Card>
            ))}
          </div>
          {filteredLibrary.length > exCardLimit && (
            <div className="flex justify-center pt-4">
              <Button
                variant="outline"
                onClick={() => setExCardLimit((l) => l + 60)}
              >
                Load more ({filteredLibrary.length - exCardLimit} remaining)
              </Button>
            </div>
          )}

          <Dialog
            open={!!editingExercise}
            onOpenChange={(open) => !open && setEditingExercise(null)}
          >
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Edit Exercise</DialogTitle>
              </DialogHeader>
              {editingExercise && (
                <div className="space-y-4 py-4">
                  <div className="space-y-2">
                    <Label>Name</Label>
                    <Input
                      value={editingExercise.name}
                      onChange={(e) =>
                        setEditingExercise({
                          ...editingExercise,
                          name: e.target.value,
                        })
                      }
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Categories (Block Types)</Label>
                    <div className="flex flex-wrap gap-4 pt-2">
                      {["Strength", "Cardio", "Mobility", "Activation"].map(
                        (cat) => {
                          const currentCats = toArr(editingExercise.category)
                            .length
                            ? toArr(editingExercise.category)
                            : ["Strength"];
                          return (
                            <div
                              key={cat}
                              className="flex items-center space-x-2"
                            >
                              <Checkbox
                                id={`edit-cat-${cat}`}
                                checked={currentCats.includes(cat)}
                                onCheckedChange={(checked) => {
                                  let newCats = [...currentCats];
                                  if (checked && !newCats.includes(cat))
                                    newCats.push(cat);
                                  else if (!checked)
                                    newCats = newCats.filter((c) => c !== cat);
                                  setEditingExercise({
                                    ...editingExercise,
                                    category: newCats,
                                  });
                                }}
                              />
                              <label
                                htmlFor={`edit-cat-${cat}`}
                                className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                              >
                                {cat}
                              </label>
                            </div>
                          );
                        },
                      )}
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label>Muscle Group</Label>
                    <Input
                      value={editingExercise.muscle}
                      onChange={(e) =>
                        setEditingExercise({
                          ...editingExercise,
                          muscle: e.target.value,
                        })
                      }
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Movement Type</Label>
                    <div className="flex flex-wrap gap-4 pt-2">
                      {MOVEMENT_TYPES.map((m) => {
                        const currentMovs = toArr(editingExercise.movementType)
                          .length
                          ? toArr(editingExercise.movementType)
                          : ["Push"];
                        return (
                          <div key={m} className="flex items-center space-x-2">
                            <Checkbox
                              id={`edit-mov-${m}`}
                              checked={currentMovs.includes(m)}
                              onCheckedChange={(checked) => {
                                let newMovs = [...currentMovs];
                                if (checked && !newMovs.includes(m))
                                  newMovs.push(m);
                                else if (!checked)
                                  newMovs = newMovs.filter((v) => v !== m);
                                setEditingExercise({
                                  ...editingExercise,
                                  movementType: newMovs,
                                });
                              }}
                            />
                            <label
                              htmlFor={`edit-mov-${m}`}
                              className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                            >
                              {m}
                            </label>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label>Equipment</Label>
                    <Select
                      value={editingExercise.equipment}
                      onValueChange={(v) =>
                        setEditingExercise({ ...editingExercise, equipment: v })
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Barbell">Barbell</SelectItem>
                        <SelectItem value="Dumbbell">Dumbbell</SelectItem>
                        <SelectItem value="Kettlebell">Kettlebell</SelectItem>
                        <SelectItem value="Machine">Machine</SelectItem>
                        <SelectItem value="Bodyweight">Bodyweight</SelectItem>
                        <SelectItem value="Cable">Cable</SelectItem>
                        <SelectItem value="Bands">Bands</SelectItem>
                        <SelectItem value="Wall Balls">Wall Balls</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Difficulty</Label>
                    <Select
                      value={editingExercise.difficulty}
                      onValueChange={(v) =>
                        setEditingExercise({
                          ...editingExercise,
                          difficulty: v,
                        })
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Beginner">Beginner</SelectItem>
                        <SelectItem value="Intermediate">
                          Intermediate
                        </SelectItem>
                        <SelectItem value="Advanced">Advanced</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Tracking Style</Label>
                    <div className="flex flex-wrap gap-4 pt-2">
                      {TRACKING_TYPES.map((t) => {
                        const rawTrack =
                          editingExercise.trackingType ?? "Weight & Reps";
                        const currentTracking = (
                          Array.isArray(rawTrack)
                            ? rawTrack
                            : String(rawTrack).split(/[;,]/)
                        )
                          .map((s) => s.trim())
                          .filter(Boolean);
                        return (
                          <div key={t} className="flex items-center space-x-2">
                            <Checkbox
                              id={`edit-track-${t}`}
                              checked={currentTracking.includes(t)}
                              onCheckedChange={(checked) => {
                                let newTracking = [...currentTracking];
                                if (checked && !newTracking.includes(t))
                                  newTracking.push(t);
                                else if (!checked)
                                  newTracking = newTracking.filter(
                                    (v) => v !== t,
                                  );
                                setEditingExercise({
                                  ...editingExercise,
                                  trackingType: newTracking,
                                });
                              }}
                            />
                            <label
                              htmlFor={`edit-track-${t}`}
                              className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                            >
                              {t}
                            </label>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label>Video URL</Label>
                    <Input
                      value={editingExercise.videoUrl || ""}
                      onChange={(e) =>
                        setEditingExercise({
                          ...editingExercise,
                          videoUrl: e.target.value,
                        })
                      }
                    />
                  </div>
                  <ExerciseTagsEditor
                    value={editingExercise}
                    onChange={(patch) =>
                      setEditingExercise({ ...editingExercise, ...patch })
                    }
                    existingFamilies={exercises
                      .map((e: any) => e.movement_family)
                      .filter(Boolean)}
                  />
                </div>
              )}
              <DialogFooter>
                <Button
                  variant="outline"
                  onClick={() => setEditingExercise(null)}
                >
                  Cancel
                </Button>
                <Button onClick={handleUpdateExercise}>Save Changes</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </TabsContent>

        <TabsContent value="programs" className="space-y-6 mt-6">
          <Card className="bg-card border-border">
            <CardHeader>
              <CardTitle>
                {newProgType === "wow"
                  ? editingProgramId
                    ? "Edit Workout of the Week"
                    : "Create Workout of the Week"
                  : editingProgramId
                    ? "Edit Ready-Made Program"
                    : "Create Ready-Made Program"}
              </CardTitle>
              <CardDescription>
                {newProgType === "wow"
                  ? "Build a weekly benchmark workout for members."
                  : "Build a workout template for members to use."}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>
                      {newProgType === "wow" ? "WOW Name" : "Program Name"}
                    </Label>
                    <Input
                      value={newProgName}
                      onChange={(e) => setNewProgName(e.target.value)}
                      placeholder={
                        newProgType === "wow"
                          ? "e.g. Benchmark Test"
                          : "e.g. 12-Week Strength"
                      }
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Description</Label>
                    <Input
                      value={newProgDesc}
                      onChange={(e) => setNewProgDesc(e.target.value)}
                      placeholder="Short description"
                    />
                  </div>
                  {newProgType !== "wow" && (
                    <div className="space-y-2 md:col-span-2">
                      <Label>Cover Image (Optional)</Label>
                      <div className="flex gap-2">
                        <Input
                          value={newProgCover}
                          onChange={(e) => setNewProgCover(e.target.value)}
                          placeholder="e.g. https://example.com/image.jpg"
                          className="flex-1"
                        />
                        <div className="relative">
                          <input
                            type="file"
                            accept="image/*"
                            onChange={handleImageUpload}
                            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                            disabled={isUploadingImage}
                            title="Upload image"
                          />
                          <Button
                            type="button"
                            variant="outline"
                            disabled={isUploadingImage}
                            className="gap-2 w-[110px]"
                          >
                            {isUploadingImage ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Upload className="h-4 w-4" />
                            )}
                            {isUploadingImage ? "Uploading" : "Upload"}
                          </Button>
                        </div>
                      </div>
                    </div>
                  )}
                  <div className="space-y-2 md:col-span-2">
                    <Label>Program Structure</Label>
                    <Select
                      value={newProgType}
                      onValueChange={(
                        v: "program" | "session_folder" | "GroupPT" | "wow",
                      ) => {
                        setNewProgType(v);
                        if (v === "wow") {
                          setProgWorkouts([
                            {
                              week: 1,
                              day: 1,
                              date: "",
                              name: "Workout of the Week",
                              exercises: [],
                            },
                          ]);
                        }
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="program">
                          Structured Program (Weeks/Days)
                        </SelectItem>
                        <SelectItem value="session_folder">
                          Session Folder (Standalone Sessions)
                        </SelectItem>
                        <SelectItem value="GroupPT">
                          Group PT (12-Week Block)
                        </SelectItem>
                        <SelectItem value="wow">
                          Workout of the Week (WOW)
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  {newProgType === "wow" && (
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:col-span-2">
                      <div className="space-y-2">
                        <Label>Score Type</Label>
                        <Select
                          value={wowScoreType}
                          onValueChange={setWowScoreType}
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="time">For Time</SelectItem>
                            <SelectItem value="reps">Total Reps</SelectItem>
                            <SelectItem value="distance">Distance</SelectItem>
                            <SelectItem value="calories">Calories</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <Label>Week Start Date (Monday)</Label>
                        <Input
                          type="date"
                          value={wowWeekStart}
                          onChange={(e) => setWowWeekStart(e.target.value)}
                        />
                      </div>
                      <div className="flex items-center space-x-2 pt-8">
                        <Checkbox
                          id="wowScaled"
                          checked={wowScaledAllowed}
                          onCheckedChange={(c) => setWowScaledAllowed(!!c)}
                        />
                        <Label htmlFor="wowScaled">Allow Scaled Option</Label>
                      </div>
                    </div>
                  )}
                  {(newProgType === "program" || newProgType === "GroupPT") && (
                    <>
                      {newProgType === "program" && (
                        <div className="space-y-2">
                          <Label>Stream</Label>
                          <Select
                            value={newProgStream}
                            onValueChange={setNewProgStream}
                          >
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="Foundations">
                                Foundations
                              </SelectItem>
                              <SelectItem value="Stronger">Stronger</SelectItem>
                              <SelectItem value="Fusion">Fusion</SelectItem>
                              <SelectItem value="Performance">
                                Performance
                              </SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      )}

                      <div className="space-y-2">
                        <Label>Category</Label>
                        <Select
                          value={newProgCategory}
                          onValueChange={setNewProgCategory}
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {PROG_CATEGORIES.map((c) => (
                              <SelectItem key={c} value={c}>
                                {c}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="space-y-2">
                        <Label>Length (Weeks)</Label>
                        <Input
                          type="number"
                          min="1"
                          max="52"
                          value={newProgType === "GroupPT" ? 12 : newProgWeeks}
                          onChange={(e) =>
                            setNewProgWeeks(parseInt(e.target.value) || 1)
                          }
                          disabled={newProgType === "GroupPT"}
                        />
                      </div>
                      {newProgType !== "program" && (
                        <div className="space-y-2">
                          <Label>Days per Week</Label>
                          <Input
                            type="number"
                            min="1"
                            max="7"
                            value={newProgDays}
                            onChange={(e) =>
                              setNewProgDays(parseInt(e.target.value) || 1)
                            }
                          />
                        </div>
                      )}
                    </>
                  )}
                </div>

                {progWorkouts.length === 0 ? (
                  <div className="flex flex-col gap-2">
                    <Button
                      onClick={handleGenerateWorkoutSlots}
                      className="w-full"
                    >
                      Generate Workout Grid
                    </Button>
                    {newProgType === "GroupPT" ? (
                      <>
                        <Button
                          variant="outline"
                          onClick={generateGroupBlock}
                          className="w-full gap-2 border-primary text-primary hover:bg-primary/10"
                          disabled={isGeneratingAI}
                        >
                          {isGeneratingAI ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Sparkles className="h-4 w-4" />
                          )}
                          {genCycle > 0
                            ? `Generating template week ${genCycle}/4…`
                            : "Generate 12-week Group PT block"}
                        </Button>
                        <Button
                          variant="outline"
                          onClick={generateGroupTestWeek}
                          className="w-full gap-2"
                          disabled={isGeneratingAI}
                        >
                          {isGeneratingAI ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Sparkles className="h-4 w-4" />
                          )}
                          Generate 1 test week
                        </Button>
                      </>
                    ) : (
                      <>
                        <Button
                          variant="outline"
                          onClick={handleGenerateQuick}
                          className="w-full gap-2 border-primary text-primary hover:bg-primary/10"
                          disabled={isGeneratingAI || !newProgStream}
                        >
                          {isGeneratingAI ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Sparkles className="h-4 w-4" />
                          )}
                          {genProgress || "Quick generate"}
                        </Button>
                        <Button
                          variant="outline"
                          onClick={handleGenerateFullAI}
                          className="w-full gap-2 border-primary text-primary hover:bg-primary/10"
                          disabled={isGeneratingAI || !newProgStream}
                        >
                          {isGeneratingAI ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Sparkles className="h-4 w-4" />
                          )}
                          {genProgress || "Full AI plan (slower)"}
                        </Button>
                      </>
                    )}
                  </div>
                ) : (
                  <div className="space-y-6 pt-4 border-t border-border">
                    {(newProgType === "program" ||
                      newProgType === "GroupPT") && (
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          {newProgType === "program" &&
                            progWorkouts.some(
                              (w) => !w.exercises || w.exercises.length === 0,
                            ) && (
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={handleGenerateFullAI}
                                className="gap-2 border-primary text-primary hover:bg-primary/10"
                                disabled={isGeneratingAI || !newProgStream}
                              >
                                {isGeneratingAI ? (
                                  <Loader2 className="h-4 w-4 animate-spin" />
                                ) : (
                                  <Sparkles className="h-4 w-4" />
                                )}
                                {genProgress || "Resume AI generation"}
                              </Button>
                            )}
                        </div>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            setProgViewMode((m) =>
                              m === "day" ? "full" : "day",
                            )
                          }
                          className="gap-2"
                        >
                          <CalendarIcon className="h-4 w-4" />
                          {progViewMode === "day"
                            ? "Full Program View"
                            : "Day View"}
                        </Button>
                      </div>
                    )}

                    {progWorkouts.length > 0 &&
                      (newProgType === "program" ||
                        newProgType === "GroupPT") && (
                        <div className="bg-muted/40 p-3 rounded-md border border-border text-sm flex flex-col gap-2">
                          <div className="flex items-center gap-2 font-bold text-foreground/80">
                            <Sparkles className="h-4 w-4 text-primary" />
                            How members see this week
                          </div>
                          <p className="text-muted-foreground text-xs leading-relaxed">
                            {newProgStream === "Stronger" ? (
                              <>
                                2 days → Full Body A + B &middot; 3 days →
                                Push/Pull/Legs &middot; 4 days → + Mobility &
                                Cardio &middot; 5 days → + Full Body. Each
                                session's badge shows which plans include it.
                              </>
                            ) : newProgStream === "Foundations" ? (
                              <>
                                2 days → Full Body A + B &middot; 3 days → +
                                Full Body C &middot; 4 days → + Strength + Easy
                                Cardio &middot; 5 days → + Move & Recover. Each
                                session's badge shows which plans include it.
                              </>
                            ) : (
                              <>
                                Sessions are filtered by the member's preferred
                                training frequency (2-5 days). The badge on each
                                session shows which plans include it.
                              </>
                            )}
                          </p>
                        </div>
                      )}

                    {progViewMode === "full" &&
                    (newProgType === "program" || newProgType === "GroupPT") ? (
                      <div className="space-y-8">
                        {Array.from({
                          length: newProgType === "GroupPT" ? 12 : newProgWeeks,
                        }).map((_, wIdx) => {
                          const weekNum = wIdx + 1;
                          return (
                            <div key={weekNum} className="space-y-4">
                              <h4 className="font-bold text-lg border-b pb-2">
                                Week {weekNum}
                              </h4>
                              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
                                {Array.from({
                                  length:
                                    newProgType === "program"
                                      ? newProgStream === "Stronger"
                                        ? 7
                                        : 5
                                      : newProgDays,
                                }).map((_, dIdx) => {
                                  const dayNum = dIdx + 1;
                                  const workout = progWorkouts.find(
                                    (w) =>
                                      w.week === weekNum && w.day === dayNum,
                                  );
                                  return (
                                    <Card
                                      key={dayNum}
                                      className="bg-muted/30 border-border flex flex-col cursor-pointer hover:border-primary transition-colors h-full min-h-[120px]"
                                      onClick={() => {
                                        setSelectedWeek(weekNum);
                                        setSelectedDay(dayNum);
                                        setProgViewMode("day");
                                        const idx = progWorkouts.findIndex(
                                          (w) =>
                                            w.week === weekNum &&
                                            w.day === dayNum,
                                        );
                                        if (idx >= 0)
                                          setSelectedWorkoutIndex(idx);
                                        window.scrollTo({
                                          top: 0,
                                          behavior: "smooth",
                                        });
                                      }}
                                    >
                                      <CardHeader className="p-3 pb-2">
                                        <div className="flex justify-between items-start gap-2">
                                          <CardTitle className="text-sm">
                                            Day {dayNum}
                                          </CardTitle>
                                          {(() => {
                                            const dayCounts =
                                              workout?.dayCounts;
                                            const minDays = workout?.minDays;
                                            if (!dayCounts && !minDays)
                                              return null;

                                            let label = "";
                                            let isTwoDay = false;
                                            if (dayCounts) {
                                              const counts = [
                                                ...dayCounts,
                                              ].sort((a, b) => a - b);
                                              if (
                                                counts.length === 1 &&
                                                counts[0] === 2
                                              ) {
                                                label = "2-DAY PLAN";
                                                isTwoDay = true;
                                              } else if (counts.length === 1)
                                                label = `${counts[0]}-DAY ONLY`;
                                              else if (
                                                counts.length === 4 &&
                                                counts[0] === 2 &&
                                                counts[3] === 5
                                              )
                                                label = "ALL PLANS";
                                              else if (
                                                counts.length > 1 &&
                                                counts[counts.length - 1] -
                                                  counts[0] ===
                                                  counts.length - 1
                                              )
                                                label = `${counts[0]}-${counts[counts.length - 1]} DAY`;
                                              else
                                                label =
                                                  counts.join(",") + " DAY";
                                            } else if (minDays) {
                                              if (minDays === 2)
                                                label = "ALL PLANS";
                                              else if (minDays === 5)
                                                label = "5-DAY ONLY";
                                              else label = `${minDays}-5 DAY`;
                                            }

                                            return (
                                              <Badge
                                                variant={
                                                  isTwoDay
                                                    ? "default"
                                                    : "outline"
                                                }
                                                className={cn(
                                                  "text-[8px] px-1 py-0 h-4 uppercase whitespace-nowrap",
                                                  isTwoDay
                                                    ? "bg-primary/20 text-primary border-primary/30"
                                                    : "text-muted-foreground",
                                                )}
                                              >
                                                {label}
                                              </Badge>
                                            );
                                          })()}
                                        </div>
                                      </CardHeader>
                                      <CardContent className="p-3 pt-0 flex-1 flex flex-col">
                                        {workout?.dayCounts?.length === 1 &&
                                          workout?.dayCounts[0] === 2 && (
                                            <div className="text-[10px] text-primary font-medium mb-2 leading-tight bg-primary/5 p-1.5 rounded border border-primary/10">
                                              Done instead of Push/Pull/Legs
                                            </div>
                                          )}
                                        {workout?.exercises?.length > 0 ? (
                                          <div className="space-y-1 text-xs">
                                            {workout.exercises.map(
                                              (ex: any, i: number) => {
                                                const isSupersetItem =
                                                  ex.linkedToNext ||
                                                  (i > 0 &&
                                                    workout.exercises[i - 1]
                                                      .linkedToNext);

                                                const tt = Array.isArray(
                                                  ex.trackingType,
                                                )
                                                  ? ex.trackingType
                                                  : [ex.trackingType].filter(
                                                      Boolean,
                                                    );
                                                const isCal = tt.some(
                                                  (t: string) =>
                                                    String(t)
                                                      .toLowerCase()
                                                      .includes("cal"),
                                                );
                                                let detailText = "";
                                                if (ex.timeMins || ex.timeSecs)
                                                  detailText = `${ex.timeMins || 0}m ${ex.timeSecs || 0}s`;
                                                else if (ex.distance)
                                                  detailText = `${ex.distance}m`;
                                                else if (isCal && ex.reps)
                                                  detailText = `${ex.sets ? ex.sets + "x" : ""}${ex.reps} cal`;
                                                else if (ex.sets && ex.reps)
                                                  detailText = `${ex.sets}x${ex.reps}${ex.eachSide ? "/side" : ""}`;
                                                else if (ex.reps)
                                                  detailText = `${ex.reps}${ex.eachSide ? "/side" : ""}`;
                                                if (ex.weight)
                                                  detailText += ` @${ex.weight}kg`;

                                                return (
                                                  <div
                                                    key={i}
                                                    className={
                                                      ex.isSection
                                                        ? "mt-2 text-primary"
                                                        : "text-muted-foreground flex justify-between gap-1 items-start"
                                                    }
                                                  >
                                                    {ex.isSection ? (
                                                      <div>
                                                        <div className="font-bold">
                                                          {ex.name}
                                                        </div>
                                                        {ex.description && (
                                                          <div className="font-normal text-[10px] text-muted-foreground whitespace-pre-line mt-0.5 leading-snug">
                                                            {ex.description}
                                                          </div>
                                                        )}
                                                      </div>
                                                    ) : (
                                                      <>
                                                        <div className="flex items-start gap-1 min-w-0">
                                                          {isSupersetItem && (
                                                            <Link2 className="h-3 w-3 shrink-0 text-primary mt-0.5" />
                                                          )}
                                                          <span className="truncate">
                                                            {exById[
                                                              String(ex.name)
                                                            ]?.name ||
                                                              ex.name ||
                                                              "Unknown Exercise"}
                                                          </span>
                                                        </div>
                                                        {detailText && (
                                                          <span className="text-[10px] opacity-70 shrink-0 font-medium whitespace-nowrap">
                                                            {detailText}
                                                          </span>
                                                        )}
                                                      </>
                                                    )}
                                                  </div>
                                                );
                                              },
                                            )}
                                          </div>
                                        ) : (
                                          <div className="text-xs text-muted-foreground italic">
                                            Empty session
                                          </div>
                                        )}
                                      </CardContent>
                                    </Card>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="space-y-6">
                        {newProgType === "program" ||
                        newProgType === "GroupPT" ? (
                          <div className="space-y-4">
                            <div className="flex gap-2 overflow-x-auto pb-2 border-b border-border">
                              {Array.from({
                                length:
                                  newProgType === "GroupPT" ? 12 : newProgWeeks,
                              }).map((_, i) => (
                                <Button
                                  key={`week-${i + 1}`}
                                  variant={
                                    selectedWeek === i + 1
                                      ? "default"
                                      : "outline"
                                  }
                                  onClick={() => {
                                    setSelectedWeek(i + 1);
                                    setSelectedDay(1);
                                    const idx = progWorkouts.findIndex(
                                      (w) => w.week === i + 1 && w.day === 1,
                                    );
                                    if (idx >= 0) setSelectedWorkoutIndex(idx);
                                  }}
                                  className="whitespace-nowrap"
                                >
                                  {weekLabel(i + 1)}
                                </Button>
                              ))}
                              <Button
                                variant="outline"
                                onClick={handleAddWeek}
                                className="whitespace-nowrap gap-2"
                              >
                                <Plus className="h-4 w-4" /> Add Week
                              </Button>
                            </div>
                            <div className="flex gap-2 overflow-x-auto pb-2">
                              {" "}
                              {Array.from({
                                length:
                                  newProgType === "program"
                                    ? newProgStream === "Stronger"
                                      ? 7
                                      : 5
                                    : newProgDays,
                              }).map((_, i) => (
                                <Button
                                  key={`day-${i + 1}`}
                                  variant={
                                    selectedDay === i + 1
                                      ? "default"
                                      : "secondary"
                                  }
                                  onClick={() => {
                                    setSelectedDay(i + 1);
                                    const idx = progWorkouts.findIndex(
                                      (w) =>
                                        w.week === selectedWeek &&
                                        w.day === i + 1,
                                    );
                                    if (idx >= 0) setSelectedWorkoutIndex(idx);
                                  }}
                                  className="whitespace-nowrap"
                                >
                                  Day {i + 1}
                                </Button>
                              ))}{" "}
                              <Button
                                variant="secondary"
                                onClick={handleAddDay}
                                className="whitespace-nowrap gap-2"
                              >
                                <Plus className="h-4 w-4" /> Add Day
                              </Button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex gap-2 overflow-x-auto pb-2">
                            {progWorkouts.map((w, idx) => (
                              <Button
                                key={w.id}
                                variant={
                                  selectedWorkoutIndex === idx
                                    ? "default"
                                    : "outline"
                                }
                                onClick={() => setSelectedWorkoutIndex(idx)}
                                className="whitespace-nowrap"
                              >
                                {w.name}
                              </Button>
                            ))}
                            {newProgType !== "wow" && (
                              <Button
                                variant="outline"
                                onClick={handleAddSession}
                                className="whitespace-nowrap gap-2"
                              >
                                <Plus className="h-4 w-4" /> Add Session
                              </Button>
                            )}
                          </div>
                        )}

                        <div className="bg-muted/30 p-4 rounded-lg border border-border space-y-4">
                          {(newProgType === "program" ||
                            newProgType === "GroupPT") && (
                            <div className="space-y-4 mb-6 pb-4 border-b border-border">
                              <div className="flex items-center justify-between">
                                <h3 className="font-heading tracking-wider text-xl">
                                  {weekLabel(selectedWeek)} Settings
                                </h3>
                                <VarietyBadge
                                  weekWorkouts={progWorkouts.filter(
                                    (w: any) => Number(w.week) === selectedWeek,
                                  )}
                                  allExercises={exercises}
                                />
                                <div className="flex gap-2">
                                  {selectedWeek > 1 && (
                                    <Button
                                      variant="outline"
                                      size="sm"
                                      onClick={handleCopyWeekFromPrevious}
                                      className="gap-2"
                                    >
                                      <Copy className="h-4 w-4" /> Copy Previous
                                      Week
                                    </Button>
                                  )}
                                  <Select
                                    onValueChange={(v) =>
                                      handleDuplicateWeekTo(parseInt(v))
                                    }
                                  >
                                    <SelectTrigger className="w-[160px] h-9">
                                      <SelectValue placeholder="Duplicate To..." />
                                    </SelectTrigger>
                                    <SelectContent>
                                      {Array.from({
                                        length:
                                          newProgType === "GroupPT"
                                            ? 12
                                            : newProgWeeks,
                                      }).map(
                                        (_, i) =>
                                          i + 1 !== selectedWeek && (
                                            <SelectItem
                                              key={`dup-w-${i + 1}`}
                                              value={(i + 1).toString()}
                                            >
                                              {weekLabel(i + 1)}
                                            </SelectItem>
                                          ),
                                      )}
                                    </SelectContent>
                                  </Select>{" "}
                                  <Select
                                    value={String(repeatTarget)}
                                    onValueChange={(v) =>
                                      setRepeatTarget(Number(v))
                                    }
                                  >
                                    <SelectTrigger className="w-[140px] h-9">
                                      <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                      <SelectItem value="8">
                                        Repeat to 8 wks
                                      </SelectItem>
                                      <SelectItem value="12">
                                        Repeat to 12 wks
                                      </SelectItem>
                                    </SelectContent>
                                  </Select>{" "}
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={handleRepeatBlock}
                                    className="gap-2"
                                  >
                                    <Copy className="h-4 w-4" /> Repeat
                                  </Button>
                                </div>
                              </div>
                              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                <div className="space-y-2">
                                  <Label>Week Label</Label>
                                  <Input
                                    placeholder={
                                      progWeekNotes[selectedWeek]?.start_date
                                        ? `W/C ${new Date(progWeekNotes[selectedWeek].start_date).toLocaleDateString()}`
                                        : `Week ${selectedWeek}`
                                    }
                                    value={
                                      progWeekNotes[selectedWeek]?.label || ""
                                    }
                                    onChange={(e) =>
                                      setProgWeekNotes({
                                        ...progWeekNotes,
                                        [selectedWeek]: {
                                          ...progWeekNotes[selectedWeek],
                                          label: e.target.value,
                                        },
                                      })
                                    }
                                  />
                                </div>
                                <div className="space-y-2">
                                  <Label>Week Start Date</Label>
                                  <Input
                                    type="date"
                                    value={
                                      progWeekNotes[selectedWeek]?.start_date ||
                                      ""
                                    }
                                    onChange={(e) => {
                                      const newDate = e.target.value;
                                      const updatedNotes = {
                                        ...progWeekNotes,
                                        [selectedWeek]: {
                                          ...progWeekNotes[selectedWeek],
                                          start_date: newDate,
                                        },
                                      };
                                      setProgWeekNotes(updatedNotes);
                                      // Re-date THIS week's sessions from the new start date
                                      // for every dated programme type (Group PT,
                                      // Fusion, Stronger) — not Group PT only.
                                      if (newDate) {
                                        setProgWorkouts((prev) =>
                                          dateWeekSessionsForCategory(
                                            prev,
                                            selectedWeek,
                                            updatedNotes,
                                            newProgCategory ||
                                              guessCategory(newProgName || ""),
                                          ),
                                        );
                                      }
                                    }}
                                  />
                                </div>
                                <div className="space-y-2">
                                  <Label>Week Notes (Staff Only)</Label>
                                  <Input
                                    placeholder="e.g. Focus on eccentric control this week..."
                                    value={
                                      progWeekNotes[selectedWeek]?.notes || ""
                                    }
                                    onChange={(e) =>
                                      setProgWeekNotes({
                                        ...progWeekNotes,
                                        [selectedWeek]: {
                                          ...progWeekNotes[selectedWeek],
                                          notes: e.target.value,
                                        },
                                      })
                                    }
                                  />
                                </div>
                              </div>
                              {(newProgType === "GroupPT" ||
                                newProgType === "program") && (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="gap-2 ml-auto"
                                  onClick={async () => {
                                    const updated = dateAllSessionsForCategory(
                                      progWorkouts,
                                      progWeekNotes,
                                      newProgCategory ||
                                        guessCategory(newProgName || ""),
                                    );
                                    setProgWorkouts(updated);
                                    await autoSaveProgram(updated);
                                    toast.success(
                                      "All sessions dated from their week start dates.",
                                    );
                                  }}
                                >
                                  <CalendarIcon className="h-4 w-4" /> Apply
                                  dates to all sessions
                                </Button>
                              )}
                            </div>
                          )}

                          <div className="flex items-center justify-between flex-wrap gap-4">
                            <div className="flex items-center gap-4 flex-wrap">
                              {newProgType !== "wow" && (
                                <div className="flex items-center gap-2">
                                  <Label className="whitespace-nowrap text-xs text-muted-foreground uppercase">
                                    Session Name / Theme
                                  </Label>
                                  <Input
                                    value={
                                      progWorkouts[selectedWorkoutIndex]
                                        ?.name || ""
                                    }
                                    onChange={(e) => {
                                      const updatedWorkouts = [...progWorkouts];
                                      updatedWorkouts[selectedWorkoutIndex] = {
                                        ...updatedWorkouts[
                                          selectedWorkoutIndex
                                        ],
                                        name: e.target.value,
                                      };
                                      setProgWorkouts(updatedWorkouts);
                                    }}
                                    className="w-[200px] h-8 text-sm font-heading tracking-wider"
                                    placeholder={`Day ${progWorkouts[selectedWorkoutIndex]?.day || 1}`}
                                  />
                                  {(() => {
                                    const workout =
                                      progWorkouts[selectedWorkoutIndex];
                                    const dayCounts = workout?.dayCounts;
                                    const minDays = workout?.minDays;
                                    if (!dayCounts && !minDays) return null;

                                    let label = "";
                                    let isTwoDay = false;
                                    if (dayCounts) {
                                      const counts = [...dayCounts].sort(
                                        (a, b) => a - b,
                                      );
                                      if (
                                        counts.length === 1 &&
                                        counts[0] === 2
                                      ) {
                                        label = "2-DAY PLAN";
                                        isTwoDay = true;
                                      } else if (counts.length === 1)
                                        label = `${counts[0]}-DAY ONLY`;
                                      else if (
                                        counts.length === 4 &&
                                        counts[0] === 2 &&
                                        counts[3] === 5
                                      )
                                        label = "ALL PLANS";
                                      else if (
                                        counts.length > 1 &&
                                        counts[counts.length - 1] -
                                          counts[0] ===
                                          counts.length - 1
                                      )
                                        label = `${counts[0]}-${counts[counts.length - 1]} DAY`;
                                      else label = counts.join(",") + " DAY";
                                    } else if (minDays) {
                                      if (minDays === 2) label = "ALL PLANS";
                                      else if (minDays === 5)
                                        label = "5-DAY ONLY";
                                      else label = `${minDays}-5 DAY`;
                                    }

                                    return (
                                      <Badge
                                        variant={
                                          isTwoDay ? "default" : "outline"
                                        }
                                        className={cn(
                                          "text-[10px] px-2 py-0.5 h-6 uppercase whitespace-nowrap",
                                          isTwoDay
                                            ? "bg-primary/20 text-primary border-primary/30"
                                            : "text-muted-foreground",
                                        )}
                                      >
                                        {label}
                                      </Badge>
                                    );
                                  })()}
                                </div>
                              )}
                              {newProgType !== "wow" && (
                                <div className="flex items-center gap-2">
                                  <Label className="whitespace-nowrap text-xs text-muted-foreground uppercase">
                                    Scheduled Date
                                  </Label>
                                  <Input
                                    type="date"
                                    value={
                                      progWorkouts[selectedWorkoutIndex]
                                        ?.date || ""
                                    }
                                    onChange={(e) => {
                                      const updatedWorkouts = [...progWorkouts];
                                      updatedWorkouts[selectedWorkoutIndex] = {
                                        ...updatedWorkouts[
                                          selectedWorkoutIndex
                                        ],
                                        date: e.target.value,
                                      };
                                      setProgWorkouts(updatedWorkouts);
                                    }}
                                    className="w-[140px] h-8 text-sm"
                                  />
                                </div>
                              )}
                              {newProgType !== "wow" && (
                                <div className="flex items-center gap-2">
                                  <Label className="whitespace-nowrap text-xs text-muted-foreground uppercase">
                                    Min Days
                                  </Label>
                                  <Select
                                    value={
                                      progWorkouts[
                                        selectedWorkoutIndex
                                      ]?.minDays?.toString() || "0"
                                    }
                                    onValueChange={(v) => {
                                      const updatedWorkouts = [...progWorkouts];
                                      updatedWorkouts[selectedWorkoutIndex] = {
                                        ...updatedWorkouts[
                                          selectedWorkoutIndex
                                        ],
                                        minDays: parseInt(v, 10) || undefined,
                                      };
                                      setProgWorkouts(updatedWorkouts);
                                    }}
                                  >
                                    <SelectTrigger className="w-[100px] h-8 text-sm">
                                      <SelectValue placeholder="All" />
                                    </SelectTrigger>
                                    <SelectContent>
                                      <SelectItem value="0">All</SelectItem>
                                      <SelectItem value="2">2 Days</SelectItem>
                                      <SelectItem value="3">3 Days</SelectItem>
                                      <SelectItem value="4">4 Days</SelectItem>
                                      <SelectItem value="5">5 Days</SelectItem>
                                    </SelectContent>
                                  </Select>
                                </div>
                              )}
                            </div>
                            <div className="flex gap-2">
                              {selectedWorkoutIndex > 0 && (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={handleCopyFromPrevious}
                                  className="gap-2"
                                >
                                  <Copy className="h-4 w-4" /> Copy Previous Day
                                </Button>
                              )}
                              {(newProgType === "program" ||
                                newProgType === "GroupPT") && (
                                <Select
                                  onValueChange={(v) =>
                                    handleDuplicateDayTo(
                                      selectedWeek,
                                      parseInt(v),
                                    )
                                  }
                                >
                                  <SelectTrigger className="w-[160px] h-9">
                                    <SelectValue placeholder="Duplicate To Day..." />
                                  </SelectTrigger>
                                  <SelectContent>
                                    {Array.from({
                                      length:
                                        newProgType === "program"
                                          ? newProgStream === "Stronger"
                                            ? 7
                                            : 5
                                          : newProgDays,
                                    }).map(
                                      (_, i) =>
                                        i + 1 !== selectedDay && (
                                          <SelectItem
                                            key={`dup-d-${i + 1}`}
                                            value={(i + 1).toString()}
                                          >
                                            Day {i + 1}
                                          </SelectItem>
                                        ),
                                    )}
                                  </SelectContent>
                                </Select>
                              )}
                              <Button
                                variant="outline"
                                size="sm"
                                className="gap-2"
                                onClick={() => setPreviewOpen(true)}
                              >
                                <Eye className="h-4 w-4" /> Preview client view
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={handleShuffleAll}
                              >
                                Shuffle All
                              </Button>
                              {newProgType === "GroupPT" && (
                                <label className="flex items-center gap-1.5 text-xs text-muted-foreground cursor-pointer select-none">
                                  <input
                                    type="checkbox"
                                    checked={linkRounds}
                                    onChange={(e) =>
                                      setLinkRounds(e.target.checked)
                                    }
                                    className="h-3.5 w-3.5 rounded border-border"
                                  />
                                  Link rounds
                                </label>
                              )}
                              {newProgType !== "wow" && (
                                <Button
                                  variant="default"
                                  size="sm"
                                  className="gap-2 bg-primary text-primary-foreground"
                                  onClick={() =>
                                    newProgType === "GroupPT"
                                      ? regenerateGroupCell(
                                          selectedWorkoutIndex,
                                        )
                                      : handleEdgeFunctionAI(
                                          selectedWorkoutIndex,
                                          "regenerate",
                                        )
                                  }
                                  disabled={isGeneratingAI}
                                >
                                  {isGeneratingAI ? (
                                    <Loader2 className="h-4 w-4 animate-spin" />
                                  ) : (
                                    <Sparkles className="h-4 w-4" />
                                  )}
                                  Regenerate
                                </Button>
                              )}
                              {newProgType !== "GroupPT" &&
                                newProgType !== "wow" && (
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    className="gap-2"
                                    onClick={() =>
                                      handleEdgeFunctionAI(
                                        selectedWorkoutIndex,
                                        "edit",
                                      )
                                    }
                                    disabled={isGeneratingAI}
                                  >
                                    {isGeneratingAI ? (
                                      <Loader2 className="h-4 w-4 animate-spin" />
                                    ) : (
                                      <Edit className="h-4 w-4" />
                                    )}
                                    Edit with AI
                                  </Button>
                                )}
                            </div>
                          </div>

                          <DragDropContext onDragEnd={onDragEnd}>
                            <Droppable droppableId="exercises-list">
                              {(provided) => (
                                <div
                                  {...provided.droppableProps}
                                  ref={provided.innerRef}
                                  className="space-y-4"
                                >
                                  {(
                                    progWorkouts[selectedWorkoutIndex]
                                      ?.exercises || []
                                  ).length === 0 ? (
                                    <div className="flex flex-col items-center justify-center py-12 border-2 border-dashed border-border rounded-lg bg-muted/20">
                                      <Dumbbell className="h-12 w-12 text-muted-foreground mb-4 opacity-20" />
                                      <p className="text-muted-foreground mb-4">
                                        No exercises added yet.
                                      </p>
                                      {newProgType !== "wow" && (
                                        <Button
                                          onClick={() =>
                                            newProgType === "GroupPT"
                                              ? regenerateGroupCell(
                                                  selectedWorkoutIndex,
                                                )
                                              : handleEdgeFunctionAI(
                                                  selectedWorkoutIndex,
                                                  "generate",
                                                )
                                          }
                                          className="gap-2 bg-primary text-primary-foreground"
                                          disabled={isGeneratingAI}
                                        >
                                          {isGeneratingAI ? (
                                            <Loader2 className="h-4 w-4 animate-spin" />
                                          ) : (
                                            <Sparkles className="h-4 w-4" />
                                          )}
                                          Generate Workout with AI
                                        </Button>
                                      )}
                                    </div>
                                  ) : (
                                    (
                                      progWorkouts[selectedWorkoutIndex]
                                        ?.exercises || []
                                    ).map((pe: any, index: number) => (
                                      <Draggable
                                        key={pe.id?.toString() || `ex-${index}`}
                                        draggableId={
                                          pe.id?.toString() || `ex-${index}`
                                        }
                                        index={index}
                                      >
                                        {(provided) => (
                                          <div
                                            ref={provided.innerRef}
                                            {...provided.draggableProps}
                                            className={`flex gap-4 items-center bg-background p-4 rounded-md border relative ${pe.linkedToNext ? "border-b-0 rounded-b-none border-primary/50" : "border-border"} ${index > 0 && progWorkouts[selectedWorkoutIndex].exercises[index - 1].linkedToNext ? "border-t-0 rounded-t-none border-primary/50 bg-primary/5" : ""}`}
                                          >
                                            {index > 0 &&
                                              progWorkouts[selectedWorkoutIndex]
                                                .exercises[index - 1]
                                                .linkedToNext && (
                                                <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-primary text-primary-foreground text-[10px] uppercase font-bold px-2 py-0.5 rounded-full flex items-center gap-1 z-20 shadow-sm border border-primary-foreground/20">
                                                  <Link2 className="h-3 w-3" />{" "}
                                                  Superset
                                                </div>
                                              )}
                                            <div
                                              {...provided.dragHandleProps}
                                              className="cursor-grab text-muted-foreground hover:text-foreground"
                                            >
                                              <GripVertical className="h-5 w-5" />
                                            </div>

                                            {pe.isSection ? (
                                              <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-4">
                                                <div className="space-y-2">
                                                  <Label>Section Title</Label>
                                                  <Input
                                                    value={pe.name}
                                                    onChange={(e) =>
                                                      updateProgExercise(
                                                        pe.id,
                                                        "name",
                                                        e.target.value,
                                                      )
                                                    }
                                                    placeholder="e.g. Warm Up"
                                                    className="font-bold bg-muted/50"
                                                  />
                                                </div>
                                                <div className="space-y-2">
                                                  <Label>Section Type</Label>
                                                  <Select
                                                    value={
                                                      pe.sectionType || "Normal"
                                                    }
                                                    onValueChange={(v) =>
                                                      updateProgExercise(
                                                        pe.id,
                                                        "sectionType",
                                                        v,
                                                      )
                                                    }
                                                  >
                                                    <SelectTrigger>
                                                      <SelectValue />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                      <SelectItem value="Normal">
                                                        Normal Block
                                                      </SelectItem>
                                                      <SelectItem value="AMRAP">
                                                        AMRAP Block
                                                      </SelectItem>
                                                      <SelectItem value="EMOM">
                                                        EMOM Block
                                                      </SelectItem>
                                                      <SelectItem value="Circuit">
                                                        Circuit Block
                                                      </SelectItem>
                                                      <SelectItem value="For Time">
                                                        For Time Block
                                                      </SelectItem>
                                                      <SelectItem value="Freestyle">
                                                        Freestyle Block
                                                      </SelectItem>
                                                      <SelectItem value="AI Engine">
                                                        AI Engine Builder
                                                      </SelectItem>
                                                    </SelectContent>
                                                  </Select>
                                                </div>
                                                {(pe.sectionType === "AMRAP" ||
                                                  pe.sectionType === "EMOM" ||
                                                  pe.sectionType ===
                                                    "For Time") && (
                                                  <div className="space-y-2">
                                                    <Label>
                                                      Time Cap (mins)
                                                    </Label>
                                                    <Input
                                                      type="number"
                                                      inputMode="numeric"
                                                      value={
                                                        pe.timeCapMins ?? ""
                                                      }
                                                      onChange={(e) =>
                                                        updateProgExercise(
                                                          pe.id,
                                                          "timeCapMins",
                                                          e.target.value
                                                            ? parseInt(
                                                                e.target.value,
                                                              )
                                                            : undefined,
                                                        )
                                                      }
                                                      placeholder="e.g. 15"
                                                      className="w-full"
                                                    />
                                                  </div>
                                                )}
                                                {(pe.sectionType === "AMRAP" ||
                                                  pe.sectionType === "EMOM" ||
                                                  pe.sectionType ===
                                                    "For Time") && (
                                                  <div className="space-y-2">
                                                    <Label>
                                                      Score Target (optional)
                                                    </Label>
                                                    <Input
                                                      value={
                                                        pe.targetNote ?? ""
                                                      }
                                                      onChange={(e) =>
                                                        updateProgExercise(
                                                          pe.id,
                                                          "targetNote",
                                                          e.target.value,
                                                        )
                                                      }
                                                      placeholder="e.g. 8+ rounds"
                                                      className="w-full"
                                                    />
                                                  </div>
                                                )}
                                                <div className="space-y-2 md:col-span-2">
                                                  <Label>
                                                    Description / Time
                                                    (Optional)
                                                  </Label>
                                                  <Textarea
                                                    value={pe.description || ""}
                                                    onChange={(e) =>
                                                      updateProgExercise(
                                                        pe.id,
                                                        "description",
                                                        e.target.value,
                                                      )
                                                    }
                                                    placeholder={
                                                      pe.sectionType ===
                                                      "Freestyle"
                                                        ? "Write the full workout here — e.g. 40 Min AMRAP\n500m Row\n200m Run\n500m Ski"
                                                        : pe.sectionType ===
                                                            "AMRAP"
                                                          ? "e.g. 15 Minutes"
                                                          : "e.g. Complete 3 rounds..."
                                                    }
                                                    className={`min-h-[80px] ${pe.sectionType === "Freestyle" ? "min-h-[160px]" : ""}`}
                                                  />
                                                </div>
                                                <div className="flex items-center justify-between gap-3 md:col-span-2 rounded-lg border border-border bg-muted/30 p-3">
                                                  <div className="space-y-0.5">
                                                    <Label className="text-sm font-bold">
                                                      Members pick one option
                                                    </Label>
                                                    <p className="text-xs text-muted-foreground leading-snug">
                                                      Offer this section's
                                                      supersets as alternatives
                                                      — the member logs only the
                                                      one they choose.
                                                    </p>
                                                  </div>
                                                  <Switch
                                                    checked={!!pe.pickOne}
                                                    onCheckedChange={(v) =>
                                                      updateProgExercise(
                                                        pe.id,
                                                        "pickOne",
                                                        v,
                                                      )
                                                    }
                                                  />
                                                </div>
                                                <LeaderboardSectionFields
                                                  pe={pe}
                                                  updateProgExercise={
                                                    updateProgExercise
                                                  }
                                                />
                                                {pe.sectionType ===
                                                  "AI Engine" && (
                                                  <div className="md:col-span-2 pt-2">
                                                    <Button
                                                      variant="default"
                                                      className="w-full gap-2 bg-primary text-primary-foreground font-bold tracking-wide"
                                                      onClick={() =>
                                                        handleGenerateEngineWorkout(
                                                          pe.id,
                                                        )
                                                      }
                                                      disabled={isGeneratingAI}
                                                    >
                                                      {isGeneratingAI ? (
                                                        <Loader2 className="h-4 w-4 animate-spin" />
                                                      ) : (
                                                        <Sparkles className="h-4 w-4" />
                                                      )}
                                                      {isGeneratingAI
                                                        ? "Generating..."
                                                        : "Generate 40-Min Engine Workout"}
                                                    </Button>
                                                  </div>
                                                )}
                                              </div>
                                            ) : (
                                              <div className="flex-1 flex flex-col gap-3">
                                                <div className="flex flex-col md:flex-row gap-2 md:items-center">
                                                  <div className="w-full md:w-40 shrink-0">
                                                    <Select
                                                      value={
                                                        pe.blockType ||
                                                        "Strength"
                                                      }
                                                      onValueChange={(v) => {
                                                        const updatedWorkouts =
                                                          [...progWorkouts];
                                                        const ex =
                                                          updatedWorkouts[
                                                            selectedWorkoutIndex
                                                          ].exercises.find(
                                                            (e: any) =>
                                                              e.id === pe.id,
                                                          );
                                                        if (ex) {
                                                          ex.blockType = v;
                                                          ex.name = "";
                                                        }
                                                        setProgWorkouts(
                                                          updatedWorkouts,
                                                        );
                                                      }}
                                                    >
                                                      <SelectTrigger className="h-10 bg-muted/20">
                                                        <SelectValue placeholder="Block Type" />
                                                      </SelectTrigger>
                                                      <SelectContent>
                                                        <SelectItem value="Strength">
                                                          Strength
                                                        </SelectItem>
                                                        <SelectItem value="Cardio">
                                                          Cardio
                                                        </SelectItem>
                                                        <SelectItem value="Mobility">
                                                          Mobility
                                                        </SelectItem>
                                                        <SelectItem value="Activation">
                                                          Activation
                                                        </SelectItem>
                                                      </SelectContent>
                                                    </Select>
                                                  </div>
                                                  <div className="flex-1 flex gap-2">
                                                    <Popover>
                                                      <PopoverTrigger asChild>
                                                        <Button
                                                          variant="outline"
                                                          role="combobox"
                                                          className={cn(
                                                            "h-10 font-medium justify-between flex-1 overflow-hidden",
                                                            !pe.name &&
                                                              "text-muted-foreground",
                                                          )}
                                                        >
                                                          <span className="truncate">
                                                            {pe.name
                                                              ? exById[
                                                                  String(
                                                                    pe.name,
                                                                  )
                                                                ]?.name ||
                                                                "Select Exercise..."
                                                              : "Select Exercise..."}
                                                          </span>
                                                          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                                                        </Button>
                                                      </PopoverTrigger>
                                                      <PopoverContent
                                                        className="w-[300px] p-0"
                                                        align="start"
                                                      >
                                                        <Command>
                                                          <CommandInput placeholder="Search exercises..." />
                                                          <CommandList>
                                                            <CommandEmpty>
                                                              No exercise found.
                                                            </CommandEmpty>
                                                            <CommandGroup>
                                                              {sortedExercises
                                                                .filter(
                                                                  (ex) => {
                                                                    if (
                                                                      !pe.blockType
                                                                    )
                                                                      return true;
                                                                    const cats =
                                                                      toArr(
                                                                        ex.category,
                                                                      ).length
                                                                        ? toArr(
                                                                            ex.category,
                                                                          )
                                                                        : [
                                                                            "Strength",
                                                                          ];
                                                                    const movs =
                                                                      toArr(
                                                                        ex.movementType,
                                                                      );
                                                                    return (
                                                                      cats.includes(
                                                                        pe.blockType,
                                                                      ) ||
                                                                      movs.includes(
                                                                        pe.blockType,
                                                                      )
                                                                    );
                                                                  },
                                                                )
                                                                .map((ex) => (
                                                                  <CommandItem
                                                                    key={ex.id}
                                                                    value={
                                                                      ex.name
                                                                    }
                                                                    onSelect={() => {
                                                                      updateProgExerciseFields(
                                                                        pe.id,
                                                                        {
                                                                          name: ex.id,
                                                                          trackingType:
                                                                            defaultTrackingFor(
                                                                              ex,
                                                                            ),
                                                                          trackingMode:
                                                                            undefined,
                                                                        },
                                                                      );
                                                                    }}
                                                                  >
                                                                    <Check
                                                                      className={cn(
                                                                        "mr-2 h-4 w-4 shrink-0",
                                                                        pe.name ===
                                                                          ex.id
                                                                          ? "opacity-100"
                                                                          : "opacity-0",
                                                                      )}
                                                                    />
                                                                    <span className="truncate">
                                                                      {ex.name}{" "}
                                                                      {ex.movementType
                                                                        ? `(${Array.isArray(ex.movementType) ? ex.movementType.join(", ") : ex.movementType})`
                                                                        : ""}
                                                                    </span>
                                                                  </CommandItem>
                                                                ))}
                                                            </CommandGroup>
                                                          </CommandList>
                                                        </Command>
                                                      </PopoverContent>
                                                    </Popover>
                                                    <Button
                                                      variant="outline"
                                                      size="icon"
                                                      className="h-10 w-10 shrink-0"
                                                      onClick={() =>
                                                        handleShuffleExercise(
                                                          pe.id,
                                                        )
                                                      }
                                                      title="Shuffle Exercise"
                                                    >
                                                      <svg
                                                        width="15"
                                                        height="15"
                                                        viewBox="0 0 15 15"
                                                        fill="none"
                                                        xmlns="http://www.w3.org/2000/svg"
                                                      >
                                                        <path
                                                          d="M1.84998 7.49998C1.84998 4.66458 4.05979 2.23981 6.89998 1.92253V0.845728C3.47344 1.16915 0.849976 4.0402 0.849976 7.49998C0.849976 10.9598 3.47344 13.8308 6.89998 14.1542V13.0774C4.05979 12.7601 1.84998 10.3354 1.84998 7.49998ZM13.15 7.49998C13.15 10.3354 10.9402 12.7601 8.09998 13.0774V14.1542C11.5265 13.8308 14.15 10.9598 14.15 7.49998C14.15 4.0402 11.5265 1.16915 8.09998 0.845728V1.92253C10.9402 2.23981 13.15 4.66458 13.15 7.49998Z"
                                                          fill="currentColor"
                                                          fillRule="evenodd"
                                                          clipRule="evenodd"
                                                        ></path>
                                                      </svg>
                                                    </Button>
                                                    <SmartSwapButton
                                                      exerciseId={String(
                                                        pe.name,
                                                      )}
                                                      exerciseName={
                                                        exById[String(pe.name)]
                                                          ?.name || pe.name
                                                      }
                                                      allExercises={exercises}
                                                      weekWorkouts={
                                                        progWorkouts
                                                      }
                                                      sessionIndex={
                                                        selectedWorkoutIndex
                                                      }
                                                      onSwap={(
                                                        newId,
                                                        newName,
                                                      ) => {
                                                        updateProgExerciseFields(
                                                          pe.id,
                                                          {
                                                            name: newId,
                                                            trackingType:
                                                              defaultTrackingFor(
                                                                exById[newId],
                                                              ),
                                                            trackingMode:
                                                              undefined,
                                                          },
                                                        );
                                                        toast.success(
                                                          `Swapped for ${newName}`,
                                                        );
                                                        if (
                                                          linkRounds &&
                                                          newProgType ===
                                                            "GroupPT"
                                                        ) {
                                                          const session =
                                                            progWorkouts[
                                                              selectedWorkoutIndex
                                                            ];
                                                          const sibs =
                                                            otherRoundWeeks(
                                                              Number(
                                                                session.week,
                                                              ),
                                                            );
                                                          if (sibs.length)
                                                            toast.success(
                                                              "Updated across weeks " +
                                                                sibs.join(", "),
                                                            );
                                                        }
                                                      }}
                                                    />
                                                    <TrackingTypeSelector
                                                      value={pe.trackingType}
                                                      onChange={(types) => {
                                                        updateProgExerciseFields(
                                                          pe.id,
                                                          {
                                                            trackingType: types,
                                                            trackingMode:
                                                              undefined,
                                                          },
                                                        );
                                                      }}
                                                    />
                                                    <button
                                                      className={`h-10 px-2.5 rounded-md border text-[10px] font-bold uppercase whitespace-nowrap shrink-0 ${pe.reference ? "bg-primary text-primary-foreground border-primary" : "border-border text-muted-foreground"}`}
                                                      onClick={() =>
                                                        updateProgExercise(
                                                          pe.id,
                                                          "reference",
                                                          !pe.reference,
                                                        )
                                                      }
                                                      title="Reference only — no set logging"
                                                    >
                                                      Ref
                                                    </button>
                                                  </div>
                                                </div>

                                                {pe.reference ? (
                                                  <div className="flex items-center gap-2 bg-primary/5 p-3 rounded-md border border-primary/20">
                                                    <span className="text-[10px] font-bold uppercase tracking-wider text-primary">
                                                      Reference only
                                                    </span>
                                                    <span className="text-xs text-muted-foreground">
                                                      Video reference — no set
                                                      logging
                                                    </span>
                                                  </div>
                                                ) : (
                                                  <div className="flex flex-wrap items-center gap-x-6 gap-y-3 bg-muted/20 p-3 rounded-md border border-border/50">
                                                    <div className="flex flex-wrap items-center gap-4">
                                                      {(() => {
                                                        const libEx =
                                                          exById[
                                                            String(pe.name)
                                                          ];
                                                        const rawTrack =
                                                          pe.trackingType ??
                                                          libEx?.trackingType ??
                                                          "Weight & Reps";
                                                        const trackingArray = (
                                                          Array.isArray(
                                                            rawTrack,
                                                          )
                                                            ? rawTrack
                                                            : String(
                                                                rawTrack,
                                                              ).split(/[;,]/)
                                                        )
                                                          .map((s) => s.trim())
                                                          .filter(Boolean);

                                                        const canWR =
                                                          trackingArray.includes(
                                                            "Weight & Reps",
                                                          );
                                                        const canWD =
                                                          trackingArray.includes(
                                                            "Weight & Distance",
                                                          );
                                                        const canRepsOnly =
                                                          trackingArray.includes(
                                                            "Reps Only",
                                                          );
                                                        const canTime =
                                                          trackingArray.includes(
                                                            "Time Only",
                                                          ) ||
                                                          trackingArray.includes(
                                                            "Distance & Time",
                                                          );
                                                        const canDist =
                                                          trackingArray.includes(
                                                            "Distance & Time",
                                                          ) || canWD;
                                                        const canCals =
                                                          trackingArray.includes(
                                                            "Calories",
                                                          );

                                                        const hasBoth =
                                                          canWR && canTime;
                                                        const activeMode =
                                                          pe.trackingMode ||
                                                          (canWR
                                                            ? "reps"
                                                            : canTime
                                                              ? "time"
                                                              : "reps");

                                                        const showWR =
                                                          canWR &&
                                                          (!hasBoth ||
                                                            activeMode ===
                                                              "reps");
                                                        const showWD = canWD;
                                                        const showRepsOnly =
                                                          canRepsOnly;
                                                        const showTime =
                                                          canTime &&
                                                          (!hasBoth ||
                                                            activeMode ===
                                                              "time");

                                                        return (
                                                          <>
                                                            <div className="flex flex-col gap-1.5 w-16">
                                                              <Label className="text-[10px] uppercase text-muted-foreground font-bold">
                                                                Sets
                                                              </Label>
                                                              <Input
                                                                type="number"
                                                                className="h-8 text-center"
                                                                value={pe.sets}
                                                                onChange={(e) =>
                                                                  updateProgExercise(
                                                                    pe.id,
                                                                    "sets",
                                                                    parseInt(
                                                                      e.target
                                                                        .value,
                                                                    ) || 0,
                                                                  )
                                                                }
                                                              />
                                                            </div>
                                                            {hasBoth && (
                                                              <div className="flex flex-col gap-1.5 w-32 mr-2">
                                                                <Label className="text-[10px] uppercase text-muted-foreground font-bold">
                                                                  Mode
                                                                </Label>
                                                                <div className="flex bg-muted/50 rounded-md p-0.5 border border-border">
                                                                  <button
                                                                    className={`flex-1 text-[10px] uppercase font-bold py-1 rounded-sm ${activeMode === "reps" ? "bg-background shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
                                                                    onClick={() => {
                                                                      updateProgExercise(
                                                                        pe.id,
                                                                        "trackingMode",
                                                                        "reps",
                                                                      );
                                                                      updateProgExercise(
                                                                        pe.id,
                                                                        "timeMins",
                                                                        0,
                                                                      );
                                                                      updateProgExercise(
                                                                        pe.id,
                                                                        "timeSecs",
                                                                        0,
                                                                      );
                                                                    }}
                                                                  >
                                                                    Reps
                                                                  </button>
                                                                  <button
                                                                    className={`flex-1 text-[10px] uppercase font-bold py-1 rounded-sm ${activeMode === "time" ? "bg-background shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
                                                                    onClick={() => {
                                                                      updateProgExercise(
                                                                        pe.id,
                                                                        "trackingMode",
                                                                        "time",
                                                                      );
                                                                      updateProgExercise(
                                                                        pe.id,
                                                                        "reps",
                                                                        0,
                                                                      );
                                                                    }}
                                                                  >
                                                                    Time
                                                                  </button>
                                                                </div>
                                                              </div>
                                                            )}
                                                            {showWR && (
                                                              <div className="flex flex-col gap-1.5 w-16">
                                                                <Label className="text-[10px] uppercase text-muted-foreground font-bold">
                                                                  Reps
                                                                </Label>
                                                                <Input
                                                                  type="number"
                                                                  className="h-8 text-center"
                                                                  value={
                                                                    pe.reps
                                                                  }
                                                                  onChange={(
                                                                    e,
                                                                  ) =>
                                                                    updateProgExercise(
                                                                      pe.id,
                                                                      "reps",
                                                                      parseInt(
                                                                        e.target
                                                                          .value,
                                                                      ) || 0,
                                                                    )
                                                                  }
                                                                />
                                                              </div>
                                                            )}
                                                            {showWD && (
                                                              <div className="flex flex-col gap-1.5 w-16">
                                                                <Label className="text-[10px] uppercase text-muted-foreground font-bold">
                                                                  KG
                                                                </Label>
                                                                <Input
                                                                  type="number"
                                                                  className="h-8 text-center"
                                                                  value={
                                                                    pe.weight ||
                                                                    0
                                                                  }
                                                                  onChange={(
                                                                    e,
                                                                  ) =>
                                                                    updateProgExercise(
                                                                      pe.id,
                                                                      "weight",
                                                                      parseFloat(
                                                                        e.target
                                                                          .value,
                                                                      ) || 0,
                                                                    )
                                                                  }
                                                                />
                                                              </div>
                                                            )}
                                                            {showRepsOnly && (
                                                              <div className="flex flex-col gap-1.5 w-16">
                                                                <Label className="text-[10px] uppercase text-muted-foreground font-bold">
                                                                  Reps
                                                                </Label>
                                                                <Input
                                                                  type="number"
                                                                  className="h-8 text-center"
                                                                  value={
                                                                    pe.reps
                                                                  }
                                                                  onChange={(
                                                                    e,
                                                                  ) =>
                                                                    updateProgExercise(
                                                                      pe.id,
                                                                      "reps",
                                                                      parseInt(
                                                                        e.target
                                                                          .value,
                                                                      ) || 0,
                                                                    )
                                                                  }
                                                                />
                                                              </div>
                                                            )}
                                                            {canDist && (
                                                              <div className="flex flex-col gap-1.5 w-20">
                                                                <Label className="text-[10px] uppercase text-muted-foreground font-bold">
                                                                  Metre
                                                                </Label>
                                                                <Input
                                                                  type="number"
                                                                  className="h-8 text-center"
                                                                  value={
                                                                    pe.distance ||
                                                                    0
                                                                  }
                                                                  onChange={(
                                                                    e,
                                                                  ) =>
                                                                    updateProgExercise(
                                                                      pe.id,
                                                                      "distance",
                                                                      parseInt(
                                                                        e.target
                                                                          .value,
                                                                      ) || 0,
                                                                    )
                                                                  }
                                                                />
                                                              </div>
                                                            )}
                                                            {showTime && (
                                                              <>
                                                                <div className="flex flex-col gap-1.5 w-16">
                                                                  <Label className="text-[10px] uppercase text-muted-foreground font-bold">
                                                                    Mins
                                                                  </Label>
                                                                  <Input
                                                                    type="number"
                                                                    className="h-8 text-center"
                                                                    value={
                                                                      pe.timeMins ||
                                                                      0
                                                                    }
                                                                    onChange={(
                                                                      e,
                                                                    ) =>
                                                                      updateProgExercise(
                                                                        pe.id,
                                                                        "timeMins",
                                                                        parseInt(
                                                                          e
                                                                            .target
                                                                            .value,
                                                                        ) || 0,
                                                                      )
                                                                    }
                                                                  />
                                                                </div>
                                                                <div className="flex flex-col gap-1.5 w-16">
                                                                  <Label className="text-[10px] uppercase text-muted-foreground font-bold">
                                                                    Secs
                                                                  </Label>
                                                                  <Input
                                                                    type="number"
                                                                    className="h-8 text-center"
                                                                    value={
                                                                      pe.timeSecs ||
                                                                      0
                                                                    }
                                                                    onChange={(
                                                                      e,
                                                                    ) =>
                                                                      updateProgExercise(
                                                                        pe.id,
                                                                        "timeSecs",
                                                                        parseInt(
                                                                          e
                                                                            .target
                                                                            .value,
                                                                        ) || 0,
                                                                      )
                                                                    }
                                                                  />
                                                                </div>
                                                              </>
                                                            )}
                                                            {canCals && (
                                                              <div className="flex flex-col gap-1.5 w-16">
                                                                <Label className="text-[10px] uppercase text-muted-foreground font-bold">
                                                                  Cals
                                                                </Label>
                                                                <Input
                                                                  type="number"
                                                                  className="h-8 text-center"
                                                                  value={
                                                                    pe.calories ||
                                                                    (pe.reps > 0
                                                                      ? pe.reps
                                                                      : 0)
                                                                  }
                                                                  onChange={(
                                                                    e,
                                                                  ) => {
                                                                    const v =
                                                                      parseInt(
                                                                        e.target
                                                                          .value,
                                                                      ) || 0;
                                                                    updateProgExerciseFields(
                                                                      pe.id,
                                                                      {
                                                                        calories:
                                                                          v,
                                                                        reps: v,
                                                                      },
                                                                    );
                                                                  }}
                                                                />
                                                              </div>
                                                            )}
                                                          </>
                                                        );
                                                      })()}
                                                      <div className="flex flex-col gap-1.5 w-16">
                                                        <Label className="text-[10px] uppercase text-muted-foreground font-bold">
                                                          Rest(s)
                                                        </Label>
                                                        <Input
                                                          type="number"
                                                          className="h-8 text-center"
                                                          value={pe.rest || 0}
                                                          onChange={(e) =>
                                                            updateProgExercise(
                                                              pe.id,
                                                              "rest",
                                                              parseInt(
                                                                e.target.value,
                                                              ) || 0,
                                                            )
                                                          }
                                                        />
                                                      </div>
                                                    </div>
                                                  </div>
                                                )}
                                                <div className="flex items-center gap-4 ml-auto">
                                                  {(newProgType === "program" ||
                                                    newProgType ===
                                                      "GroupPT") && (
                                                    <Button
                                                      variant="secondary"
                                                      size="sm"
                                                      className="h-8 text-xs whitespace-nowrap"
                                                      onClick={() =>
                                                        handleApplyToWeek(pe.id)
                                                      }
                                                    >
                                                      Apply to Week
                                                    </Button>
                                                  )}
                                                  <div className="flex items-center gap-2">
                                                    <Checkbox
                                                      id={`eside-${pe.id}`}
                                                      checked={pe.eachSide}
                                                      onCheckedChange={(c) =>
                                                        updateProgExercise(
                                                          pe.id,
                                                          "eachSide",
                                                          !!c,
                                                        )
                                                      }
                                                    />
                                                    <Label
                                                      htmlFor={`eside-${pe.id}`}
                                                      className="text-xs font-medium cursor-pointer"
                                                    >
                                                      Each Side
                                                    </Label>
                                                  </div>
                                                  <Button
                                                    variant={
                                                      pe.linkedToNext
                                                        ? "default"
                                                        : "outline"
                                                    }
                                                    size="sm"
                                                    className={`h-8 gap-1.5 ${pe.linkedToNext ? "bg-primary text-primary-foreground" : ""}`}
                                                    onClick={() =>
                                                      updateProgExercise(
                                                        pe.id,
                                                        "linkedToNext",
                                                        !pe.linkedToNext,
                                                      )
                                                    }
                                                    title={
                                                      pe.linkedToNext
                                                        ? "Unlink from next"
                                                        : "Link to next as superset"
                                                    }
                                                  >
                                                    {pe.linkedToNext ? (
                                                      <Link2Off className="h-3.5 w-3.5" />
                                                    ) : (
                                                      <Link2 className="h-3.5 w-3.5" />
                                                    )}
                                                    <span className="text-xs">
                                                      Superset
                                                    </span>
                                                  </Button>
                                                </div>
                                                <div className="w-full">
                                                  <Input
                                                    placeholder="Coaching notes (visible to member)..."
                                                    value={
                                                      pe.coachingNotes || ""
                                                    }
                                                    onChange={(e) =>
                                                      updateProgExercise(
                                                        pe.id,
                                                        "coachingNotes",
                                                        e.target.value,
                                                      )
                                                    }
                                                    className="h-8 text-xs bg-background"
                                                  />
                                                </div>
                                              </div>
                                            )}

                                            <Button
                                              variant="ghost"
                                              size="icon"
                                              className={`text-destructive shrink-0 self-center ${pe.isSection ? "mt-6" : ""}`}
                                              onClick={() =>
                                                handleRemoveProgExercise(pe.id)
                                              }
                                            >
                                              <Trash2 className="h-4 w-4" />
                                            </Button>
                                          </div>
                                        )}
                                      </Draggable>
                                    ))
                                  )}
                                  {provided.placeholder}
                                </div>
                              )}
                            </Droppable>
                          </DragDropContext>

                          <div className="flex gap-2 justify-center pt-4 border-t border-border mt-4">
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="gap-2"
                                >
                                  <Heading className="h-4 w-4" /> Add Section
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent>
                                <DropdownMenuItem
                                  onClick={() => handleAddProgSection("Normal")}
                                >
                                  Normal Block
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  onClick={() => handleAddProgSection("AMRAP")}
                                >
                                  AMRAP Block
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  onClick={() => handleAddProgSection("EMOM")}
                                >
                                  EMOM Block
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  onClick={() =>
                                    handleAddProgSection("Circuit")
                                  }
                                >
                                  Circuit Block
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  onClick={() =>
                                    handleAddProgSection("AI Engine")
                                  }
                                >
                                  AI Engine Builder
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={handleAddProgExercise}
                              className="gap-2"
                            >
                              <Plus className="h-4 w-4" /> Add Exercise
                            </Button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
              <div className="flex gap-2 mt-6 pt-6 border-t border-border">
                <Button onClick={handleAddProgram} className="flex-1 gap-2">
                  <Dumbbell className="h-4 w-4" />{" "}
                  {editingProgramId
                    ? newProgType === "wow"
                      ? "Update WOW"
                      : "Update Program"
                    : newProgType === "wow"
                      ? "Save WOW"
                      : "Save Program"}
                </Button>
                {editingProgramId && (
                  <Button
                    variant="outline"
                    onClick={() => {
                      setEditingProgramId(null);
                      setNewProgName("");
                      setNewProgDesc("");
                      setProgWorkouts([]);
                      if (newProgType === "wow") {
                        setActiveTab("wow");
                      }
                    }}
                  >
                    Cancel
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>

          <div className="flex items-center justify-between mt-6 mb-4">
            <h3 className="text-xl font-heading tracking-wider">
              Existing Programs
            </h3>
            <Button
              variant="outline"
              className="gap-2"
              onClick={handleExportProgramsData}
            >
              <Download className="h-4 w-4" /> Backup to JSON
            </Button>
          </div>

          <ExistingProgramsList
            programs={programs}
            exById={exById}
            onEdit={handleEditProgram}
            onDuplicate={handleDuplicateProgram}
            onDelete={handleDeleteProgram}
          />
        </TabsContent>
        <TabsContent value="wow" className="space-y-6 mt-6">
          <div className="flex justify-between items-center mb-6">
            <h3 className="font-heading text-2xl uppercase">
              Workout of the Week
            </h3>
            <Button
              onClick={() => {
                setEditingProgramId(null);
                setNewProgType("wow");
                setNewProgName("");
                setNewProgDesc("");
                setWowScoreType("time");
                setWowScaledAllowed(true);
                setWowWeekStart("");
                setProgWorkouts([
                  {
                    week: 1,
                    day: 1,
                    date: "",
                    name: "Workout of the Week",
                    exercises: [],
                  },
                ]);
                setActiveTab("programs");
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className="gap-2"
            >
              <Plus className="h-4 w-4" /> Create New WOW
            </Button>
          </div>

          <h3 className="font-heading text-2xl uppercase mt-8 mb-4">
            Past WOWs
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {wows.map((w) => (
              <Card key={w.id} className="bg-card border-border">
                <CardContent className="p-4 flex justify-between items-center">
                  <div>
                    <h4 className="font-bold">{w.name}</h4>
                    <p className="text-sm text-muted-foreground">
                      W/C {new Date(w.week_start).toLocaleDateString()}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setEditingProgramId(w.id);
                        setNewProgType("wow");
                        setNewProgName(w.name);
                        setNewProgDesc(w.description || "");
                        setWowScoreType(w.score_type || "time");
                        setWowScaledAllowed(w.scaled_allowed ?? true);
                        setWowWeekStart(w.week_start || "");
                        setProgWorkouts([
                          {
                            week: 1,
                            day: 1,
                            date: "",
                            name: "Workout of the Week",
                            exercises: w.exercises || [],
                          },
                        ]);
                        // Switch to programs tab
                        setActiveTab("programs");
                        window.scrollTo({ top: 0, behavior: "smooth" });
                      }}
                    >
                      Edit in Builder
                    </Button>
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={() => handleDeleteWow(w.id)}
                    >
                      Delete
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="members" className="space-y-6 mt-6">
          <div className="flex flex-col md:flex-row gap-4 mb-6">
            <Card ref={inviteCardRef} className="flex-1 bg-card border-border">
              <CardHeader>
                <CardTitle>Invite Member</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Name</Label>
                    <Input
                      value={inviteName}
                      onChange={(e) => setInviteName(e.target.value)}
                      placeholder="Jane Doe"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Email</Label>
                    <Input
                      type="email"
                      value={inviteEmail}
                      onChange={(e) => setInviteEmail(e.target.value)}
                      placeholder="jane@example.com"
                    />
                  </div>
                </div>
                <p className="text-xs text-muted-foreground">
                  Access is set automatically from the member's membership. You
                  can fine-tune their streams later from their card.
                </p>
                <Button
                  onClick={handleInvite}
                  disabled={isInviting || !inviteName || !inviteEmail}
                >
                  {isInviting ? (
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  ) : (
                    <Users className="h-4 w-4 mr-2" />
                  )}
                  Send Invite
                </Button>
              </CardContent>
            </Card>
            <Card className="flex-1 bg-card border-border">
              <CardHeader>
                <CardTitle>Bulk Import</CardTitle>
                <CardDescription>
                  Upload a CSV with columns: name, email, access (optional,
                  semicolon separated)
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex items-center gap-4">
                  <Input
                    type="file"
                    accept=".csv"
                    onChange={handleBulkInvite}
                    disabled={isBulkInviting}
                  />
                  {isBulkInviting && (
                    <Loader2 className="h-4 w-4 animate-spin text-primary" />
                  )}
                </div>
              </CardContent>
            </Card>
          </div>

          <MembersGrid
            members={members}
            staffSecret={staffSecret}
            adoption={adoption}
            onSetAccess={handleSetAccess}
            onViewActivity={handleViewActivity}
            onInviteMember={handleInviteFromBoard}
            onSetStaff={handleSetStaff}
            onSetOnlineClient={handleSetOnlineClient}
            onBulkInvite={async (list) => {
              try {
                const res = await bulkInviteNotOnApp(staffSecret, list);
                toast.success(
                  `Invited ${res.invited.length} member${res.invited.length === 1 ? "" : "s"}`,
                );
                loadMembers();
              } catch (e: any) {
                toast.error(`Bulk invite failed: ${e.message}`);
              }
            }}
          />
        </TabsContent>

        <TabsContent value="nutrition" className="space-y-6 mt-6">
          <Card className="bg-card border-border">
            <CardHeader>
              <CardTitle className="text-lg">Nutrition Sections</CardTitle>
              <CardDescription>
                Switch a section on when it's ready — members see it instantly.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-2 md:grid-cols-3 gap-4">
              {[
                { flag: "nutrition_calculator", label: "Calorie Calculator" },
                { flag: "nutrition_progress", label: "Progress" },
                { flag: "nutrition_habits", label: "Habit Tracking" },
                { flag: "nutrition_recipes", label: "Recipes" },
                { flag: "nutrition_meal_plans", label: "Meal Plans" },
                { flag: "nutrition_education", label: "Education" },
              ].map((s) => (
                <div
                  key={s.flag}
                  className="flex items-center justify-between gap-2 p-3 rounded-lg border border-border bg-muted/30"
                >
                  <Label className="text-sm font-bold cursor-pointer">
                    {s.label}
                  </Label>
                  <Switch
                    checked={appFlags?.[s.flag] ?? false}
                    onCheckedChange={(v) => toggleFlag(s.flag, v)}
                  />
                </div>
              ))}
            </CardContent>
          </Card>
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <h3 className="text-2xl font-heading tracking-wider">
                Nutrition
              </h3>
              <div className="flex bg-muted p-1 rounded-lg">
                <Button
                  variant={
                    nutritionSubView === "coaching" ? "default" : "ghost"
                  }
                  size="sm"
                  className="h-8 text-xs px-4"
                  onClick={() => setNutritionSubView("coaching")}
                >
                  Coaching
                </Button>
                <Button
                  variant={nutritionSubView === "library" ? "default" : "ghost"}
                  size="sm"
                  className="h-8 text-xs px-4"
                  onClick={() => setNutritionSubView("library")}
                >
                  Habit Library
                </Button>
              </div>
            </div>

            {nutritionSubView === "coaching" ? (
              <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
                <Input
                  placeholder="Search members..."
                  value={nutritionSearch}
                  onChange={(e) => setNutritionSearch(e.target.value)}
                  className="max-w-[200px] h-9"
                />
                <Select
                  value={nutritionFilter}
                  onValueChange={(v: any) => setNutritionFilter(v)}
                >
                  <SelectTrigger className="w-[130px] h-9">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Members</SelectItem>
                    <SelectItem value="attention">Needs Attention</SelectItem>
                    <SelectItem value="coached">1-1 Coached</SelectItem>
                  </SelectContent>
                </Select>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={loadNutritionMembers}
                  className="h-9"
                >
                  <History className="h-4 w-4 mr-2" /> Refresh
                </Button>
              </div>
            ) : (
              <Button
                variant="outline"
                size="sm"
                onClick={loadHabitLibrary}
                className="h-9"
              >
                <History className="h-4 w-4 mr-2" /> Refresh Library
              </Button>
            )}
          </div>

          {nutritionSubView === "coaching" ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {nutritionMembers
                .filter((m) => {
                  const matchesSearch =
                    m.name
                      ?.toLowerCase()
                      .includes(nutritionSearch.toLowerCase()) ||
                    m.email
                      ?.toLowerCase()
                      .includes(nutritionSearch.toLowerCase());
                  const requiresAttention =
                    m.consistency < 50 ||
                    (m.lastCheckin &&
                      new Date().getTime() - new Date(m.lastCheckin).getTime() >
                        3 * 24 * 60 * 60 * 1000);

                  if (nutritionFilter === "attention")
                    return matchesSearch && requiresAttention;
                  if (nutritionFilter === "coached")
                    return matchesSearch && m.coached;
                  return matchesSearch;
                })
                .sort((a, b) => {
                  const aAttn =
                    a.consistency < 50 ||
                    (a.lastCheckin &&
                      new Date().getTime() - new Date(a.lastCheckin).getTime() >
                        3 * 24 * 60 * 60 * 1000);
                  const bAttn =
                    b.consistency < 50 ||
                    (b.lastCheckin &&
                      new Date().getTime() - new Date(b.lastCheckin).getTime() >
                        3 * 24 * 60 * 60 * 1000);
                  if (aAttn && !bAttn) return -1;
                  if (!aAttn && bAttn) return 1;
                  return 0;
                })
                .map((member: any) => {
                  const noCheckinDays = member.lastCheckin
                    ? Math.floor(
                        (new Date().getTime() -
                          new Date(member.lastCheckin).getTime()) /
                          (24 * 60 * 60 * 1000),
                      )
                    : 999;
                  const requiresAttention =
                    member.consistency < 50 || noCheckinDays >= 3;

                  return (
                    <Card
                      key={member.memberId}
                      className={cn(
                        "bg-card border-border relative overflow-hidden",
                        requiresAttention &&
                          "border-destructive/50 ring-1 ring-destructive/20",
                      )}
                    >
                      {requiresAttention && (
                        <div className="absolute top-0 right-0 p-1">
                          <Badge
                            variant="destructive"
                            className="text-[8px] uppercase px-1 h-4"
                          >
                            Attention
                          </Badge>
                        </div>
                      )}
                      <CardHeader className="pb-2">
                        <div className="flex justify-between items-start">
                          <div>
                            <CardTitle className="text-lg">
                              {member.name || "Unknown"}
                            </CardTitle>
                            <CardDescription className="text-xs">
                              {member.email}
                            </CardDescription>
                          </div>
                          {member.coached && (
                            <span className="bg-primary/20 text-primary text-[10px] px-2 py-0.5 rounded font-bold uppercase">
                              Coached
                            </span>
                          )}
                        </div>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <div className="grid grid-cols-2 gap-2 text-sm">
                          <div className="bg-muted p-2 rounded">
                            <span className="text-muted-foreground text-[10px] uppercase font-bold block">
                              Goal
                            </span>
                            <span className="font-medium capitalize text-xs">
                              {member.goal?.replace("_", " ") || "None"}
                            </span>
                          </div>
                          <div className="bg-muted p-2 rounded">
                            <span className="text-muted-foreground text-[10px] uppercase font-bold block">
                              Consistency
                            </span>
                            <span
                              className={cn(
                                "font-medium text-xs",
                                member.consistency < 50
                                  ? "text-destructive"
                                  : "text-primary",
                              )}
                            >
                              {member.consistency}%
                            </span>
                          </div>
                        </div>

                        <div className="space-y-1">
                          <Label className="text-[10px] uppercase font-bold text-muted-foreground">
                            Active Habit(s)
                          </Label>
                          {member.activeHabits?.length > 0 ? (
                            <div className="flex flex-wrap gap-1">
                              {member.activeHabits.map((h: any) => (
                                <Badge
                                  key={h.id}
                                  variant="outline"
                                  className="text-[10px] bg-primary/5 border-primary/20 text-primary py-0 h-5"
                                >
                                  {h.name}
                                </Badge>
                              ))}
                            </div>
                          ) : (
                            <p className="text-xs text-muted-foreground italic">
                              None active
                            </p>
                          )}
                          {noCheckinDays > 0 && (
                            <p
                              className={cn(
                                "text-[10px] font-bold uppercase mt-1",
                                noCheckinDays >= 3
                                  ? "text-destructive"
                                  : "text-muted-foreground",
                              )}
                            >
                              Last check-in:{" "}
                              {noCheckinDays === 999
                                ? "Never"
                                : `${noCheckinDays}d ago`}
                            </p>
                          )}
                        </div>

                        <div className="pt-2 space-y-3 border-t border-border">
                          <div className="flex items-center justify-between">
                            <Label
                              htmlFor={`coached-${member.memberId}`}
                              className="text-xs font-bold uppercase cursor-pointer"
                            >
                              1-1 Coached Tier
                            </Label>
                            <Checkbox
                              id={`coached-${member.memberId}`}
                              checked={member.coached}
                              onCheckedChange={(c) =>
                                handleSetCoached(member.memberId, !!c)
                              }
                            />
                          </div>

                          <div className="space-y-1">
                            <Label className="text-[10px] uppercase font-bold">
                              Override Next Habit
                            </Label>
                            <Select
                              onValueChange={(v) =>
                                handleSetNextHabit(member.memberId, parseInt(v))
                              }
                            >
                              <SelectTrigger className="h-8 text-xs">
                                <SelectValue placeholder="Select habit..." />
                              </SelectTrigger>
                              <SelectContent>
                                {nutritionHabits.map((h: any) => (
                                  <SelectItem
                                    key={h.id}
                                    value={h.id?.toString() || ""}
                                  >
                                    {h.name}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>

                          <div className="space-y-1">
                            <Label className="text-[10px] uppercase font-bold">
                              Coach Note / Macro Targets
                            </Label>
                            <div className="flex gap-2">
                              <Input
                                id={`note-${member.memberId}`}
                                placeholder="e.g. Aim for 180g Protein..."
                                className="h-8 text-xs"
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") {
                                    const target = e.target as HTMLInputElement;
                                    if (target.value.trim()) {
                                      handleAddCoachNote(
                                        member.memberId,
                                        member.activeHabits?.[0]?.id,
                                        target.value.trim(),
                                      );
                                      target.value = "";
                                    }
                                  }
                                }}
                              />
                              <Button
                                size="sm"
                                className="h-8 w-8 p-0"
                                onClick={() => {
                                  const input = document.getElementById(
                                    `note-${member.memberId}`,
                                  ) as HTMLInputElement;
                                  if (input?.value.trim()) {
                                    handleAddCoachNote(
                                      member.memberId,
                                      member.activeHabits?.[0]?.id,
                                      input.value.trim(),
                                    );
                                    input.value = "";
                                  }
                                }}
                              >
                                <Send className="h-3 w-3" />
                              </Button>
                            </div>
                          </div>

                          {member.coached && (
                            <Dialog>
                              <DialogTrigger asChild>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="w-full h-8 text-xs"
                                >
                                  Set Macro Targets
                                </Button>
                              </DialogTrigger>
                              <DialogContent>
                                <DialogHeader>
                                  <DialogTitle>
                                    Set Macros for {member.name}
                                  </DialogTitle>
                                </DialogHeader>
                                <div className="space-y-4 py-4">
                                  <div className="grid grid-cols-2 gap-4">
                                    <div className="space-y-2">
                                      <Label>Calories</Label>
                                      <Input
                                        id={`mac-cal-${member.memberId}`}
                                        type="number"
                                        defaultValue={
                                          member.macros?.calorie_target || ""
                                        }
                                      />
                                    </div>
                                    <div className="space-y-2">
                                      <Label>Protein (g)</Label>
                                      <Input
                                        id={`mac-pro-${member.memberId}`}
                                        type="number"
                                        defaultValue={
                                          member.macros?.protein_target || ""
                                        }
                                      />
                                    </div>
                                    <div className="space-y-2">
                                      <Label>Carbs (g)</Label>
                                      <Input
                                        id={`mac-crb-${member.memberId}`}
                                        type="number"
                                        defaultValue={
                                          member.macros?.carb_target || ""
                                        }
                                      />
                                    </div>
                                    <div className="space-y-2">
                                      <Label>Fat (g)</Label>
                                      <Input
                                        id={`mac-fat-${member.memberId}`}
                                        type="number"
                                        defaultValue={
                                          member.macros?.fat_target || ""
                                        }
                                      />
                                    </div>
                                  </div>
                                  <Button
                                    className="w-full"
                                    onClick={() => {
                                      const cal = parseInt(
                                        (
                                          document.getElementById(
                                            `mac-cal-${member.memberId}`,
                                          ) as HTMLInputElement
                                        ).value,
                                      );
                                      const pro = parseInt(
                                        (
                                          document.getElementById(
                                            `mac-pro-${member.memberId}`,
                                          ) as HTMLInputElement
                                        ).value,
                                      );
                                      const crb = parseInt(
                                        (
                                          document.getElementById(
                                            `mac-crb-${member.memberId}`,
                                          ) as HTMLInputElement
                                        ).value,
                                      );
                                      const fat = parseInt(
                                        (
                                          document.getElementById(
                                            `mac-fat-${member.memberId}`,
                                          ) as HTMLInputElement
                                        ).value,
                                      );
                                      handleSetMacros(member.memberId, {
                                        calorie_target: cal,
                                        protein_target: pro,
                                        carb_target: crb,
                                        fat_target: fat,
                                        tracking_enabled: true,
                                      });
                                    }}
                                  >
                                    Save Macros
                                  </Button>
                                </div>
                              </DialogContent>
                            </Dialog>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              {nutritionMembers.length === 0 && (
                <div className="col-span-full text-center py-12 text-muted-foreground bg-muted/20 rounded-lg border border-dashed">
                  <Users className="h-12 w-12 mx-auto mb-4 opacity-20" />
                  <p>No nutrition members found yet.</p>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-8">
              {[1, 2, 3].map((phase) => {
                const phaseHabits = habitLibrary.filter(
                  (h) => h.phase === phase,
                );
                if (phaseHabits.length === 0) return null;

                return (
                  <section key={phase} className="space-y-4">
                    <div className="flex items-center gap-2 border-b pb-2 border-border/50">
                      <Badge className="bg-primary text-primary-foreground font-bold uppercase tracking-wider text-[10px]">
                        Phase {phase}
                      </Badge>
                      <h4 className="font-heading text-xl uppercase tracking-tight text-foreground/80">
                        {phase === 1
                          ? "Foundations"
                          : phase === 2
                            ? "Building"
                            : "Performance"}
                      </h4>
                    </div>
                    <div className="grid grid-cols-1 gap-3">
                      {phaseHabits.map((habit) => (
                        <Card
                          key={habit.id}
                          className="bg-card border-border overflow-hidden"
                        >
                          <CardContent className="p-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                            <div className="flex-1 min-w-0 space-y-2">
                              <h5 className="font-bold text-lg">
                                {habit.name}
                              </h5>
                              <p className="text-xs text-muted-foreground line-clamp-1">
                                {habit.coaching_cue}
                              </p>

                              <div className="grid grid-cols-2 gap-4 mt-2">
                                <div className="space-y-1">
                                  <Label className="text-[10px] uppercase">
                                    Check-in Type
                                  </Label>
                                  <Select
                                    defaultValue={habit.checkin_type || "tick"}
                                    onValueChange={(v) =>
                                      handleUpdateHabit(habit.id, {
                                        checkin_type: v,
                                      })
                                    }
                                  >
                                    <SelectTrigger className="h-8 text-xs">
                                      <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                      <SelectItem value="tick">
                                        Tick (Once)
                                      </SelectItem>
                                      <SelectItem value="count">
                                        Count (Multiple)
                                      </SelectItem>
                                    </SelectContent>
                                  </Select>
                                </div>
                                <div className="space-y-1">
                                  <Label className="text-[10px] uppercase">
                                    Days to Graduate
                                  </Label>
                                  <Input
                                    type="number"
                                    className="h-8 text-xs"
                                    defaultValue={habit.days_to_graduate || 21}
                                    onBlur={(e) =>
                                      handleUpdateHabit(habit.id, {
                                        days_to_graduate:
                                          parseInt(e.target.value) || 21,
                                      })
                                    }
                                  />
                                </div>
                                {habit.checkin_type === "count" && (
                                  <>
                                    <div className="space-y-1">
                                      <Label className="text-[10px] uppercase">
                                        Count Target
                                      </Label>
                                      <Input
                                        type="number"
                                        className="h-8 text-xs"
                                        defaultValue={habit.count_target || 1}
                                        onBlur={(e) =>
                                          handleUpdateHabit(habit.id, {
                                            count_target:
                                              parseInt(e.target.value) || 1,
                                          })
                                        }
                                      />
                                    </div>
                                    <div className="space-y-1">
                                      <Label className="text-[10px] uppercase">
                                        Count Unit
                                      </Label>
                                      <Input
                                        className="h-8 text-xs"
                                        defaultValue={
                                          habit.count_unit || "times"
                                        }
                                        onBlur={(e) =>
                                          handleUpdateHabit(habit.id, {
                                            count_unit: e.target.value,
                                          })
                                        }
                                      />
                                    </div>
                                  </>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center gap-2 w-full md:w-auto mt-4 md:mt-0">
                              <div className="relative flex-1 md:w-72">
                                <Input
                                  placeholder="Video URL (Vimeo/YouTube)"
                                  className="h-9 text-xs pr-10"
                                  defaultValue={habit.video_url || ""}
                                  id={`habit-vid-${habit.id}`}
                                  onKeyDown={(e) => {
                                    if (e.key === "Enter") {
                                      const target =
                                        e.target as HTMLInputElement;
                                      handleUpdateHabit(habit.id, {
                                        video_url: target.value,
                                      });
                                    }
                                  }}
                                />
                                {habit.video_url && (
                                  <Dialog>
                                    <DialogTrigger asChild>
                                      <Button
                                        variant="ghost"
                                        size="icon"
                                        className="h-7 w-7 absolute right-1.5 top-1 text-primary hover:text-primary/80 hover:bg-primary/10"
                                      >
                                        <PlayCircle className="h-5 w-5" />
                                      </Button>
                                    </DialogTrigger>
                                    <DialogContent className="sm:max-w-[600px] p-0 overflow-hidden bg-black border-none">
                                      <DialogHeader className="p-4 absolute top-0 left-0 right-0 z-10 bg-gradient-to-b from-black/80 to-transparent">
                                        <DialogTitle className="text-white">
                                          {habit.name}
                                        </DialogTitle>
                                      </DialogHeader>
                                      <div className="aspect-video w-full mt-10">
                                        <iframe
                                          src={getEmbedUrl(habit.video_url)}
                                          className="w-full h-full"
                                          allow="autoplay; fullscreen; picture-in-picture"
                                          allowFullScreen
                                        />
                                      </div>
                                    </DialogContent>
                                  </Dialog>
                                )}
                              </div>
                              <Button
                                size="sm"
                                className="h-9 gap-2"
                                disabled={isUpdatingHabit === habit.id}
                                onClick={() => {
                                  const input = document.getElementById(
                                    `habit-vid-${habit.id}`,
                                  ) as HTMLInputElement;
                                  handleUpdateHabit(habit.id, {
                                    video_url: input?.value || "",
                                  });
                                }}
                              >
                                {isUpdatingHabit === habit.id ? (
                                  <Loader2 className="h-4 w-4 animate-spin" />
                                ) : (
                                  <Check className="h-4 w-4" />
                                )}
                                Save
                              </Button>
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  </section>
                );
              })}
            </div>
          )}
        </TabsContent>

        <TabsContent value="accountability" className="space-y-6 mt-6">
          <AccountabilityCoachPanel />
        </TabsContent>
        <TabsContent value="ai-coach" className="space-y-6 mt-6">
          <AiCoachTab
            exercises={exercises}
            members={members}
            onApplyDraft={applyDraft}
          />
        </TabsContent>
        <TabsContent value="notifications" className="space-y-6 mt-6">
          <Card className="bg-card border-border">
            <CardHeader>
              <CardTitle>Broadcast Notification</CardTitle>
              <CardDescription>
                Send a message to all members currently using the app.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>Title</Label>
                <Input
                  value={notifTitle}
                  onChange={(e) => setNotifTitle(e.target.value)}
                  placeholder="e.g. New Equipment Alert!"
                />
              </div>
              <div className="space-y-2">
                <Label>Message</Label>
                <Input
                  value={notifMessage}
                  onChange={(e) => setNotifMessage(e.target.value)}
                  placeholder="e.g. We just added 3 new squat racks to the main floor."
                />
              </div>
              <Button
                onClick={handleSendBroadcast}
                disabled={isSendingNotif}
                className="gap-2"
              >
                {isSendingNotif ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                Send Broadcast
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="integrations" className="space-y-6 mt-6">
          <Card className="bg-card border-border">
            <CardHeader>
              <CardTitle>Export Source Code</CardTitle>
              <CardDescription>
                Download a ZIP file of the entire project so you can host it on
                Netlify.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button
                onClick={handleDownloadSource}
                disabled={isZipping}
                className="gap-2"
              >
                {isZipping ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Download className="h-4 w-4" />
                )}
                Download Source ZIP
              </Button>
            </CardContent>
          </Card>

          <Card className="bg-card border-border">
            <CardHeader>
              <CardTitle>Vimeo Integration</CardTitle>
              <CardDescription>
                Sync your Vimeo videos as exercises automatically.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>Vimeo Personal Access Token</Label>
                <Input
                  type="password"
                  value={vimeoToken}
                  onChange={(e) => {
                    setVimeoToken(e.target.value);
                    saveVimeoToken(e.target.value);
                  }}
                  placeholder="Enter your Vimeo token"
                />
              </div>
              <Button
                onClick={handleSyncVimeo}
                disabled={isSyncing || !vimeoToken}
                className="gap-2"
              >
                {isSyncing ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Video className="h-4 w-4" />
                )}
                {isSyncing ? "Syncing..." : "Sync Videos"}
              </Button>
            </CardContent>
          </Card>

          <Card className="bg-card border-border mt-6">
            <CardHeader>
              <CardTitle>Force Cloud Sync</CardTitle>
              <CardDescription>
                If your exercises or programs aren't showing up on the live
                site, click this to force push your local data to the database.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button
                onClick={async () => {
                  if (exercises.length === 0 && programs.length === 0) {
                    toast.error(
                      "Both exercises and programs are empty locally. Aborting to prevent accidental deletion.",
                    );
                    return;
                  }

                  toast.info("Syncing to cloud...");
                  let exRes = null;
                  let progRes = null;

                  if (exercises.length > 0) {
                    exRes = await saveExercises(exercises);
                  }
                  if (programs.length > 0) {
                    progRes = await savePrograms(programs);
                  }

                  if ((exRes && exRes.error) || (progRes && progRes.error)) {
                    toast.error(
                      "Sync failed: " +
                        (exRes?.error?.message || progRes?.error?.message),
                      { duration: 10000 },
                    );
                  } else {
                    toast.success(
                      "Successfully synced exercises and programs to cloud!",
                    );
                  }
                }}
                className="gap-2"
              >
                <History className="h-4 w-4" /> Force Push to Cloud
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="calendar" className="space-y-6 mt-6">
          <Card className="bg-card border-border">
            <CardHeader>
              <CardTitle>Schedule Workouts</CardTitle>
              <CardDescription>
                Assign programs or specific sessions to dates.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <Calendar
                    mode="single"
                    selected={selectedDate}
                    onSelect={setSelectedDate}
                    className="rounded-md border bg-card"
                  />
                </div>
                <div className="space-y-4">
                  <h3 className="text-lg font-bold">
                    {selectedDate
                      ? `Schedule for ${selectedDate.toLocaleDateString()}`
                      : "Select a date"}
                  </h3>
                  {selectedDate && (
                    <>
                      <div className="space-y-2">
                        <Label>Select Program</Label>
                        <Select
                          value={scheduleProgramId}
                          onValueChange={(v) => {
                            setScheduleProgramId(v);
                            setScheduleWorkoutId("");
                          }}
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Select a program" />
                          </SelectTrigger>
                          <SelectContent>
                            {programs.map((p) => (
                              <SelectItem key={p.id} value={p.id}>
                                {p.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      {scheduleProgramId && (
                        <div className="space-y-2">
                          <Label>Select Session</Label>
                          <Select
                            value={scheduleWorkoutId}
                            onValueChange={setScheduleWorkoutId}
                          >
                            <SelectTrigger>
                              <SelectValue placeholder="Select a session" />
                            </SelectTrigger>
                            <SelectContent>
                              {programs
                                .find((p) => p.id === scheduleProgramId)
                                ?.workouts?.map((w: any, idx: number) => (
                                  <SelectItem key={idx} value={idx.toString()}>
                                    {w.name}
                                  </SelectItem>
                                ))}
                            </SelectContent>
                          </Select>
                        </div>
                      )}
                      <Button
                        className="w-full"
                        disabled={!scheduleProgramId || !scheduleWorkoutId}
                        onClick={() => {
                          const dateStr = selectedDate
                            .toISOString()
                            .split("T")[0];
                          const newEvent = {
                            id: Date.now().toString(),
                            date: dateStr,
                            programId: scheduleProgramId,
                            workoutIndex: scheduleWorkoutId,
                            programName: programs.find(
                              (p) => p.id === scheduleProgramId,
                            )?.name,
                            workoutName: programs.find(
                              (p) => p.id === scheduleProgramId,
                            )?.workouts[parseInt(scheduleWorkoutId)]?.name,
                          };
                          saveScheduledEvents([...scheduledEvents, newEvent]);
                          toast.success("Scheduled successfully!");
                          setScheduleProgramId("");
                          setScheduleWorkoutId("");
                        }}
                      >
                        Schedule Session
                      </Button>

                      <div className="pt-6">
                        <h4 className="font-bold mb-2">
                          Scheduled on this date:
                        </h4>
                        <div className="space-y-2">
                          {scheduledEvents
                            .filter(
                              (e) =>
                                e.date ===
                                selectedDate.toISOString().split("T")[0],
                            )
                            .map((event) => (
                              <div
                                key={event.id}
                                className="flex items-center justify-between p-3 border border-border rounded-md bg-muted/30"
                              >
                                <div>
                                  <div className="font-bold text-sm">
                                    {event.programName}
                                  </div>
                                  <div className="text-xs text-muted-foreground">
                                    {event.workoutName}
                                  </div>
                                </div>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="text-destructive"
                                  onClick={() => {
                                    saveScheduledEvents(
                                      scheduledEvents.filter(
                                        (e) => e.id !== event.id,
                                      ),
                                    );
                                  }}
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </div>
                            ))}
                          {scheduledEvents.filter(
                            (e) =>
                              e.date ===
                              selectedDate.toISOString().split("T")[0],
                          ).length === 0 && (
                            <div className="text-sm text-muted-foreground">
                              No sessions scheduled.
                            </div>
                          )}
                        </div>
                      </div>
                    </>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TvDisplayTab programs={programs} />

        <TabsContent value="insights" className="space-y-6 mt-6">
          <InsightsTab staffSecret={staffSecret} />
        </TabsContent>
        <TabsContent value="calllists" className="space-y-6 mt-6">
          <StaffHubTab staffSecret={staffSecret} />
        </TabsContent>
        <TabsContent value="parq" className="space-y-6 mt-6">
          <StaffParqList />
        </TabsContent>

        <SettingsTab />
        <ExerciseCardPreview
          open={previewOpen}
          onOpenChange={setPreviewOpen}
          sessionName={
            progWorkouts[selectedWorkoutIndex]?.name ||
            `Week ${selectedWeek} · Day ${selectedDay}`
          }
          exercises={progWorkouts[selectedWorkoutIndex]?.exercises || []}
          exerciseLibrary={exercises}
        />
      </Tabs>
    </div>
  );
};

export default Admin;
