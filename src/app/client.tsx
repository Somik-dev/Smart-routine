"use client";

import SearchableSelect from "./searchable-select";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { useDispatch } from "react-redux";
import dynamic from "next/dynamic";
import { createAuthClient } from "better-auth/react";
import { Activity, BarChart3, BookOpen, Building2, CalendarDays, CheckCircle2, ChevronDown, Clock3, Copy, Download, FileText, GraduationCap, KeyRound, LayoutDashboard, House, Megaphone, LogIn, LogOut, Menu, Plus, Printer, Search, ShieldCheck, Trash2, UserRound, Users, X } from "lucide-react";
import MembersPanel from "./members-panel";
import Landing from "./landing";
import { PageEntrance } from "./public-motion";
import CollegeHeader, { type PortalPage } from "./college-header";
import CollegeFooter from "./college-footer";
import Announcements from "./announcements";
import RoleDashboard from "./role-dashboard";
import DayProgress from "./day-progress";
const TeacherHeatmap = dynamic(() => import("./teacher-heatmap"), { loading: () => <div className="empty" role="status">চার্ট লোড হচ্ছে…</div> });
const PeriodAnalysis = dynamic(() => import("./period-analysis"), { loading: () => <div className="empty" role="status">বিশ্লেষণ লোড হচ্ছে…</div> });
import DepartmentPanel from "./department-panel";
import DepartmentCatalogPanel from "./department-catalog-panel";
import EditRecord from "./edit-record";
import TeacherProfileFields from "./teacher-profile-fields";
const ExamRoutine = dynamic(() => import("./exam-routine"), { loading: () => <div className="empty" role="status">পরীক্ষার রুটিন লোড হচ্ছে…</div> });
import RoutineLevelFields from "./routine-level-fields";
import TeacherTimeline from "./teacher-timeline";
import AdminDashboardOverview from "./admin-dashboard-overview";
import AccountSecurityPanel from "./account-security-panel";
const BulkImportPanel = dynamic(() => import("./bulk-import-panel"), { loading: () => <div className="empty" role="status">Import tools লোড হচ্ছে…</div> });
const Operations = dynamic(() => import("./operations"), { loading: () => <div className="empty" role="status">কাজের তথ্য লোড হচ্ছে…</div> });
import type { OperationsSection } from "./operations";
import LaterModules from "./later-modules";
import StudentLogin from "./student-login";
const StudentLookup = dynamic(() => import("./student-lookup"), { loading: () => <div className="empty" role="status">তথ্য খোঁজার পেজ লোড হচ্ছে…</div> });
import SiteImageManager from "./site-image-manager";
import HomepageContentManager from "./homepage-content-manager";
import AdminAccountsPanel from "./admin-accounts-panel";
import AdminHistoryPanel from "./admin-history-panel";
import DepartmentsPanel from "./departments-panel";
import { ACADEMIC_YEARS, bangladeshNow, clashes, DAYS, LEVELS, minutes, programLevelLabel, type ClassEntry, type Teacher } from "@/lib/models";
import { apiErrorMessage, routineApi, useActivateAdminMutation, useCreateRoutineRecordMutation, useDeleteRoutineRecordMutation, useGetAdminRecordsQuery, useGetAppDataQuery, useGetDepartmentsQuery, useGetPublicClassRoutineQuery, useGetTeacherDashboardQuery, useRotateTeacherSetupCodeMutation, useUpdateRoutineRecordMutation, type RoutineData } from "@/lib/store/api";
import { confirmWithToast, notifyError, notifySuccess, promptWithToast } from "@/lib/toast-notifications";
import type { AppDispatch } from "@/lib/store/store";

const authClient = createAuthClient();
type Data = RoutineData;
type Tab = "home" | "dashboard" | "routine" | "exam-routine" | "announcements" | "analysis" | "operations" | "department" | "students" | "catalog" | "admin" | "student-login" | "student-lookup";
type AdminFocus = "teacher" | "department_head" | "departments";
const initial: Data = { teachers: [], classes: [], role: "guest", user: null };
const items = [{ id: "home", label: "হোম", icon: House }, { id: "routine", label: "রুটিন", icon: CalendarDays }, { id: "dashboard", label: "ড্যাশবোর্ড", icon: LayoutDashboard }, { id: "announcements", label: "ঘোষণা", icon: Megaphone }] as const;
const departmentHeadItems: { id: Tab; label: string; icon: typeof House; section?: OperationsSection }[] = [
  { id: "dashboard", label: "ড্যাশবোর্ড", icon: LayoutDashboard },
  { id: "routine", label: "রুটিন দেখুন", icon: CalendarDays },
  { id: "department", label: "ক্লাস রুটিন পরিচালনা", icon: CalendarDays },
  { id: "students", label: "শিক্ষার্থী", icon: GraduationCap },
  { id: "catalog", label: "Course ও Session", icon: BookOpen },
  { id: "operations", label: "পরীক্ষা ও ফলাফল", icon: CheckCircle2, section: "exams" },
  { id: "operations", label: "ক্লাস মনিটরিং", icon: Activity, section: "monitor" },
  { id: "announcements", label: "ঘোষণা", icon: Megaphone },
];
const teacherItems: { id: Tab; label: string; icon: typeof House }[] = [
  { id: "dashboard", label: "ড্যাশবোর্ড", icon: LayoutDashboard },
  { id: "routine", label: "আমার রুটিন", icon: CalendarDays },
  { id: "announcements", label: "ঘোষণা", icon: Megaphone },
];
const adminItems: { id: Tab; label: string; icon: typeof House; section?: OperationsSection; focus?: AdminFocus }[] = [
  { id: "dashboard", label: "সারসংক্ষেপ", icon: LayoutDashboard },
  { id: "admin", label: "HSC ক্লাস রুটিন পরিচালনা", icon: CalendarDays },
  { id: "routine", label: "ক্লাস রুটিন", icon: CalendarDays },
  { id: "exam-routine", label: "পরীক্ষার রুটিন", icon: FileText },
  { id: "operations", label: "HSC পরীক্ষার রুটিন পরিচালনা", icon: CheckCircle2, section: "exams" },
  { id: "operations", label: "অ্যাসাইনমেন্ট পর্যবেক্ষণ", icon: FileText, section: "assignments" },
  { id: "operations", label: "ক্লাস মনিটরিং", icon: Activity, section: "monitor" },
  { id: "analysis", label: "বিশ্লেষণ", icon: BarChart3 },
  { id: "announcements", label: "ঘোষণা", icon: Megaphone },
  { id: "student-lookup", label: "শিক্ষার্থী খোঁজ", icon: Search },
] as const;
const initialOf = (name: string) => name.charAt(0);
const subscribeNever = () => () => {};
const getClientMounted = () => true;
const getServerMounted = () => false;
const bn = (n: number) => new Intl.NumberFormat("bn-BD").format(n);
const timerText = (seconds: number) => [Math.floor(seconds / 3600), Math.floor(seconds % 3600 / 60), seconds % 60].map(x => String(x).padStart(2, "0")).join(":");
const levelTone = (level: string) => ({ "অনার্স": "blue", "মাস্টার্স": "purple", "ডিগ্রি": "green", "নন-মেজর": "orange", "একাদশ": "teal", "দ্বাদশ": "teal" })[level as "অনার্স"] ?? "blue";

