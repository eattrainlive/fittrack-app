import { useEffect, useState, useCallback, useMemo } from "react";
import { Button } from "@/components/ui/button";
import {
  Users,
  History,
  Target,
  CalendarClock,
  CalendarX,
  KanbanSquare,
  Activity,
  UserPlus,
  Smartphone,
  Mail,
  MailCheck,
  Loader2,
  UserX,
  UserCheck,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase";
import { isTrialEligible } from "@/lib/trialSummary";
import { CoachTrialReviewModal } from "@/components/CoachTrialReviewModal";
import { CurrentTrialistsBoard } from "@/components/CurrentTrialistsBoard";
import SyncMembershipsCard from "@/components/SyncMembershipsCard";
import SyncPaxtonCard from "@/components/SyncPaxtonCard";
import { NeedsLinkingCard } from "@/components/NeedsLinkingCard";
import { MemberActivityModal } from "@/components/MemberActivityModal";
import { MemberEngagementBoard } from "@/components/MemberEngagementBoard";
import { CheckInReport } from "@/components/CheckInReport";
import { MemberCard } from "@/components/MemberCard";
import {
  MemberSearchFilter,
  membershipBucket,
  BUCKETS,
} from "@/components/MemberSearchFilter";
import {
  APP_STATUS_OPTIONS,
  computeAdoption,
  type AppStatusFilter,
  type AdoptionStats,
} from "@/lib/rosterMembers";
import { clearMemberAccessOverride } from "@/lib/memberAccessActions";

const TRIAL_LENGTH_DAYS = 30;

const trialWindow = (joinedOn?: string | null) => {
  if (!joinedOn) return null;
  const start = new Date(joinedOn);
  if (isNaN(start.getTime())) return null;
  const end = new Date(start.getTime() + TRIAL_LENGTH_DAYS * 86400000);
  const dayCount = Math.min(
    TRIAL_LENGTH_DAYS,
    Math.max(
      0,
      Math.round(
        (Math.min(end.getTime(), Date.now()) - start.getTime()) / 86400000,
      ) + 1,
    ),
  );
  return { start, end, dayCount };
};

interface GymRosterRow {
  id?: string | null;
  product?: string | null;
  joined_on?: string | null;
  status?: string | null;
  full_name?: string | null;
  manual_inactive_at?: string | null;
  ended_on?: string | null;
  end_date?: string | null;
}

// Canonical email key for roster matching: lowercase, trim, and treat
// googlemail.com as gmail.com (same person). Keeps admin matching aligned with
// the member-facing lookup.
const canonEmailKey = (email?: string | null): string => {
  let s = String(email || "").toLowerCase().trim();
  if (s.endsWith("@googlemail.com")) s = s.replace(/@googlemail\.com$/, "@gmail.com");
  return s;
};

// Effective membership bucket: manual "left" flag wins over Quoox status; cancelled is
// inactive too, as is a membership whose scheduled end date has passed (expired trial /
// end-of-period cancel). Unknown/pending/missing → "other" (shown, never silently hidden).
type MembershipState = "active" | "paused" | "inactive" | "other";
function effectiveMembershipState(gr?: GymRosterRow | null): MembershipState {
  if (gr?.manual_inactive_at) return "inactive";
  const today = new Date().toISOString().slice(0, 10);
  if (gr?.end_date && gr.end_date < today) return "inactive"; // scheduled end has passed
  const s = String(gr?.status ?? "").toLowerCase();
  if (s === "active") return "active";
  if (s === "paused") return "paused";
  if (s === "cancelled") return "inactive";
  return "other";
}

interface MembersGridProps {
  members: any[];
  staffSecret: string;
  adoption?: AdoptionStats | null;
  onSetAccess: (memberId: string, acc: string, checked: boolean) => void;
  onViewActivity: (member: any) => void;
  onInviteMember?: (member: { name: string; email: string }) => void;
  onSetStaff?: (memberId: string, isStaff: boolean) => Promise<void>;
  onSetOnlineClient?: (memberId: string, value: boolean) => void;
  onMembershipsSynced?: () => void;
  onBulkInvite?: (members: any[]) => Promise<void>;
  onClearAccessOverride?: (memberId: string) => Promise<void>;
}

export function MembersGrid({
  members,
  staffSecret,
  adoption,
  onSetAccess,
  onViewActivity,
  onInviteMember,
  onSetStaff,
  onSetOnlineClient,
  onMembershipsSynced,
  onBulkInvite,
  onClearAccessOverride,
}: MembersGridProps) {
  const [membersState, setMembersState] = useState<any[]>(members);
  useEffect(() => setMembersState(members), [members]);
  const [rosterMap, setRosterMap] = useState<Record<string, GymRosterRow>>({});
  // login-email → roster row, resolved via a staff-linked alias email.
  const [aliasRosterMap, setAliasRosterMap] = useState<Record<string, GymRosterRow>>({});
  const [reviewMap, setReviewMap] = useState<
    Record<string, { status: string; appointment_at?: string | null }>
  >({});
  const [trialReviewMember, setTrialReviewMember] = useState<any | null>(null);
  const [trialReviewOpen, setTrialReviewOpen] = useState(false);
  const [activityMember, setActivityMember] = useState<any | null>(null);
  const [activityOpen, setActivityOpen] = useState(false);
  const [showEngagement, setShowEngagement] = useState(false);
  const [onlyUpcomingReviews, setOnlyUpcomingReviews] = useState(false);
  const [onlyNeedsBooking, setOnlyNeedsBooking] = useState(false);
  const [pipelineMode, setPipelineMode] = useState(false);
  const [query, setQuery] = useState("");
  const [membershipFilter, setMembershipFilter] = useState("all");
  // Default view hides the Inactive bucket (left/cancelled) but keeps them in the DB.
  const [stateFilter, setStateFilter] = useState<"live" | "inactive" | "all">("live");
  const [stateBusy, setStateBusy] = useState<string | null>(null);
  const [appStatusFilter, setAppStatusFilter] =
    useState<AppStatusFilter>("all");
  const [staffOnly, setStaffOnly] = useState(false);
  const [bulkInviting, setBulkInviting] = useState(false);

  const loadRoster = useCallback(async () => {
    try {
      // Fetch the WHOLE roster. Supabase caps a single select at 1000 rows, and
      // the roster is well over that, so page through in 1000-row ranges —
      // otherwise members past row 1000 silently drop out and show "No membership".
      const PAGE = 1000;
      let data: any[] = [];
      for (let from = 0; ; from += PAGE) {
        const { data: page, error } = await supabase
          .from("gym_members")
          .select("id,email,product,joined_on,status,full_name,manual_inactive_at,ended_on,end_date")
          .range(from, from + PAGE - 1);
        if (error || !page || page.length === 0) break;
        data = data.concat(page);
        if (page.length < PAGE) break;
      }
      if (!data.length) return;
      const map: Record<string, GymRosterRow> = {};
      for (const r of data) {
        const key = canonEmailKey(r.email);
        if (!key) continue;
        const prev = map[key];
        if (
          !prev ||
          r.status === "active" ||
          (r.status === "paused" && prev.status !== "active")
        ) {
          map[key] = r as GymRosterRow;
        }
      }
      setRosterMap(map);
    } catch {
      // gym_members may not exist / not readable — soft-fail
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    loadRoster().then(() => {
      if (!mounted) return;
    });
    return () => {
      mounted = false;
    };
  }, [loadRoster]);

  // Build login-email → roster-row map via linked alias emails, so an app account
  // whose login differs from its GymOS email still resolves to its membership.
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        if (!Object.keys(rosterMap).length) return;
        const { data: aliases } = await supabase
          .from("member_emails")
          .select("user_id,email");
        if (!aliases || !mounted) return;
        // user_id → the first alias email that matches a roster row
        const rosterByUser: Record<string, GymRosterRow> = {};
        for (const a of aliases) {
          const row = rosterMap[canonEmailKey(a.email)];
          if (row && a.user_id && !rosterByUser[a.user_id]) rosterByUser[a.user_id] = row;
        }
        const map: Record<string, GymRosterRow> = {};
        for (const m of membersState) {
          const uid = m.user_id ?? m.id;
          const loginKey = canonEmailKey(m.email);
          if (loginKey && !rosterMap[loginKey] && rosterByUser[uid])
            map[loginKey] = rosterByUser[uid];
        }
        if (mounted) setAliasRosterMap(map);
      } catch {
        /* member_emails may not exist — soft-fail, login-email matching still works */
      }
    })();
    return () => {
      mounted = false;
    };
  }, [rosterMap, membersState]);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const { data } = await supabase
          .from("review_bookings")
          .select("email,appointment_at,status");
        if (!data || !mounted) return;
        const map: Record<
          string,
          { status: string; appointment_at?: string | null }
        > = {};
        for (const r of data) {
          const key = String(r.email || "")
            .toLowerCase()
            .trim();
          if (!key) continue;
          map[key] = {
            status: String(r.status || "")
              .toLowerCase()
              .trim(),
            appointment_at: r.appointment_at ?? null,
          };
        }
        if (mounted) setReviewMap(map);
      } catch {
        // review_bookings may not exist — soft-fail
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const emailKey = canonEmailKey;

  // Resolve a member's roster row by their login email OR, if that misses, by a
  // staff-linked alias email (member_emails). This is why a member whose app login
  // differs from the email GymOS holds still shows their membership in admin.
  const rosterFor = (email?: string | null): GymRosterRow | undefined =>
    rosterMap[emailKey(email)] ?? aliasRosterMap[emailKey(email)];

  const stateFor = (email?: string | null): MembershipState =>
    effectiveMembershipState(rosterFor(email));

  const setMemberInactive = async (member: any, inactive: boolean) => {
    const gr = rosterFor(member.email);
    const ref = gr?.id || (typeof member.id === "string" && !member.id.startsWith("app:") ? member.id : null);
    if (!ref) {
      toast.error("No roster record to update for this person.");
      return;
    }
    setStateBusy(String(member.id));
    try {
      const { data, error } = await supabase.functions.invoke("manage-members", {
        body: {
          action: inactive ? "markInactive" : "reactivate",
          memberRef: ref,
          by: localStorage.getItem("fittrack_staff_name") || "Staff",
          staffSecret,
        },
      });
      if (error || data?.error) throw new Error(error?.message || data?.error);
      // Reflect locally without a full refetch.
      setRosterMap((prev) => {
        const key = emailKey(member.email);
        const row = prev[key];
        if (!row) return prev;
        return { ...prev, [key]: { ...row, manual_inactive_at: inactive ? new Date().toISOString() : null } };
      });
      toast.success(inactive ? "Moved to Inactive — access ends after 7 days" : "Reactivated");
    } catch (e: any) {
      toast.error(e.message || "Couldn't update — did the manual-inactive SQL run?");
    } finally {
      setStateBusy(null);
    }
  };

  const reviewInfoFor = (email?: string | null) => reviewMap[emailKey(email)];

  const isReviewBooked = (email?: string | null) => {
    const rb = reviewInfoFor(email);
    return !!rb && (rb.status === "booked" || rb.status === "completed");
  };

  const REVIEW_WINDOW_DAY = 21;
  const inReviewWindow = (joinedOn?: string | null) => {
    const tw = trialWindow(joinedOn);
    if (!tw) return false;
    if (Date.now() >= tw.end.getTime()) return false;
    return tw.dayCount >= REVIEW_WINDOW_DAY;
  };

  const isTrialistFor = (member: any) => {
    const gr = rosterFor(member.email);
    return (
      isTrialEligible(gr?.product) ||
      isTrialEligible(member.product) ||
      isTrialEligible(member.membership_type) ||
      String(member.product || "")
        .toLowerCase()
        .includes("trial")
    );
  };

  const q = query.trim().toLowerCase();
  const visibleMembers = membersState.filter((member) => {
    if (onlyUpcomingReviews || onlyNeedsBooking) {
      if (!isTrialistFor(member)) return false;
      const gr = rosterFor(member.email);
      if (!inReviewWindow(gr?.joined_on)) return false;
      if (onlyNeedsBooking && isReviewBooked(member.email)) return false;
    }
    if (q) {
      const hay =
        `${member.full_name || ""} ${member.email || ""}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    if (membershipFilter !== "all") {
      const mm = membershipBucket(
        member.membership || member.product || member.membership_type,
      );
      if (mm !== membershipFilter) return false;
    }
    if (appStatusFilter !== "all") {
      if (appStatusFilter === "onApp" && !member.onApp) return false;
      if (appStatusFilter === "invitedPending" && !member.invitedPending)
        return false;
      if (appStatusFilter === "notInvited" && !member.notInvited) return false;
    }
    if (staffOnly && !member.is_staff) return false;
    // Membership-state bucket. "live" (default) hides the Inactive bucket but a search
    // query overrides it so you can always find someone to reactivate.
    const est = stateFor(member.email);
    if (stateFilter === "inactive" && est !== "inactive") return false;
    if (stateFilter === "live" && est === "inactive" && !q) return false;
    return true;
  });

  const inactiveCount = useMemo(
    () => membersState.filter((m) => stateFor(m.email) === "inactive").length,
    [membersState, rosterMap],
  );

  const presentBuckets = useMemo(() => {
    const set = new Set<string>();
    for (const m of membersState)
      set.add(membershipBucket(m.membership || m.product || m.membership_type));
    return BUCKETS.filter((b) => set.has(b));
  }, [membersState]);

  const hasFilters =
    q !== "" ||
    membershipFilter !== "all" ||
    appStatusFilter !== "all" ||
    staffOnly;

  const stats = adoption ?? computeAdoption(membersState);

  const notOnAppMembers = useMemo(
    () => membersState.filter((m) => !m.onApp && m.email),
    [membersState],
  );

  const handleBulkInvite = async () => {
    if (!onBulkInvite) return;
    setBulkInviting(true);
    try {
      await onBulkInvite(notOnAppMembers);
    } finally {
      setBulkInviting(false);
    }
  };

  const handleClearOverride = async (memberId: string) => {
    if (
      !confirm(
        "Reset this member's access to match their membership? Any manual changes will be replaced.",
      )
    )
      return;
    try {
      const res = await clearMemberAccessOverride(staffSecret, memberId);
      const granted = res?.allowed_access ?? null;
      setMembersState((prev) =>
        prev.map((m) =>
          m.id === memberId
            ? {
                ...m,
                access_override: false,
                ...(granted ? { allowed_access: granted } : {}),
              }
            : m,
        ),
      );
    } catch {
      // soft-fail; parent reload can recover
    }
  };

  const openTrialReview = (member: any) => {
    const gr = rosterFor(member.email);
    setTrialReviewMember({
      ...member,
      product: member.product ?? gr?.product ?? null,
      joined_on: member.joined_on ?? gr?.joined_on ?? null,
    });
    setTrialReviewOpen(true);
  };

  const handleViewActivity = (member: any) => {
    const gr = rosterFor(member.email);
    setActivityMember({
      ...member,
      product: member.product ?? gr?.product ?? null,
      joined_on: member.joined_on ?? gr?.joined_on ?? null,
    });
    setActivityOpen(true);
  };

  return (
    <>
      <div className="flex flex-wrap items-center gap-2 mb-1">
        <Button
          type="button"
          size="sm"
          variant={showEngagement ? "default" : "outline"}
          className="gap-2"
          onClick={() => {
            setShowEngagement((v) => !v);
            setPipelineMode(false);
            setOnlyUpcomingReviews(false);
            setOnlyNeedsBooking(false);
          }}
        >
          <Activity className="h-4 w-4" />
          {showEngagement ? "Showing activity" : "Member activity"}
        </Button>
        <Button
          type="button"
          size="sm"
          variant={pipelineMode ? "default" : "outline"}
          className="gap-2"
          onClick={() => {
            setPipelineMode((v) => !v);
            setOnlyUpcomingReviews(false);
            setOnlyNeedsBooking(false);
            setShowEngagement(false);
          }}
        >
          <KanbanSquare className="h-4 w-4" />
          {pipelineMode ? "Showing pipeline" : "Current Trialists"}
        </Button>
        <Button
          type="button"
          size="sm"
          variant={onlyUpcomingReviews && !pipelineMode ? "default" : "outline"}
          className="gap-2"
          onClick={() => {
            setPipelineMode(false);
            setOnlyUpcomingReviews((v) => !v);
            setOnlyNeedsBooking(false);
          }}
        >
          <CalendarClock className="h-4 w-4" />
          {onlyUpcomingReviews ? "Showing review window" : "Review window"}
        </Button>
        {(onlyUpcomingReviews || onlyNeedsBooking) && (
          <Button
            type="button"
            size="sm"
            variant={onlyNeedsBooking ? "default" : "outline"}
            className="gap-2"
            onClick={() => {
              setOnlyNeedsBooking((v) => !v);
              if (!onlyUpcomingReviews) setOnlyUpcomingReviews(true);
            }}
          >
            <CalendarX className="h-4 w-4" />
            {onlyNeedsBooking ? "Showing needs booking" : "Needs booking only"}
          </Button>
        )}
        {onlyUpcomingReviews && !pipelineMode && (
          <span className="text-xs text-muted-foreground">
            {onlyNeedsBooking
              ? "Trialists in the review window (day 21+) with no review booked"
              : "Trialists in the review window (day 21+ of their trial)"}
          </span>
        )}
      </div>
      {!pipelineMode && !showEngagement && (
        <MemberSearchFilter
          query={query}
          setQuery={setQuery}
          membershipFilter={membershipFilter}
          setMembershipFilter={setMembershipFilter}
          presentBuckets={presentBuckets}
          visibleCount={visibleMembers.length}
          totalCount={membersState.length}
          appStatusFilter={appStatusFilter}
          setAppStatusFilter={setAppStatusFilter}
          staffOnly={staffOnly}
          setStaffOnly={setStaffOnly}
          adoption={stats}
          onBulkInvite={onBulkInvite ? handleBulkInvite : undefined}
          bulkInviting={bulkInviting}
        />
      )}

      {/* Membership state buckets — keeps lapsed members in the DB but out of the way. */}
      <div className="flex items-center gap-1.5 flex-wrap">
        {([
          ["live", "Active"],
          ["inactive", `Inactive${inactiveCount ? ` (${inactiveCount})` : ""}`],
          ["all", "All"],
        ] as const).map(([val, label]) => (
          <button
            key={val}
            onClick={() => setStateFilter(val)}
            className={`rounded-full px-3 py-1 text-xs font-medium border transition ${
              stateFilter === val
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-muted/40 text-muted-foreground border-border hover:bg-muted"
            }`}
          >
            {label}
          </button>
        ))}
        <span className="text-[11px] text-muted-foreground ml-1">
          Inactive = no active membership. Still in the database — reactivate any time.
        </span>
      </div>

      {/* Retention nudges moved to the Contact tab (one place for outreach). */}
      {showEngagement && (
        <MemberEngagementBoard
          staffSecret={staffSecret}
          onViewMember={(m) => {
            const email = String((m as any).email || "").toLowerCase();
            const full =
              members.find(
                (x) => String(x.email || "").toLowerCase() === email,
              ) || {
                id: (m as any).user_id || (m as any).member_ref,
                user_id: (m as any).user_id,
                email: (m as any).email,
                full_name: (m as any).full_name,
              };
            setActivityMember(full as any);
            setActivityOpen(true);
          }}
        />
      )}
      {!pipelineMode && !showEngagement && (
        <div className="mb-4 space-y-4">
          <SyncMembershipsCard
            onDone={() => {
              loadRoster();
              onMembershipsSynced?.();
            }}
          />
          <SyncPaxtonCard
            staffSecret={staffSecret}
            onDone={() => onMembershipsSynced?.()}
          />
          <NeedsLinkingCard
            staffSecret={staffSecret}
            onLinked={() => onMembershipsSynced?.()}
          />
        </div>
      )}
      {pipelineMode ? (
        <CurrentTrialistsBoard
          members={members}
          onSelectMember={(m) => openTrialReview(m as any)}
          onInviteMember={onInviteMember}
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {visibleMembers.map((member) => {
            const gr = rosterFor(member.email);
            const isTrialist = isTrialistFor(member);
            const rb = reviewInfoFor(member.email);
            const reviewBooked =
              !!rb && (rb.status === "booked" || rb.status === "completed");
            const showNeedsBooking =
              !reviewBooked && inReviewWindow(gr?.joined_on);
            const est = stateFor(member.email);
            const hasRoster = !!gr || (typeof member.id === "string" && !member.id.startsWith("app:"));
            const busy = stateBusy === String(member.id);
            return (
              <div
                key={member.id}
                className={est === "inactive" ? "rounded-xl ring-1 ring-amber-400/50" : undefined}
              >
                <MemberCard
                  member={member}
                  rosterProduct={gr?.product}
                  rosterStatus={gr?.status}
                  rosterJoinedOn={gr?.joined_on}
                  isTrialist={isTrialist}
                  reviewBooked={reviewBooked}
                  showNeedsBooking={showNeedsBooking}
                  reviewAppointmentAt={rb?.appointment_at}
                  onSetAccess={onSetAccess}
                  onSetStaff={onSetStaff}
                  onSetOnlineClient={onSetOnlineClient}
                  onInviteMember={onInviteMember}
                  onOpenTrialReview={openTrialReview}
                  onViewActivity={handleViewActivity}
                  onClearAccessOverride={handleClearOverride}
                />
                {hasRoster && (
                  <div className="mt-1 flex items-center justify-between px-1">
                    {est === "inactive" ? (
                      <span className="text-[11px] font-medium text-amber-600 dark:text-amber-400">
                        Inactive — no active membership
                      </span>
                    ) : est === "other" ? (
                      <span className="text-[11px] font-medium text-orange-600 dark:text-orange-400">
                        Review — no clear membership status
                      </span>
                    ) : (
                      <span className="text-[11px] text-muted-foreground capitalize">{est}</span>
                    )}
                    <button
                      disabled={busy}
                      onClick={() => setMemberInactive(member, est !== "inactive")}
                      className={`inline-flex items-center gap-1 text-[11px] font-medium disabled:opacity-50 ${
                        est === "inactive"
                          ? "text-emerald-600 hover:underline dark:text-emerald-400"
                          : "text-muted-foreground hover:text-amber-600 hover:underline"
                      }`}
                    >
                      {busy ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : est === "inactive" ? (
                        <UserCheck className="h-3 w-3" />
                      ) : (
                        <UserX className="h-3 w-3" />
                      )}
                      {est === "inactive" ? "Reactivate" : "Mark as left"}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
          {visibleMembers.length === 0 && (
            <div className="col-span-full text-center py-12 text-muted-foreground bg-muted/20 rounded-lg border border-dashed">
              <Users className="h-12 w-12 mx-auto mb-4 opacity-20" />
              <p>
                {onlyNeedsBooking
                  ? "No trialists needing a booking right now — all caught up."
                  : onlyUpcomingReviews
                    ? "No trialists in the review window yet (day 21+ of their trial)."
                    : hasFilters
                      ? "No members match your search."
                      : "No members found yet. Members will appear here once they log in."}
              </p>
            </div>
          )}
        </div>
      )}

      <CheckInReport />

      <CoachTrialReviewModal
        member={trialReviewMember}
        staffSecret={staffSecret}
        open={trialReviewOpen}
        onOpenChange={setTrialReviewOpen}
      />
      <MemberActivityModal
        member={activityMember}
        staffSecret={staffSecret}
        open={activityOpen}
        onOpenChange={setActivityOpen}
      />
    </>
  );
}
