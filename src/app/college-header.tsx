"use client";

import { useEffect, useState } from "react";
import { ArrowUpRight, CalendarDays, Clock3, ExternalLink, FileText, House, LayoutDashboard, LogIn, LogOut, Megaphone, Menu, Search, X } from "lucide-react";
import { useSiteImages } from "./use-site-images";
import { useHomepageContent } from "./use-homepage-content";
import { useGetPublicCourseDirectoryQuery } from "@/lib/store/api";

export type PortalPage = "home" | "routine" | "exam-routine" | "dashboard" | "announcements" | "student-login" | "student-lookup";

function bdDate(date: Date) {
  return new Intl.DateTimeFormat("bn-BD", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Dhaka" }).format(date);
}

export default function CollegeHeader({ activePage, user, onNavigate, onSignOut, signingOut = false }: {
  activePage: PortalPage;
  user?: { name: string; email: string } | null;
  onNavigate: (page: PortalPage) => void;
  onSignOut: () => void | Promise<void>;
  signingOut?: boolean;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const { data: courseDirectory, isLoading: directoryLoading, isError: directoryError } = useGetPublicCourseDirectoryQuery(undefined, { skip: !searchOpen });
  const picture = useSiteImages();
  const content = useHomepageContent();
  const navItems: { label: string; page: PortalPage; icon: typeof House; detail: string }[] = [
    { label: content.navigation.home, page: "home", icon: House, detail: content.navigation.homeDetail },
    { label: content.navigation.routine, page: "routine", icon: CalendarDays, detail: content.navigation.routineDetail },
    { label: content.navigation.exams, page: "exam-routine", icon: FileText, detail: content.navigation.examsDetail },
    { label: "ফলাফল খুঁজুন", page: "student-lookup", icon: Search, detail: "প্রকাশিত ফলাফল ও একাডেমিক তথ্য খুঁজুন" },
    { label: content.navigation.announcements, page: "announcements", icon: Megaphone, detail: content.navigation.announcementsDetail },
  ];

  useEffect(() => {
    if (!menuOpen && !searchOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") { setMenuOpen(false); setSearchOpen(false); }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [menuOpen, searchOpen]);

  function go(page: PortalPage) {
    setMenuOpen(false);
    setSearchOpen(false);
    onNavigate(page);
  }

  const inlineNavItems = navItems.filter(({ page }) => ["home", "routine", "exam-routine", "student-lookup", "announcements"].includes(page));
  const normalizedQuery = searchQuery.trim().normalize("NFC").toLocaleLowerCase();
  const matchingSearchItems = navItems.filter(({ label, detail }) => `${label} ${detail}`.normalize("NFC").toLocaleLowerCase().includes(normalizedQuery));
  const searchItems = normalizedQuery ? matchingSearchItems : navItems.slice(0, 4);
  const matchingDepartments = normalizedQuery ? (courseDirectory?.departments ?? []).filter(({ name }) => name.normalize("NFC").toLocaleLowerCase().includes(normalizedQuery)) : [];
  const courseDepartments = normalizedQuery && matchingDepartments.length === 0
    ? (courseDirectory?.departments ?? []).map((department) => ({
      ...department,
      courses: department.courses.filter((course) => `${course.name} ${course.courseCode ?? ""}`.normalize("NFC").toLocaleLowerCase().includes(normalizedQuery)),
    })).filter(({ courses }) => courses.length > 0)
    : matchingDepartments;
  const programLabels = { honours: "অনার্স", degree_pass: "ডিগ্রি", masters: "মাস্টার্স" };
  const programOrder = { honours: 0, degree_pass: 1, masters: 2 };

  function renderCourseGroups(department: (typeof courseDepartments)[number]) {
    const groups = department.courses.reduce((result, course) => {
      const key = `${course.programType}-${course.program}-${course.year}`;
      const group = result.get(key) ?? { programType: course.programType, program: course.program, year: course.year, courses: [] as typeof department.courses };
      group.courses.push(course);
      result.set(key, group);
      return result;
    }, new Map<string, { programType: typeof department.courses[number]["programType"]; program: string; year: string; courses: typeof department.courses }>());
    const sortedGroups = [...groups.values()].sort((a, b) => programOrder[a.programType] - programOrder[b.programType] || a.program.localeCompare(b.program) || a.year.localeCompare(b.year, "bn"));
    return <section className="portal-search-department" key={department.id}>
      <h3>{department.name} বিভাগ</h3>
      {sortedGroups.length ? <div className="portal-search-year-grid">{sortedGroups.map((group) => <section className="portal-search-year-box" key={`${department.id}-${group.programType}-${group.program}-${group.year}`}>
          <h4><strong>{programLabels[group.programType]}{group.programType === "degree_pass" && group.program ? ` (${group.program})` : ""} {group.year}</strong><span>{new Intl.NumberFormat("bn-BD").format(group.courses.length)}টি কোর্স</span></h4>
          <ul>{group.courses.map((course) => <li key={course.id}>
            <strong>{course.courseCode ? `${course.courseCode} · ` : ""}{course.name}</strong>
          </li>)}</ul>
        </section>)}</div> : <p className="portal-search-empty">এই বিভাগের জন্য কোনো কোর্স যোগ করা হয়নি।</p>}
    </section>;
  }

  return <header className="college-portal-chrome">
    <div className="portal-utility">
      <div className="portal-width">
        <span>{content.brand.tagline}</span>
        <span className="portal-utility-links"><span><CalendarDays size={14}/>{bdDate(new Date())}</span><a href="https://kurigramgc.college.gov.bd/" target="_blank" rel="noopener noreferrer">{content.navigation.officialLabel} <ExternalLink size={13}/></a></span>
      </div>
    </div>
    <div className="portal-masthead portal-width">
      <button className="portal-brand" type="button" onClick={() => go("home")} aria-label="কুড়িগ্রাম সরকারি কলেজ হোম">
        <span className="portal-emblem"><img src={picture("collegeLogo").url} alt="" width={48} height={48} fetchPriority="high" decoding="async"/></span>
        <span className="portal-brand-copy"><small>{content.brand.affiliation}</small><strong>{content.brand.collegeName}</strong><span>{content.brand.subtitle}</span></span>
      </button>
      <nav className="portal-inline-nav" aria-label="প্রধান নেভিগেশন">
        {inlineNavItems.map(({ label, page }) => <button key={page} type="button" className={activePage === page ? "active" : ""} aria-current={activePage === page ? "page" : undefined} onClick={() => go(page)}>{label}</button>)}
      </nav>
      <div className="portal-header-actions">
        {user ? <button className="portal-header-account" type="button" onClick={() => go("dashboard")} aria-label={content.brand.dashboardButton}><LayoutDashboard size={17}/><span>{content.brand.dashboardButton}</span></button> : <button className="portal-header-account" type="button" onClick={() => go("student-login")}><LogIn size={17}/><span>{content.brand.loginButton}</span></button>}
        <button className="portal-search-trigger" type="button" aria-label={content.navigation.searchLabel} aria-expanded={searchOpen} aria-controls="portal-site-search" onClick={() => { setMenuOpen(false); setSearchOpen((open) => !open); }}><Search size={20}/></button>
        <button className="portal-menu-trigger" type="button" aria-label={menuOpen ? "মেনু বন্ধ করুন" : content.brand.menuButton} aria-expanded={menuOpen} aria-controls="portal-full-menu" onClick={() => { setSearchOpen(false); setMenuOpen((open) => !open); }}>{menuOpen ? <X size={21}/> : <Menu size={21}/>}<span className="portal-menu-label">{content.brand.menuButton}</span></button>
      </div>
    </div>
    {searchOpen && <div className="portal-search-panel" id="portal-site-search" role="search">
      <label htmlFor="portal-search-input">{content.navigation.searchLabel}</label>
      <div className="portal-search-input-wrap"><Search size={18}/><input id="portal-search-input" type="search" autoFocus value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} placeholder={content.navigation.searchPlaceholder}/></div>
      <div className="portal-search-results" aria-live="polite">
        {normalizedQuery && directoryLoading && <p>বিভাগ ও কোর্স খোঁজা হচ্ছে…</p>}
        {normalizedQuery && !directoryLoading && !directoryError && courseDepartments.map(renderCourseGroups)}
        {normalizedQuery && directoryError && <p>বিভাগ ও কোর্সের তালিকা লোড করা যায়নি।</p>}
        {searchItems.length > 0 && <div className="portal-search-links">{normalizedQuery && courseDepartments.length > 0 && <h3>অন্যান্য পৃষ্ঠা</h3>}{searchItems.map(({ label, detail, page }) => <button key={page} type="button" onClick={() => go(page)}><span><strong>{label}</strong><small>{detail}</small></span><ArrowUpRight size={17}/></button>)}</div>}
        {normalizedQuery && !directoryLoading && !directoryError && courseDepartments.length === 0 && searchItems.length === 0 && <p>কোনো বিভাগ, কোর্স বা পৃষ্ঠার মিল পাওয়া যায়নি।</p>}
      </div>
    </div>}
    {menuOpen && <div className="portal-menu-overlay" id="portal-full-menu">
      <div className="portal-width portal-menu-layout">
        <div className="portal-menu-intro"><span>{content.brand.menuIntro}</span><h2>{content.brand.menuTitle}</h2><p>{content.brand.menuDescription}</p></div>
        <nav className="portal-menu-links" aria-label="প্রধান নেভিগেশন">{navItems.map(({ label, page, icon: Icon, detail }) => <button key={page} type="button" className={activePage === page ? "active" : ""} aria-current={activePage === page ? "page" : undefined} onClick={() => go(page)}><Icon size={23}/><span><strong>{label}</strong><small>{detail}</small></span><ArrowUpRight size={19}/></button>)}</nav>
        <div className="portal-menu-foot"><span>{content.brand.collegeName}</span><div className="portal-menu-account-actions">
          <button type="button" onClick={() => go(user ? "dashboard" : "student-login")}>{user ? <LayoutDashboard size={16}/> : <LogIn size={16}/>} {user ? content.brand.dashboardButton : content.brand.loginButton}</button>
          {user && <button type="button" disabled={signingOut} onClick={() => { setMenuOpen(false); void onSignOut(); }}><LogOut size={16}/>{signingOut ? "লগআউট হচ্ছে…" : "লগআউট"}</button>}
          <a href="https://kurigramgc.college.gov.bd/" target="_blank" rel="noopener noreferrer">{content.navigation.officialLabel} <ExternalLink size={14}/></a>
        </div></div>
      </div>
    </div>}
  </header>;
}