export default function Home({ initialTab = "home" }: { initialTab?: Tab }) {
  const [tab, setTab] = useState<Tab>(initialTab), [now, setNow] = useState(new Date());
  const dispatch = useDispatch<AppDispatch>();
  const mounted = useSyncExternalStore(subscribeNever, getClientMounted, getServerMounted);
  const { data: fetchedData, isLoading: loading, error: dataError, refetch: refetchAppData } = useGetAppDataQuery(tab, { pollingInterval: tab === "dashboard" || tab === "analysis" || tab === "operations" ? 300000 : 0, refetchOnFocus: true, refetchOnReconnect: true });
  const data = fetchedData ?? initial;
  const { data: publicClassRoutine, isLoading: publicRoutineLoading } = useGetPublicClassRoutineQuery(undefined, { skip: tab !== "routine" || data.role === "department_head" || data.role === "teacher", pollingInterval: 60000 });
  const { data: liveDashboardData } = useGetTeacherDashboardQuery(undefined, { skip: (data.role !== "admin" && data.role !== "department_head") || tab !== "dashboard", pollingInterval: 20000 });
  const [day, setDay] = useState(bangladeshNow().day), [routineView, setRoutineView] = useState<"day" | "week">("day"), [level, setLevel] = useState("সব স্তর"), [teacherId, setTeacherId] = useState(""), [routineTeacherId, setRoutineTeacherId] = useState(""); const [routineSession,setRoutineSession]=useState(""),[routineYear,setRoutineYear]=useState(""),[routineSection,setRoutineSection]=useState(""),[routineSearch,setRoutineSearch]=useState(""),[routineSort,setRoutineSort]=useState("time-asc");
  const router = useRouter();
  const [operationsSection, setOperationsSection] = useState<OperationsSection>("assignments");
  const [adminFocus, setAdminFocus] = useState<AdminFocus | null>(null);
  const [mobile, setMobile] = useState(false);
  const accountMenuRef = useRef<HTMLDivElement>(null);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const signOutLock = useRef(false);
  const exportRef = useRef<HTMLDivElement>(null); const [adminPin, setAdminPin] = useState(""); const [teacherSetupCode, setTeacherSetupCode] = useState<{ name: string; code: string } | null>(null);
  const [createRoutineRecord] = useCreateRoutineRecordMutation();
  const [updateRoutineRecord] = useUpdateRoutineRecordMutation();
  const [deleteRoutineRecord] = useDeleteRoutineRecordMutation();
  const [activateAdmin] = useActivateAdminMutation();
  async function signOutAndOpenLogin() {
    if (signOutLock.current) return;
    signOutLock.current = true;
    setSigningOut(true);
    setAccountMenuOpen(false);
    try {
      const result = await authClient.signOut();
      if (result.error) throw new Error(result.error.message ?? "লগআউট করা যায়নি");
      dispatch(routineApi.util.resetApiState());
      router.replace("/student-login");
    } catch (error) {
      signOutLock.current = false;
      notifyError(error instanceof Error ? error.message : "লগআউট করা যায়নি। আবার চেষ্টা করুন।");
    } finally {
      setSigningOut(false);
    }
  }
  useEffect(() => {
    const onBack = () => {
      const path = window.location.pathname.slice(1);
      const next = (path === "dashboard" || path === "routine" || path === "exam-routine" || path === "announcements" || path === "student-login" || path === "student-lookup") ? path : "home";
      if ((data.role === "admin" || data.role === "department_head" || data.role === "teacher") && (next === "home" || next === "student-login")) {
        setTab("dashboard");
        window.history.replaceState({}, "", "/dashboard");
        return;
      }
      setTab(next);
    };
    window.addEventListener("popstate", onBack);
    return () => window.removeEventListener("popstate", onBack);
  }, [data.role]);
  useEffect(() => {
    if (data.role === "admin" && (tab === "home" || tab === "student-login")) {
      setTab("dashboard");
      window.history.replaceState({}, "", "/dashboard");
    }
    if (data.role === "department_head" && window.location.pathname !== "/dashboard") {
      window.history.replaceState({}, "", "/dashboard");
    }
    if (data.role === "department_head" && (tab === "home" || tab === "student-login")) setTab("dashboard");
    if (data.role === "teacher" && (tab === "home" || tab === "student-login")) {
      setTab("dashboard");
      window.history.replaceState({}, "", "/dashboard");
    }
  }, [data.role, tab]);
  useEffect(() => { const id = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(id); }, []);
  useEffect(() => { if (dataError) notifyError(apiErrorMessage(dataError, "তথ্য পাওয়া যায়নি")); }, [dataError]);
  useEffect(() => {
    if (!accountMenuOpen) return;
    const closeOnOutside = (event: PointerEvent) => { if (!accountMenuRef.current?.contains(event.target as Node)) setAccountMenuOpen(false); };
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === "Escape") setAccountMenuOpen(false); };
    document.addEventListener("pointerdown", closeOnOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => { document.removeEventListener("pointerdown", closeOnOutside); document.removeEventListener("keydown", closeOnEscape); };
  }, [accountMenuOpen]);
  const activeTeacherId = teacherId || data.teachers[0]?.id || "";
  const bd = bangladeshNow(now);
  const liveSessions = new Map((liveDashboardData?.classSessions ?? []).map((session) => [session.classId, session]));
  const allToday = data.classes.filter(x => x.day === bd.day).sort((a,b) => a.start.localeCompare(b.start));
  const today = allToday.filter((entry) => liveSessions.get(entry.id)?.status !== "cancelled");
  const finished = today.filter((entry) => liveSessions.get(entry.id)?.status === "completed" || !liveSessions.has(entry.id) && minutes(entry.end) <= bd.minute);
  const running = today.filter((entry) => liveSessions.get(entry.id)?.status === "in_progress" || !liveSessions.has(entry.id) && minutes(entry.start) <= bd.minute && minutes(entry.end) > bd.minute);
  const later = today.filter((entry) => !finished.includes(entry) && !running.includes(entry) && minutes(entry.start) > bd.minute);
  const myToday = today.filter(x => x.teacherId === activeTeacherId), mineRunning = myToday.find(x => running.includes(x)), mineNext = myToday.find(x => later.includes(x));
  const selected = mineRunning ?? mineNext, seconds = selected ? Math.max(0, (minutes(mineRunning ? selected.end : selected.start) - bd.minute) * 60 - Number(bd.clock.slice(-2))) : 0;
  const routineClasses = data.role === "department_head" || data.role === "teacher" ? data.classes : publicClassRoutine?.classes ?? [];
  const routineTeachers = data.role === "department_head" || data.role === "teacher" ? data.teachers : publicClassRoutine?.teachers ?? [];
  const nameOf = (id: string) => data.teachers.find(x => x.id === id)?.name ?? "অজানা শিক্ষক";
  const routineNameOf = (id: string) => routineTeachers.find(x => x.id === id)?.name ?? nameOf(id);
  const routineSessions = [...new Set(routineClasses.map(x => x.academicSession).filter((value): value is string => !!value))].sort().reverse(), routineYears = [...new Set(routineClasses.map(x => x.year).filter((value): value is string => !!value))].sort(), routineSections = [...new Set(routineClasses.map(x => x.section).filter((value): value is string => !!value))].sort();
  const searchTerm = routineSearch.trim().toLocaleLowerCase();
  const routineFiltered = routineClasses.filter(x => (level === "সব স্তর" || level === x.level) && (!routineTeacherId || x.teacherId === routineTeacherId) && (!routineSession || x.academicSession === routineSession) && (!routineYear || x.year === routineYear) && (!routineSection || x.section === routineSection) && (!searchTerm || [x.title, routineNameOf(x.teacherId), x.room, x.batch, x.academicSession, x.year, x.section, x.level, DAYS[x.day], x.start, x.end, x.type, x.type === "lab" ? "ল্যাব" : x.type === "practical" ? "প্র্যাকটিক্যাল" : "ক্লাস"].some(value => String(value ?? "").toLocaleLowerCase().includes(searchTerm)))).sort((a,b) => routineSort === "time-desc" ? b.start.localeCompare(a.start) : a.start.localeCompare(b.start));
  const visible = routineFiltered.filter(x => x.day === day);
  const conflicts = useMemo(() => data.classes.flatMap((a,i) => data.classes.slice(i+1).filter(b => clashes(a,b)).map(b => ({a,b}))), [data.classes]);
  const workload = data.teachers.map(t => ({ teacher: t, count: data.classes.filter(c => c.teacherId === t.id).length })).sort((a,b) => b.count - a.count);

  async function save(kind: "teacher" | "class", payload: object, form: HTMLFormElement) { try { const result = await createRoutineRecord({ kind, data: payload, pin: adminPin }).unwrap(); if (kind === "teacher" && typeof result.activationCode === "string") setTeacherSetupCode({ name: String((payload as { name?: string }).name ?? "শিক্ষক"), code: result.activationCode }); form.reset(); notifySuccess("তথ্য সংরক্ষিত হয়েছে"); } catch (error) { notifyError(apiErrorMessage(error, "তথ্য সংরক্ষণ করা যায়নি")); } }
  async function update(kind: "teacher" | "class", id: string, payload: object) { try { await updateRoutineRecord({ kind, id, data: payload, pin: adminPin }).unwrap(); notifySuccess("পরিবর্তন সংরক্ষিত হয়েছে"); return true; } catch (error) { notifyError(apiErrorMessage(error, "পরিবর্তন সংরক্ষণ করা যায়নি")); return false; } }
  async function remove(kind: "teacher" | "class", id: string) { if (!await confirmWithToast("তথ্যটি মুছে ফেলবেন?")) return; try { await deleteRoutineRecord({ kind, id, pin: adminPin }).unwrap(); notifySuccess("তথ্যটি মুছে ফেলা হয়েছে"); } catch (error) { notifyError(apiErrorMessage(error, "তথ্যটি মুছতে পারেনি")); } }
  async function png() { if (!exportRef.current) return; try { const { toPng } = await import("html-to-image"); const url = await toPng(exportRef.current, { backgroundColor: "#f6f9fc", pixelRatio: 2 }); const a = document.createElement("a"); a.download = routineView === "week" ? "routine-week.png" : `routine-${day}.png`; a.href = url; a.click(); } catch { notifyError("PNG তৈরি করা যায়নি"); } }
  function selectTab(next: Tab, section?: OperationsSection) { if ((data.role === "admin" || data.role === "department_head" || data.role === "teacher") && (next === "home" || next === "student-login")) next = "dashboard"; if (section) setOperationsSection(section); if (next !== "admin") setAdminFocus(null); setTab(next); setMobile(false); const page = data.role === "department_head" || next === "analysis" || next === "admin" || next === "operations" || next === "department" || next === "students" || next === "catalog" ? "dashboard" : next; const path = page === "home" ? "/" : `/${page}`; if (window.location.pathname !== path) window.history.pushState({}, "", path); else if ((data.role === "department_head" || data.role === "teacher") && path === "/dashboard") window.history.replaceState({}, "", path); }
  function openAdminForm(form: AdminFocus) { setAdminFocus(form); selectTab("admin"); }
  function openAccountProfile() {
    setAccountMenuOpen(false);
    selectTab("dashboard");
    window.setTimeout(() => document.getElementById("account-security-panel")?.scrollIntoView({ behavior: "smooth", block: "center" }), 80);
  }

  const adminMode = data.role === "admin";
  const departmentHeadMode = data.role === "department_head";
  const teacherMode = data.role === "teacher";
  // Keep /dashboard in the authenticated dashboard shell while role data loads.
  // Otherwise the temporary guest role renders the public Home header on reload.
  const portalView = !adminMode && !departmentHeadMode && !teacherMode && ["home", "routine", "exam-routine", "announcements", "student-login", "student-lookup"].includes(tab);
  const activePortalPage = (portalView ? tab : "home") as PortalPage;
  const navigationItems: { id: Tab; label: string; icon: typeof House; section?: OperationsSection; focus?: AdminFocus }[] = adminMode ? adminItems : departmentHeadMode ? departmentHeadItems : teacherMode ? teacherItems : items.filter(x => (data.role !== "guest" && data.role !== "pending") || x.id === "home" || x.id === "announcements").map((item) => ({ ...item, section: undefined }));
  const currentTitle = adminMode ? adminItems.find(x => x.id === tab && (!x.section || x.section === operationsSection) && (!x.focus ? !adminFocus : x.focus === adminFocus))?.label : departmentHeadMode ? departmentHeadItems.find(x => x.id === tab && (!x.section || x.section === operationsSection))?.label : items.find(x => x.id === tab)?.label;
  if (initialTab === "dashboard" && (!mounted || loading)) return <div className="dashboard-loading" role="status" aria-live="polite">
    <span className="dashboard-loading-spinner" aria-hidden="true"/>
    <strong>ড্যাশবোর্ড প্রস্তুত হচ্ছে</strong>
    <small>আপনার তথ্য লোড করা হচ্ছে</small>
  </div>;
  return <div className={portalView ? "portal-app-shell" : departmentHeadMode ? "shell department-head-shell" : "shell"}>{portalView ? <CollegeHeader activePage={activePortalPage} user={data.user} onNavigate={selectTab} onSignOut={signOutAndOpenLogin} signingOut={signingOut}/> : <><aside className={`sidebar ${mobile ? "open" : ""}`}><div className="brand"><span className="brand-mark"><GraduationCap size={25}/></span><span><strong>কুড়িগ্রাম সরকারি কলেজ</strong><small>{departmentHeadMode ? "বিভাগীয় প্রধান প্যানেল" : teacherMode ? "শিক্ষক প্যানেল" : "স্মার্ট রুটিন · কুড়িগ্রাম"}</small></span><button className="mobile-only close" onClick={() => setMobile(false)} aria-label="বন্ধ"><X size={20}/></button></div><p className="side-title">মেনু</p><nav>{navigationItems.map(x => <button key={`${x.id}-${x.focus ?? x.section ?? ""}`} className={`nav-link ${tab === x.id && (x.id !== "operations" || x.section === operationsSection) && (x.id !== "admin" || (x.focus ? x.focus === adminFocus : !adminFocus)) ? "active" : ""}`} onClick={() => { if (x.id === "admin") setAdminFocus(x.focus ?? null); selectTab(x.id, x.section); }}><x.icon size={20}/>{x.label}</button>)}</nav><div className="sidebar-bottom"><div className="sidebar-note"><span>{departmentHeadMode ? data.department ?? "নিজ বিভাগ" : "আজকের পরিকল্পনা"}</span><strong>{bn(data.role === "guest" ? data.publicStats?.today ?? 0 : today.length)}টি ক্লাস</strong><p>{departmentHeadMode ? "আপনার বিভাগের কাজ এই প্যানেল থেকেই করুন।" : "সময় ও রুটিনের সব তথ্য এক জায়গায়।"}</p></div>{!adminMode && !departmentHeadMode && !teacherMode && <a className="official-link" href="https://kurigramgc.college.gov.bd/" target="_blank" rel="noopener noreferrer">কলেজের অফিসিয়াল ওয়েবসাইট</a>}{!departmentHeadMode && <small>বাংলাদেশ সময় · Asia/Dhaka</small>}{departmentHeadMode && <div className="sidebar-account"><span className="avatar">{data.user?.name.charAt(0)}</span><span><strong>{data.user?.name}</strong><small>বিভাগীয় প্রধান</small></span></div>}</div></aside>{mobile && <button className="scrim" onClick={() => setMobile(false)} aria-label="মেনু বন্ধ"/>}</>}
    <main id="main-content" tabIndex={-1} className={portalView ? "portal-app-main" : "main"}>{!portalView && <header className="topbar"><div className="topbar-left"><button className="mobile-only" onClick={() => setMobile(true)} aria-label="মেনু"><Menu size={23}/></button><span>কুড়িগ্রাম সরকারি কলেজ <em>/</em> {currentTitle ?? (tab === "student-login" ? "ব্যক্তিগত লগইন" : tab === "admin" ? "পরিচালনা" : tab === "analysis" ? "বিশ্লেষণ" : tab === "department" ? "বিভাগ পরিচালনা" : "ক্লাস কার্যক্রম")}</span></div><div className="topbar-right"><span className="live-tag"><i/> লাইভ</span>{data.canActivateAdmin && <button className="outline-button" onClick={async () => { const code = await promptWithToast("Admin setup code লিখুন"); if (!code) return; try { await activateAdmin({ code }).unwrap(); notifySuccess("Admin সক্রিয় হয়েছে"); } catch (error) { notifyError(apiErrorMessage(error, "Admin সক্রিয় করা যায়নি")); } }}>Admin সক্রিয় করুন</button>}{data.user ? <div className="account-menu" ref={accountMenuRef}><button type="button" className="account-menu-trigger" aria-expanded={accountMenuOpen} aria-controls="account-menu-popover" onClick={() => setAccountMenuOpen((open) => !open)}><span className="avatar">{data.user.name.charAt(0)}</span><span className="account-menu-name">{data.user.name}</span><ChevronDown size={16}/></button>{accountMenuOpen && <div id="account-menu-popover" className="account-menu-popover" aria-label="অ্যাকাউন্ট মেনু"><div className="account-menu-identity"><strong>{data.user.name}</strong><small>{data.user.email}</small><span>{adminMode ? "Admin" : departmentHeadMode ? `${data.department || "বিভাগ"} · বিভাগীয় প্রধান` : teacherMode ? "শিক্ষক" : "Account"}</span></div><button type="button" className="account-menu-item" onClick={openAccountProfile}><UserRound size={17}/> প্রোফাইল ও পাসওয়ার্ড</button><button type="button" className="account-menu-item logout" disabled={signingOut} onClick={() => void signOutAndOpenLogin()}><LogOut size={17}/>{signingOut ? "লগআউট হচ্ছে…" : "লগআউট"}</button></div>}</div> : <button className="primary compact" onClick={() => router.push("/student-login")}><LogIn size={16}/> লগইন</button>}</div></header>}<div className={portalView ? `portal-app-content ${tab === "home" ? "home" : ""}` : "content"}>{data.publicStats?.hasDemo && <div className="demo-banner">নমুনা তথ্য দেখানো হচ্ছে। বাস্তব শিক্ষক ও ক্লাস যোগ করার পর ডেমো তথ্য সরানো যাবে।</div>}{["admin","analysis","operations","department","students","catalog"].includes(tab) && <button className="outline-button back-button" onClick={() => selectTab("dashboard")}>ড্যাশবোর্ডে ফিরুন</button>}{loading ? <div className="empty">তথ্য লোড হচ্ছে…</div> : (data.role === "guest" || data.role === "pending") && tab !== "home" && tab !== "announcements" && tab !== "exam-routine" && tab !== "routine" && tab !== "student-login" && tab !== "student-lookup" ? <div className="card login-gate"><GraduationCap size={35}/><h1>{data.role === "pending" ? "Role নির্ধারণ বাকি" : "লগইন প্রয়োজন"}</h1><p>{data.role === "pending" ? "Admin-এর কাছে আপনার role profile যুক্ত করতে বলুন।" : "রুটিন, শিক্ষক ও পরীক্ষার তথ্য দেখতে আপনার account-এ প্রবেশ করুন।"}</p>{data.role === "guest" && <button className="primary" onClick={() => router.push("/student-login")}>লগইন / অ্যাকাউন্ট তৈরি</button>}</div> : <>
      {tab === "home" && !adminMode && <Landing classes={data.classes} teachers={data.teachers} publicStats={data.publicStats} role={data.role} onAdminForm={openAdminForm} onNavigate={selectTab}/>}
      {tab === "student-lookup" && <PageEntrance key={tab}><StudentLookup/></PageEntrance>}
      {tab === "student-login" && <PageEntrance key={tab}><StudentLogin/></PageEntrance>}
      {tab === "exam-routine" && <PageEntrance key={tab}><ExamRoutine/></PageEntrance>}
      {tab === "announcements" && <PageEntrance key={tab}><Announcements role={data.role} pin={adminPin} department={data.department ?? ""}/></PageEntrance>}
      {tab === "dashboard" && (data.role === "teacher" || data.role === "student" || data.role === "department_head") && <RoleDashboard data={{...data,batch:data.batch ?? ""}} now={now} onNavigate={selectTab} classSessions={liveDashboardData?.classSessions ?? []}/>}
      {tab === "dashboard" && data.role === "admin" && <><AdminQuickStart onNavigate={selectTab}/><AdminDashboardOverview stats={data.publicStats} todayClasses={data.todayClasses ?? []} todayClassesLimit={data.todayClassesLimit ?? 100} sessions={liveDashboardData?.classSessions ?? []} now={now} onNavigate={(page, section) => selectTab(page, section)}/><AccountSecurityPanel/></>}{tab === "routine" && <PageEntrance key={tab}><PageHeader kicker="সমন্বিত সাপ্তাহিক রুটিন" title="ক্লাসের সময়সূচি" description="দিন বা পুরো সপ্তাহ বেছে নিন। PNG, PDF বা প্রিন্টে রুটিন নিন।"/><form className="portal-filter-panel routine-search-panel" onSubmit={e => { e.preventDefault(); document.getElementById("routine-results")?.scrollIntoView({ behavior: "smooth", block: "start" }); }}><div className="portal-search-heading"><small>সমন্বিত সময়সূচি</small><h2>ক্লাসের রুটিন খুঁজুন</h2><p>কীওয়ার্ড, শিক্ষক, বিভাগ ও বর্ষ অনুযায়ী সময়সূচি খুঁজুন।</p></div><div className="portal-search-grid"><label className="portal-search-field portal-search-keyword"><span>কীওয়ার্ড</span><div className="portal-search-input"><Search size={17}/><input type="search" value={routineSearch} onChange={e => { const value = e.target.value; setRoutineSearch(value); if (value) setRoutineView("week"); }} placeholder="বিষয়, শিক্ষক, কক্ষ বা ব্যাচ" aria-label="ক্লাস রুটিন খুঁজুন"/></div></label><label className="portal-search-field"><span>শিক্ষক</span><SearchableSelect value={routineTeacherId} onChange={e => setRoutineTeacherId(e.target.value)}><option value="">সব শিক্ষক</option>{routineTeachers.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</SearchableSelect></label><label className="portal-search-field"><span>স্তর</span><SearchableSelect value={level} onChange={e => setLevel(e.target.value)}><option>সব স্তর</option>{LEVELS.map(l => <option key={l}>{l}</option>)}</SearchableSelect></label><label className="portal-search-field"><span>সেশন</span><SearchableSelect value={routineSession} onChange={e => setRoutineSession(e.target.value)}><option value="">সব সেশন</option>{routineSessions.map(s => <option key={s}>{s}</option>)}</SearchableSelect></label><label className="portal-search-field"><span>বর্ষ</span><SearchableSelect value={routineYear} onChange={e => setRoutineYear(e.target.value)}><option value="">সব বর্ষ</option>{routineYears.map(y => <option key={y}>{y}</option>)}</SearchableSelect></label><label className="portal-search-field"><span>সেকশন</span><SearchableSelect value={routineSection} onChange={e => setRoutineSection(e.target.value)}><option value="">সব সেকশন</option>{routineSections.map(s => <option key={s}>{s}</option>)}</SearchableSelect></label><label className="portal-search-field"><span>সাজান</span><SearchableSelect value={routineSort} onChange={e => setRoutineSort(e.target.value)}><option value="time-asc">সময় অনুযায়ী</option><option value="time-desc">বিপরীত সময়</option></SearchableSelect></label></div><div className="portal-search-actions"><p>ফিল্টার বেছে নিয়ে “খুঁজুন” চাপুন; ফলাফল নিচে দেখাবে।</p><div><button className="outline-button" type="button" onClick={() => { setRoutineSearch(""); setRoutineTeacherId(""); setLevel("সব স্তর"); setRoutineSession(""); setRoutineYear(""); setRoutineSection(""); setRoutineSort("time-asc"); }}>ফিল্টার মুছুন</button><button className="primary" type="submit"><Search size={16}/> খুঁজুন</button></div></div></form><div className="toolbar routine-results-toolbar"><div className="routine-toolbar-left"><div className="routine-view-toggle" role="group" aria-label="রুটিনের দৃশ্য"><button className={routineView === "day" ? "selected" : ""} onClick={() => setRoutineView("day")}>দিন</button><button className={routineView === "week" ? "selected" : ""} onClick={() => setRoutineView("week")}>পুরো সপ্তাহ</button></div>{routineView === "day" && <div className="day-tabs">{DAYS.map((d,i) => <button className={day === i ? "selected" : ""} key={d} onClick={() => setDay(i)}>{d}</button>)}</div>}</div><div className="toolbar-right"><button className="outline-button" onClick={png}><Download size={17}/> PNG</button><button className="outline-button" onClick={() => window.print()}><Printer size={17}/> PDF / প্রিন্ট</button></div></div><div className="export-area" id="routine-results" ref={exportRef}><div className="routine-results-heading"><div><small>প্রকাশিত সময়সূচি</small><h2>{routineView === "week" ? "সাপ্তাহিক সমন্বিত রুটিন" : `${DAYS[day]}-এর রুটিন`}</h2></div><span>{bn(routineView === "day" ? visible.length : routineFiltered.length)}টি ক্লাস</span></div>{publicRoutineLoading ? <Empty text="সবার জন্য রুটিন লোড হচ্ছে…"/> : routineView === "day" ? visible.length ? <div className="routine-grid">{visible.map(c => <SearchableRoutineCard key={c.id} entry={c} teacherName={routineNameOf(c.teacherId)} collapsed={!!searchTerm}/>)}</div> : <Empty text="এই দিনে কোনো ক্লাস নেই।"/> : routineFiltered.length ? <div className="weekly-routine-grid">{DAYS.map((dayName, dayIndex) => { const entries = routineFiltered.filter(c => c.day === dayIndex); return <section className="weekly-routine-day" key={dayName}><div className="weekly-routine-day-head"><h3>{dayName}</h3><small>{bn(entries.length)}টি ক্লাস</small></div>{entries.length ? <div className="routine-grid">{entries.map(c => <SearchableRoutineCard key={c.id} entry={c} teacherName={routineNameOf(c.teacherId)} collapsed={!!searchTerm}/>)}</div> : <p className="weekly-routine-empty">এই দিনে কোনো ক্লাস নেই।</p>}</section>; })}</div> : <Empty text="এই filter-এ কোনো ক্লাস পাওয়া যায়নি।"/>}</div></PageEntrance>}
      {tab === "analysis" && <><PageHeader kicker="কাজের চাপ বিশ্লেষণ" title="সপ্তাহের পরিসংখ্যান" description="শিক্ষকভিত্তিক চাপ, দিনভিত্তিক ক্লাস এবং স্বয়ংক্রিয় সংঘর্ষ যাচাই।"/><div className="stats"><Stat label="সপ্তাহে মোট ক্লাস" value={data.classes.length} icon={CalendarDays} tone="blue"/><Stat label="মোট শিক্ষক" value={data.teachers.length} icon={Users} tone="purple"/><Stat label="গড়ে ক্লাস / শিক্ষক" value={data.teachers.length ? Math.round(data.classes.length / data.teachers.length) : 0} icon={BarChart3} tone="green"/><Stat label="সংঘর্ষ" value={conflicts.length} icon={Activity} tone="orange"/></div><div className="two-col"><section className="card"><div className="card-head"><div><small>শিক্ষকভিত্তিক</small><h2>ক্লাসের চাপ</h2></div></div>{workload.length ? workload.map(x => <div className="load-row" key={x.teacher.id}><span>{x.teacher.name}</span><div><i style={{ width: `${x.count / Math.max(1, ...workload.map(y => y.count)) * 100}%` }}/></div><strong>{bn(x.count)}</strong></div>) : <Empty text="শিক্ষক ও ক্লাস যোগ হলে বিশ্লেষণ দেখা যাবে।"/>}</section><section className="card"><div className="card-head"><div><small>সপ্তাহের চিত্র</small><h2>দিনভিত্তিক ক্লাস</h2></div></div>{DAYS.map((d,i) => { const count = data.classes.filter(c => c.day === i).length; return <div className="heat-row" key={d}><span>{d}</span><i style={{ opacity: count ? .2 + count / Math.max(1,...DAYS.map((_,j) => data.classes.filter(c => c.day === j).length)) * .8 : .07 }}/><strong>{bn(count)}</strong></div>; })}</section></div><PeriodAnalysis classes={data.classes} teachers={data.teachers} scopeLabel="সারা কলেজ"/><TeacherHeatmap classes={data.classes} teachers={data.teachers}/><section className="card"><div className="card-head"><div><small>স্বয়ংক্রিয় যাচাই</small><h2>সময় ও কক্ষের সংঘর্ষ</h2></div><span className={`badge ${conflicts.length ? "orange" : "green"}`}>{conflicts.length ? `${bn(conflicts.length)}টি পাওয়া গেছে` : "সব ঠিক আছে"}</span></div>{conflicts.length ? conflicts.map(({a,b}) => <p key={a.id+b.id}>{DAYS[a.day]}: {a.title} ও {b.title} একই সময়ে {a.teacherId === b.teacherId ? "একই শিক্ষকের" : a.room.trim().toLocaleLowerCase() === b.room.trim().toLocaleLowerCase() ? "একই কক্ষের" : "একই ব্যাচ ও সেকশনের"}।</p>) : <p className="muted-text">বর্তমান রুটিনে কোনো সংঘর্ষ নেই। নতুন ক্লাস যোগ করার সময়ও এটি যাচাই হয়।</p>}</section>{data.role === "admin" && <><TeacherTimeline classes={data.classes} teachers={data.teachers} now={now}/></>}</>}
      {tab === "operations" && <Operations key={operationsSection} initialSection={operationsSection} role={data.role} pin={adminPin} classes={data.classes} teachers={data.teachers} department={data.department ?? ""} departments={data.teachers.map(t => t.department)}/>}
      {(tab === "department" || tab === "students") && data.role === "department_head" && <DepartmentPanel key={tab} view={tab === "students" ? "students" : "classes"} department={data.department ?? ""} teachers={data.teachers} classes={data.classes} save={save} update={update} remove={remove} onOperations={(section) => selectTab("operations", section)} onImported={() => refetchAppData().then(() => undefined)}/>}
      {tab === "catalog" && data.role === "department_head" && <DepartmentCatalogPanel department={data.department ?? ""}/>}
      {tab === "admin" && data.role === "admin" && <><PageHeader kicker="অ্যাডমিন প্যানেল" title={adminFocus === "departments" ? "বিভাগ ব্যবস্থাপনা" : adminFocus === "teacher" ? "শিক্ষক ব্যবস্থাপনা" : adminFocus === "department_head" ? "বিভাগীয় প্রধান ব্যবস্থাপনা" : "পরিচালনা কেন্দ্র"} description={adminFocus === "departments" ? "বিভাগ তৈরি করুন এবং শিক্ষক ও বিভাগীয় প্রধানের ফর্মে ব্যবহার করুন।" : adminFocus === "teacher" ? "শিক্ষক profile তৈরি, খুঁজুন, সম্পাদনা বা সরান।" : adminFocus === "department_head" ? "শিক্ষক নির্বাচন করে বিভাগীয় প্রধানের profile তৈরি ও পরিচালনা করুন।" : "এখান থেকে শিক্ষক, routine, website content, import এবং account access পরিচালনা করুন।"}/><Admin key={adminFocus ?? "default"} focus={adminFocus} data={data} save={save} update={update} remove={remove} pin={adminPin} setPin={setAdminPin} teacherSetupCode={teacherSetupCode} setTeacherSetupCode={setTeacherSetupCode} onImported={() => refetchAppData().then(() => undefined)}/></>}
    </>}</div></main>{portalView && !loading && data.role === "guest" && <CollegeFooter onNavigate={selectTab}/>}</div>;
}

