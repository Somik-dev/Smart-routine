import { bangladeshNow, DAYS, minutes, type ClassEntry, type Teacher } from "@/lib/models";
import { useGetTeacherDashboardQuery } from "@/lib/store/api";

const bn = (value: number) => new Intl.NumberFormat("bn-BD").format(value);
const levelColors: Record<string, string> = { "অনার্স": "#367eaf", "মাস্টার্স": "#8365bd", "ডিগ্রি": "#31976d", "নন-মেজর": "#d28a34", "একাদশ": "#32a2a7", "দ্বাদশ": "#cb6a69" };
const teacherInitial = (name: string) => name.charAt(0);

export default function TeacherTimeline({ classes, teachers, now }: { classes: ClassEntry[]; teachers: Teacher[]; now: Date }) {
  const { data: dashboard = { classSessions: [], alerts: [] } } = useGetTeacherDashboardQuery(undefined, { pollingInterval: 30000 });
  const bd = bangladeshNow(now);
  const bdToday = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  const isOnLeave = (teacher: Teacher) => teacher.employmentStatus === "leave" || !!teacher.leaveFrom && !!teacher.leaveTo && teacher.leaveFrom <= bdToday && teacher.leaveTo >= bdToday;
  const today = classes.filter((entry) => entry.day === bd.day).sort((a, b) => a.start.localeCompare(b.start));
  const sessionMap = new Map(dashboard.classSessions.map((session) => [session.classId, session]));
  const needsStart = (entry: ClassEntry) => !sessionMap.has(entry.id) || sessionMap.get(entry.id)?.status === "scheduled";
  const finished = today.filter((entry) => sessionMap.get(entry.id)?.status === "completed");
  const running = today.filter((entry) => sessionMap.get(entry.id)?.status === "in_progress");
  const awaitingStart = today.filter((entry) => needsStart(entry) && minutes(entry.start) <= bd.minute && minutes(entry.end) > bd.minute);
  const missed = today.filter((entry) => needsStart(entry) && minutes(entry.end) <= bd.minute);
  const upcoming = today.filter((entry) => needsStart(entry) && minutes(entry.start) > bd.minute);
  const cancelled = today.filter((entry) => sessionMap.get(entry.id)?.status === "cancelled");
  const inClass = new Set(running.map((entry) => entry.teacherId));
  const available = teachers.filter((teacher) => !isOnLeave(teacher) && !inClass.has(teacher.id));
  const firstMinute = today.length ? Math.floor(Math.min(...today.map((entry) => minutes(entry.start))) / 60) * 60 : 8 * 60;
  const lastMinute = today.length ? Math.ceil(Math.max(...today.map((entry) => minutes(entry.end))) / 60) * 60 : 17 * 60;
  const endMinute = Math.max(firstMinute + 60, lastMinute);
  const span = endMinute - firstMinute;
  const ticks = Array.from({ length: Math.floor(span / 60) + 1 }, (_, index) => firstMinute + index * 60);
  const percentAt = (minute: number) => Math.max(0, Math.min(100, (minute - firstMinute) / span * 100));
  const nowPercent = percentAt(bd.minute);

  return <section className="card teacher-timeline" aria-label="আজকের সরাসরি পর্যবেক্ষণ ও শিক্ষকদের সময়রেখা">
    <div className="card-head"><div><small>আজকের সরাসরি পর্যবেক্ষণ</small><h2>শিক্ষকভিত্তিক ক্লাসের সময়রেখা</h2></div><span className="chip">{DAYS[bd.day]} · {bd.clock12}</span></div>
    <div className="timeline-live-stats"><span>মোট <strong>{bn(today.length)}</strong></span><span>শুরু হয়েছে <strong>{bn(running.length)}</strong></span><span>শুরু অপেক্ষায় <strong>{bn(awaitingStart.length)}</strong></span><span>শেষ <strong>{bn(finished.length)}</strong></span><span>উপস্থিতি নেই <strong>{bn(missed.length)}</strong></span><span>বাকি <strong>{bn(upcoming.length)}</strong></span><span>বাতিল <strong>{bn(cancelled.length)}</strong></span><span>ক্লাসে নেই এমন শিক্ষক <strong>{bn(available.length)}</strong></span></div>
    {running.length > 0 && <div className="timeline-current-classes">{running.map((entry) => {
      const teacher = teachers.find((item) => item.id === entry.teacherId);
      const startedAt = sessionMap.get(entry.id)?.startedAt ? new Intl.DateTimeFormat("bn-BD", { timeZone: "Asia/Dhaka", hour: "numeric", minute: "2-digit" }).format(new Date(sessionMap.get(entry.id)!.startedAt!)) : "";
      return <div className="timeline-current-class" key={entry.id}><span className="timeline-live-indicator"/><span><strong>{entry.title}</strong><small>{teacher?.name ?? "শিক্ষক"} · কক্ষ {sessionMap.get(entry.id)?.roomOverride || entry.room} · {startedAt ? `শুরু ${startedAt} · ` : ""}শেষ {entry.end}</small></span></div>;
    })}</div>}
    {dashboard.alerts.length > 0 && <div className="timeline-update-list"><strong>শিক্ষক ও রুটিনের হালনাগাদ</strong>{dashboard.alerts.slice(0, 4).map((alert) => <span key={alert.id}><b>{alert.title}</b><small>{alert.body}</small></span>)}</div>}
    {teachers.length ? <div className="teacher-timeline-scroll"><div className="teacher-timeline-board" style={{ minWidth: `${Math.max(760, 180 + ticks.length * 76)}px` }}>
      <div className="teacher-timeline-axis"><strong>শিক্ষক</strong><div className="teacher-timeline-axis-track">{ticks.map((minute) => <span key={minute} style={{ left: `${percentAt(minute)}%` }}>{String(Math.floor(minute / 60) % 24).padStart(2, "0")}:00</span>)}</div></div>
      {teachers.map((teacher) => {
        const entries = today.filter((entry) => entry.teacherId === teacher.id);
        const current = running.some((entry) => entry.teacherId === teacher.id);
        const hasCancelled = entries.some((entry) => sessionMap.get(entry.id)?.status === "cancelled");
        const allCompleted = entries.length > 0 && entries.every((entry) => sessionMap.get(entry.id)?.status === "completed");
        const awaiting = entries.some((entry) => needsStart(entry) && minutes(entry.start) <= bd.minute && minutes(entry.end) > bd.minute);
        const unmarkedPast = entries.some((entry) => needsStart(entry) && minutes(entry.end) <= bd.minute);
        const onLeave = isOnLeave(teacher);
        const status = onLeave ? "ছুটিতে" : current ? "ক্লাসে · উপস্থিত" : awaiting ? "ক্লাস শুরু হয়নি" : unmarkedPast ? "উপস্থিতি নেই" : hasCancelled && entries.every((entry) => sessionMap.get(entry.id)?.status === "cancelled" || sessionMap.get(entry.id)?.status === "completed") ? "ক্লাস বাতিল" : allCompleted ? "শেষ" : entries.length ? "রুটিনে ক্লাস আছে" : "আজ ক্লাস নেই";
        return <div className="teacher-timeline-row" key={teacher.id}>
          <div className="teacher-timeline-name"><span className={`teacher-timeline-avatar ${onLeave ? "leave" : current ? "busy" : ""}`}>{teacherInitial(teacher.name)}</span><span><strong>{teacher.name}</strong><small>{status} · {bn(entries.length)} ক্লাস</small></span></div>
          <div className="teacher-timeline-track">
            {nowPercent > 0 && nowPercent < 100 && <span className="teacher-timeline-now" style={{ left: `${nowPercent}%` }} aria-label="এখন"/>}
            {entries.map((entry) => {
              const left = percentAt(minutes(entry.start));
              const width = Math.max(.7, (minutes(entry.end) - minutes(entry.start)) / span * 100);
              const cancelledClass = sessionMap.get(entry.id)?.status === "cancelled";
              const room = sessionMap.get(entry.id)?.roomOverride || entry.room;
              return <span className="teacher-timeline-bar" key={entry.id} title={`${entry.title} · ${entry.start}–${entry.end} · ${room}${cancelledClass ? " · বাতিল" : ""}`} style={{ left: `${left}%`, width: `${width}%`, backgroundColor: cancelledClass ? "#98a3ad" : levelColors[entry.level] ?? "#71869a", opacity: cancelledClass ? .55 : 1 }}><strong>{entry.title}{cancelledClass ? " · বাতিল" : ""}</strong><small>{entry.start} · {room}</small></span>;
            })}
            {!entries.length && <span className={`teacher-timeline-free ${onLeave ? "leave" : ""}`}>{onLeave ? "ছুটিতে" : "আজ ক্লাস নেই"}</span>}
          </div>
        </div>;
      })}
    </div></div> : <p className="muted-text">সময়রেখা দেখতে শিক্ষক যোগ করুন।</p>}
    <div className="teacher-timeline-legend"><span><i className="timeline-legend-dot running"/>এখন চলছে</span><span><i className="timeline-legend-dot"/>নির্ধারিত ক্লাস</span><small>সময় বাংলাদেশ সময় অনুযায়ী</small></div>
  </section>;
}