function Stat({ label, value, icon: Icon, tone }: { label: string; value: number; icon: typeof Clock3; tone: string }) { return <div className="stat"><span className={`stat-icon ${tone}`}><Icon size={22}/></span><span>{label}</span><strong>{bn(value)}</strong></div>; }
function SearchableRoutineCard({ entry, teacherName, collapsed }: { entry: ClassEntry; teacherName: string; collapsed: boolean }) {
  const card = <article className={`routine-card ${levelTone(entry.level)}`}>
    <div className="routine-meta"><span>{entry.start} – {entry.end}</span><span>{entry.type === "lab" ? "ল্যাব" : entry.type === "practical" ? "প্র্যাকটিক্যাল" : "ক্লাস"}</span></div>
    <h3>{entry.title}</h3>
    <p>{programLevelLabel(entry.level)} · {entry.batch}</p>
    <p>{entry.academicSession || "সেশন নেই"} · {entry.year || "বর্ষ নেই"} · Section {entry.section || "—"}</p>
    <div className="routine-foot"><span>{teacherName}</span><span>{entry.room}</span></div>
  </article>;
  return collapsed ? <details className="routine-search-result"><summary>{entry.title}</summary>{card}</details> : card;
}
function Empty({ text }: { text: string }) { return <div className="empty"><CalendarDays size={27}/><p>{text}</p></div>; }
function PageHeader({ kicker, title, description }: { kicker: string; title: string; description: string }) { return <div className="page-header"><small>{kicker}</small><h1>{title}</h1><p>{description}</p></div>; }

function AdminQuickStart({ onNavigate }: { onNavigate: (next: Tab, section?: OperationsSection) => void }) {
  const tasks: { number: string; title: string; text: string; tab: Tab; section?: OperationsSection; focus?: AdminFocus }[] = [
    { number: "১", title: "HSC ক্লাস রুটিন", text: "একাদশ ও দ্বাদশ শ্রেণির ক্লাস, শিক্ষক, সময় ও কক্ষ পরিচালনা করুন।", tab: "admin" as Tab },
    { number: "২", title: "HSC পরীক্ষার রুটিন", text: "HSC পরীক্ষার তারিখ, সময় ও কক্ষ যোগ বা হালনাগাদ করুন।", tab: "operations" as Tab, section: "exams" as OperationsSection },
    { number: "৩", title: "কলেজব্যাপী পর্যবেক্ষণ", text: "ক্লাস, পরীক্ষা, উপস্থিতি ও অন্যান্য কাজের অবস্থা দেখুন।", tab: "operations" as Tab, section: "monitor" as OperationsSection },
  ];
  return <section className="admin-quickstart">
    <div className="admin-quickstart-heading"><span>প্রশাসনিক কাজের নির্দেশিকা</span><h2>কোথা থেকে শুরু করবেন?</h2><p>নিচের ধাপগুলো অনুসরণ করুন। প্রতিটি পাতায় প্রশাসনিক পাশের মেনু থাকবে।</p></div>
    <div className="admin-quickstart-grid">{tasks.map((task) => <button type="button" key={task.number} onClick={() => onNavigate(task.tab, task.section)}><span>{task.number}</span><strong>{task.title}</strong><small>{task.text}</small><em>এখানে যান →</em></button>)}</div>
  </section>;
}

function Admin({data,save,update,remove,pin,setPin,teacherSetupCode,setTeacherSetupCode,focus,onImported}: {data:Data;onImported:()=>void|Promise<void>;focus:AdminFocus|null;save:(kind:"teacher"|"class",payload:object,form:HTMLFormElement)=>Promise<void>;update:(kind:"teacher"|"class",id:string,payload:object)=>Promise<boolean>;remove:(kind:"teacher"|"class",id:string)=>Promise<void>;pin:string;setPin:(value:string)=>void;teacherSetupCode:{name:string;code:string}|null;setTeacherSetupCode:(value:{name:string;code:string}|null)=>void}) {
  const [section,setSection] = useState<"class"|"teacher">(focus === "teacher" ? "teacher" : "class");
  const [rotateSetupCode] = useRotateTeacherSetupCodeMutation();
  const { data: departments = [] } = useGetDepartmentsQuery();
  const [editing,setEditing] = useState<{kind:"teacher";data:Teacher}|{kind:"class";data:ClassEntry}|null>(null);
  const [classSearch,setClassSearch] = useState("");
  const [classDay,setClassDay] = useState("");
  const [classLevel,setClassLevel] = useState("");
  const [classPage,setClassPage] = useState(1);
  const [teacherSearch,setTeacherSearch] = useState("");
  const [teacherDepartment,setTeacherDepartment] = useState("");
  const [teacherPage,setTeacherPage] = useState(1);
  const pageSize = 10;
  useEffect(() => { if (focus === "teacher") setSection("teacher"); if (focus === "department_head" || focus === "departments") { document.getElementById("admin-access-group")?.setAttribute("open", ""); const target = focus === "departments" ? "departments-panel" : "department-head-form"; requestAnimationFrame(() => document.getElementById(target)?.scrollIntoView({ behavior: "smooth", block: "center" })); } }, [focus]);

  const classQuery = useGetAdminRecordsQuery({ kind: "classes", page: classPage, limit: pageSize, q: classSearch, day: classDay, level: classLevel }, { skip: section !== "class" });
  const teacherQuery = useGetAdminRecordsQuery({ kind: "teachers", page: teacherPage, limit: pageSize, q: teacherSearch, department: teacherDepartment }, { skip: section !== "teacher" });
  const teacherOptionsQuery = useGetAdminRecordsQuery({ kind: "teachers", page: 1, limit: 500 });
  const classPageRows = (classQuery.data?.records ?? []) as ClassEntry[];
  const teacherPageRows = (teacherQuery.data?.records ?? []) as Teacher[];
  const teacherOptions = (teacherOptionsQuery.data?.records ?? []) as Teacher[];
  const classCount = classQuery.data?.totalCount ?? 0;
  const teacherCount = teacherOptionsQuery.data?.totalCount ?? 0;
  const classPages = Math.max(1, Math.ceil(classCount / pageSize));
  const teacherPages = Math.max(1, Math.ceil((teacherQuery.data?.totalCount ?? 0) / pageSize));
  const teacherName = (id: string) => teacherOptions.find((teacher) => teacher.id === id)?.name ?? "অজানা শিক্ষক";

  async function rotateTeacherCode(teacher:Teacher) {
    try { const result = await rotateSetupCode({ id: teacher.id, pin }).unwrap(); if (result.activationCode) setTeacherSetupCode({ name: teacher.name, code: result.activationCode }); }
    catch (error) { notifyError(apiErrorMessage(error, "setup code তৈরি করা যায়নি")); }
  }
  async function copyTeacherCode() {
    if (!teacherSetupCode) return;
    try { await navigator.clipboard.writeText(teacherSetupCode.code); notifySuccess("setup code কপি হয়েছে"); }
    catch { notifyError("কপি করা যায়নি; code-টি হাতে লিখে নিন"); }
  }
  const pager = (page: number, pages: number, setPage: (page: number) => void) => <div className="admin-pagination"><button type="button" className="outline-button" disabled={page <= 1} onClick={() => setPage(Math.max(1, page - 1))}>← আগের</button><span>{bn(page)} / {bn(pages)} পৃষ্ঠা</span><button type="button" className="outline-button" disabled={page >= pages} onClick={() => setPage(Math.min(pages, page + 1))}>পরের →</button></div>;

  if (focus === "departments") return <>
    <div className="pin-bar"><ShieldCheck size={18}/><label>Admin edit PIN<input type="password" maxLength={64} value={pin} onChange={e => setPin(e.target.value)} placeholder="server config-এর PIN"/></label><small>বিভাগ যোগ, সম্পাদনা বা মুছতে PIN লাগবে।</small></div>
    <DepartmentsPanel pin={pin} departments={departments}/>
  </>;
  if (focus === "department_head") return <>
    <div className="pin-bar"><ShieldCheck size={18}/><label>Admin edit PIN<input type="password" maxLength={64} value={pin} onChange={e => setPin(e.target.value)} placeholder="server config-এর PIN"/></label><small>বিভাগীয় প্রধানের profile পরিচালনায় PIN লাগবে।</small></div>
    <MembersPanel pin={pin} departments={departments} teachers={teacherOptions}/>
  </>;

  return <>
    {focus !== "teacher" && <section className="admin-workflow-guide"><div><small>শুরু করার ক্রম</small><h2>HSC রুটিন কীভাবে যোগ করবেন</h2></div><ol><li>একাদশ বা দ্বাদশ শ্রেণি বেছে নিন।</li><li>শিক্ষক, সময়, কক্ষ ও সেশনের তথ্য দিন।</li><li>একই সময়ে শিক্ষক বা কক্ষের সংঘর্ষ হলে সংরক্ষণের আগে popup দেখাবে।</li></ol></section>}
    <div className="pin-bar"><ShieldCheck size={18}/><label>Admin edit PIN (কমপক্ষে ১২ অক্ষর)<input type="password" maxLength={64} value={pin} onChange={e => setPin(e.target.value)} placeholder="server config-এর PIN"/></label><small>এটি শুধু Admin কাজ নিশ্চিত করতে ব্যবহৃত হয়।</small></div>
    {focus !== "teacher" && <div className="admin-tabs" role="tablist" aria-label="তথ্য পরিচালনা"><button role="tab" aria-selected={section === "class"} className={section === "class" ? "selected" : ""} onClick={() => setSection("class")}>HSC ক্লাস ও রুটিন ({bn(classCount)})</button></div>}
    <div className="two-col admin-workspace">
      <section className="card admin-entry-card">
        <div className="card-head"><div><small>{section === "class" ? "দ্বিতীয় ধাপ" : "প্রথম ধাপ"}</small><h2>{section === "class" ? "HSC ক্লাস রুটিন যোগ করুন" : "শিক্ষক profile যোগ করুন"}</h2></div><Plus size={20}/></div>
        {section === "teacher" ? <>
          {teacherSetupCode && <div className="student-setup-code"><div><small>{teacherSetupCode.name}-এর একবারের setup code</small><strong>{teacherSetupCode.code}</strong><span>শিক্ষককে ব্যক্তিগতভাবে দিন। ৩০ দিনের মধ্যে account যুক্ত করতে হবে।</span></div><button className="outline-button" type="button" onClick={copyTeacherCode}><Copy size={16}/> কপি</button></div>}
          <p className="muted-text">Teacher profile-এ login email account-এর সঙ্গে link হবে। এরপর শিক্ষক নিজের dashboard-এ ঢুকতে পারবেন।</p>
          <form className="data-form" onSubmit={e => { e.preventDefault(); save("teacher",Object.fromEntries(new FormData(e.currentTarget)),e.currentTarget); }}><TeacherProfileFields departments={departments}/>{!departments.length && <small>শিক্ষক তৈরির আগে Admin access অংশ থেকে একটি বিভাগ তৈরি করুন।</small>}<button className="primary" disabled={!pin || !departments.length}><Plus size={17}/> profile সংরক্ষণ</button></form>
        </> : <>
          <p className="muted-text">আগে profile তৈরি না থাকলে শিক্ষক tab-এ যান। সময় সংঘর্ষ হলে সংরক্ষণের আগে কারণ দেখানো হবে।</p>
          <form className="data-form" onSubmit={e => { e.preventDefault(); const f = new FormData(e.currentTarget); save("class",{...Object.fromEntries(f),day:Number(f.get("day"))},e.currentTarget); }}>
            <label>ক্লাস / বিষয়ের নাম *<input name="title" minLength={2} required placeholder="যেমন: বাংলা সাহিত্য"/></label>
            <div className="form-row"><label>দিন *<SearchableSelect name="day">{DAYS.map((d,i) => <option key={i} value={i}>{d}</option>)}</SearchableSelect></label><label>শিক্ষক *<SearchableSelect name="teacherId" required><option value="">শিক্ষক বাছুন</option>{teacherOptions.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</SearchableSelect></label></div>
            <div className="form-row"><label>শুরু *<input name="start" type="time" required/></label><label>শেষ *<input name="end" type="time" required/></label></div>
            <div className="form-row"><RoutineLevelFields defaultLevel={data.role === "admin" ? "একাদশ" : "অনার্স"} hscOnly={data.role === "admin"}/><label>ব্যাচ / গ্রুপ *<input name="batch" placeholder="যেমন: HSC 2026-27" required/></label></div>
            <div className="form-row"><label>Academic session *<input name="academicSession" placeholder="2024-25" pattern="\d{4}-(\d{2}|\d{4})" required/></label><label>সেকশন *<input name="section" placeholder="A / B" maxLength={30} required/></label></div>
            <div className="form-row"><label>কক্ষ *<input name="room" required placeholder="যেমন: ২০১"/></label><label>ধরন *<SearchableSelect name="type"><option value="theory">সাধারণ ক্লাস</option><option value="lab">ল্যাব</option><option value="practical">প্র্যাকটিক্যাল</option></SearchableSelect></label></div>
            <p className="routine-collision-note">একই সময়ে একই শিক্ষক বা কক্ষের ক্লাস থাকলে সংরক্ষণ হবে না।</p>
            <button className="primary" disabled={!pin || !teacherOptions.length}><Plus size={17}/> ক্লাস সংরক্ষণ</button>{!teacherOptions.length && <small>আগে একজন শিক্ষক profile তৈরি করুন।</small>}
          </form>
        </>}
      </section>
      <section className="card admin-list-card">
        <div className="card-head"><div><small>খুঁজুন ও পরিচালনা করুন</small><h2>{section === "class" ? "HSC ক্লাস রুটিন তালিকা" : "শিক্ষক তালিকা"}</h2></div></div>
        {section === "class" ? <>
          <div className="admin-list-controls"><label className="admin-search"><span>ক্লাস, শিক্ষক, room বা batch</span><input type="search" value={classSearch} onChange={e => { setClassSearch(e.target.value); setClassPage(1); }} placeholder="নাম লিখে খুঁজুন"/></label><label><span>দিন</span><SearchableSelect value={classDay} onChange={e => { setClassDay(e.target.value); setClassPage(1); }}><option value="">সব দিন</option>{DAYS.map((day,index) => <option value={index} key={day}>{day}</option>)}</SearchableSelect></label><label><span>স্তর</span><SearchableSelect value={classLevel} onChange={e => { setClassLevel(e.target.value); setClassPage(1); }}><option value="">সব HSC</option>{LEVELS.filter((level) => level === "একাদশ" || level === "দ্বাদশ").map((level) => <option value={level} key={level}>{level}</option>)}</SearchableSelect></label></div>
          <p className="admin-result-count">{bn(classCount)}টি HSC ক্লাস</p>
          {classPageRows.length ? classPageRows.map(c => <div className="admin-row" key={c.id}><span><strong>{c.title}</strong><small>{DAYS[c.day]} · {c.start}–{c.end} · {programLevelLabel(c.level)} · {c.academicSession ?? "সেশন নেই"} · {c.year ?? "বর্ষ নেই"} · Section {c.section ?? "—"} · {teacherName(c.teacherId)} · {c.room}</small></span><button className="edit-button" disabled={!pin} onClick={() => setEditing({kind:"class",data:c})}>সম্পাদনা</button><button disabled={!pin} onClick={() => remove("class",c.id)} aria-label="মুছুন"><Trash2 size={18}/></button></div>) : <Empty text="এই filter-এ কোনো ক্লাস পাওয়া যায়নি।"/>}
          {classCount > pageSize && pager(Math.min(classPage,classPages),classPages,setClassPage)}
        </> : <>
          <div className="admin-list-controls"><label className="admin-search"><span>নাম, পদবি, email বা বিভাগ</span><input type="search" value={teacherSearch} onChange={e => { setTeacherSearch(e.target.value); setTeacherPage(1); }} placeholder="শিক্ষক খুঁজুন"/></label><label><span>বিভাগ</span><SearchableSelect value={teacherDepartment} onChange={e => { setTeacherDepartment(e.target.value); setTeacherPage(1); }}><option value="">সব বিভাগ</option>{departments.map((department) => <option value={department.name} key={department.id}>{department.name}</option>)}</SearchableSelect></label></div>
          <p className="admin-result-count">{bn(teacherQuery.data?.totalCount ?? 0)}টি ফল · মোট {bn(teacherCount)}জন শিক্ষক</p>
          {teacherPageRows.length ? teacherPageRows.map(t => <div className="admin-row" key={t.id}><span><strong>{t.name}</strong><small>{t.designation} · {t.department} · {t.activated ? t.email : "account চালু হয়নি"}</small></span><span className={`badge ${t.activated ? "green" : "blue"}`}>{t.activated ? "সক্রিয়" : "অপেক্ষায়"}</span>{!t.activated && <button className="edit-button" disabled={!pin} onClick={() => rotateTeacherCode(t)}><KeyRound size={15}/> code দিন</button>}<button className="edit-button" disabled={!pin} onClick={() => setEditing({kind:"teacher",data:t})}>সম্পাদনা</button><button disabled={!pin} onClick={() => remove("teacher",t.id)} aria-label="মুছুন"><Trash2 size={18}/></button></div>) : <Empty text="এই filter-এ কোনো শিক্ষক পাওয়া যায়নি।"/>}
          {(teacherQuery.data?.totalCount ?? 0) > pageSize && pager(Math.min(teacherPage,teacherPages),teacherPages,setTeacherPage)}
        </>}
      </section>
    </div>
    {data.role === "admin" && <BulkImportPanel role="admin" pin={pin} onImported={onImported} onlyKind="classes"/>}
    {data.role !== "admin" && focus !== "teacher" && <><details className="admin-tool-group"><summary><span><strong>ওয়েবসাইটের লেখা ও ছবি</strong><small>Home page content এবং site image বদলান</small></span></summary><HomepageContentManager pin={pin}/><SiteImageManager pin={pin}/></details>
    <details className="admin-tool-group"><summary><span><strong>একসাথে তথ্য import</strong><small>Excel/CSV থেকে একাধিক teacher, class বা student record আনুন</small></span></summary><BulkImportPanel role="admin" pin={pin} onImported={onImported}/></details>
    <details id="admin-access-group" className="admin-tool-group"><summary><span><strong>Admin ও বিভাগীয় access</strong><small>Admin invite ও setup code পরিচালনা</small></span></summary><AdminAccountsPanel pin={pin}/></details>
    <AdminHistoryPanel pin={pin}/></>}
    {editing && <EditRecord record={editing} teachers={teacherOptions} departments={departments} hscOnly={data.role === "admin"} onClose={() => setEditing(null)} onSave={update}/>}
  </>;
}
