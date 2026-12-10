import type { ClassEntry, Teacher } from "@/lib/models";

const LEVELS = [
  { key: "honours", label: "অনার্স", short: "অ", color: "#367eaf" },
  { key: "masters", label: "মাস্টার্স", short: "মা", color: "#8365bd" },
  { key: "degree", label: "ডিগ্রি", short: "ডি", color: "#31976d" },
  { key: "nonMajor", label: "নন-মেজর", short: "ন-মে", color: "#d28a34" },
  { key: "eleven", label: "একাদশ", short: "এক", color: "#32a2a7" },
  { key: "twelve", label: "দ্বাদশ", short: "দ্বি", color: "#cb6a69" },
  { key: "other", label: "অন্যান্য", short: "অন্যান্য", color: "#79899b" },
] as const;

type LevelKey = (typeof LEVELS)[number]["key"];
type LevelCounts = Record<LevelKey, number>;
type Period = { key: string; start: string; end: string; total: number; levels: LevelCounts; entries: ClassEntry[] };
type TeacherPeriod = { total: number; levels: LevelCounts };

const number = (value: number) => new Intl.NumberFormat("bn-BD").format(value);
const emptyCounts = (): LevelCounts => ({ honours: 0, masters: 0, degree: 0, nonMajor: 0, eleven: 0, twelve: 0, other: 0 });

function levelKey(value: string): LevelKey {
  const normalized = value.trim().toLocaleLowerCase();
  if (normalized.includes("অনার্স") || normalized.includes("honour") || normalized.includes("honor")) return "honours";
  if (normalized.includes("মাস্টার্স") || normalized.includes("master")) return "masters";
  if (normalized.includes("ডিগ্রি") || normalized.includes("degree")) return "degree";
  if (normalized.includes("নন") || normalized.includes("non-major") || normalized.includes("non major")) return "nonMajor";
  if (normalized.includes("একাদশ") || normalized.includes("eleven") || normalized === "xi") return "eleven";
  if (normalized.includes("দ্বাদশ") || normalized.includes("twelve") || normalized === "xii") return "twelve";
  return "other";
}

function timeValue(value: string) {
  const [hours, minutes] = value.split(":").map(Number);
  return hours * 60 + minutes;
}

function loadLabels(period: Period, max: number, min: number) {
  return [
    ...(period.total === max ? ["সর্বোচ্চ চাপ"] : []),
    ...(period.total === min ? ["সর্বনিম্ন চাপ"] : []),
  ];
}

export default function PeriodAnalysis({ classes, teachers, scopeLabel }: { classes: ClassEntry[]; teachers: Teacher[]; scopeLabel: string }) {
  const periodMap = new Map<string, Period>();
  const teacherPeriodMap = new Map<string, Map<string, TeacherPeriod>>();

  for (const entry of classes) {
    const key = `${entry.start}-${entry.end}`;
    let period = periodMap.get(key);
    if (!period) {
      period = { key, start: entry.start, end: entry.end, total: 0, levels: emptyCounts(), entries: [] };
      periodMap.set(key, period);
    }
    const category = levelKey(entry.level);
    period.total += 1;
    period.levels[category] += 1;
    period.entries.push(entry);

    let teacherPeriods = teacherPeriodMap.get(entry.teacherId);
    if (!teacherPeriods) {
      teacherPeriods = new Map<string, TeacherPeriod>();
      teacherPeriodMap.set(entry.teacherId, teacherPeriods);
    }
    let teacherPeriod = teacherPeriods.get(key);
    if (!teacherPeriod) {
      teacherPeriod = { total: 0, levels: emptyCounts() };
      teacherPeriods.set(key, teacherPeriod);
    }
    teacherPeriod.total += 1;
    teacherPeriod.levels[category] += 1;
  }

  const periods = [...periodMap.values()].sort((a, b) => timeValue(a.start) - timeValue(b.start) || timeValue(a.end) - timeValue(b.end));
  const max = Math.max(0, ...periods.map((period) => period.total));
  const min = periods.length ? Math.min(...periods.map((period) => period.total)) : 0;
  const teachersWithClasses = new Set(classes.map((entry) => entry.teacherId)).size;

  return <section className="card period-analysis" aria-labelledby="period-analysis-title">
    <div className="card-head period-analysis-heading">
      <div><small>সাপ্তাহিক পিরিয়ড বিশ্লেষণ · {scopeLabel}</small><h2 id="period-analysis-title">কোন পিরিয়ডে ক্লাসের চাপ বেশি?</h2></div>
      <span className="period-analysis-total">মোট <strong>{number(classes.length)}</strong> ক্লাস</span>
    </div>
    <p className="muted-text period-analysis-note">একই শুরু ও শেষ সময়কে একটি পিরিয়ড ধরে পুরো সপ্তাহের ক্লাস গণনা করা হয়েছে।</p>

    <div className="period-analysis-stats">
      <div><span>মোট পিরিয়ড</span><strong>{number(periods.length)}</strong></div>
      <div><span>ক্লাস নেওয়া শিক্ষক</span><strong>{number(teachersWithClasses)}</strong></div>
      <div><span>সর্বোচ্চ চাপ</span><strong>{number(max)} <small>ক্লাস / পিরিয়ড</small></strong></div>
      <div><span>সর্বনিম্ন চাপ</span><strong>{number(min)} <small>ক্লাস / পিরিয়ড</small></strong></div>
    </div>

    {!classes.length ? <p className="period-analysis-empty">বিশ্লেষণ দেখতে আগে রুটিনে ক্লাস যোগ করুন।</p> : <>
      <div className="period-analysis-section-head"><div><h3>পিরিয়ড × স্তর · স্তম্ভচিত্র</h3><small>স্তম্ভের উচ্চতা মোট ক্লাস দেখায়; রঙে স্তরভিত্তিক ভাগ দেখা যায়।</small></div><div className="period-analysis-legend" aria-label="স্তরের রং"><span><i className="period-dot" style={{ backgroundColor: "#367eaf" }}/>অনার্স</span><span><i className="period-dot" style={{ backgroundColor: "#8365bd" }}/>মাস্টার্স</span><span><i className="period-dot" style={{ backgroundColor: "#31976d" }}/>ডিগ্রি</span><span><i className="period-dot" style={{ backgroundColor: "#d28a34" }}/>নন-মেজর</span><span><i className="period-dot" style={{ backgroundColor: "#32a2a7" }}/>একাদশ</span><span><i className="period-dot" style={{ backgroundColor: "#cb6a69" }}/>দ্বাদশ</span><span><i className="period-dot" style={{ backgroundColor: "#79899b" }}/>অন্যান্য</span></div></div>

      <div className="period-analysis-chart-scroll"><div className="period-analysis-chart" style={{ gridTemplateColumns: `repeat(${periods.length}, minmax(66px, 1fr))` }}>
        {periods.map((period) => {
          const labels = loadLabels(period, max, min);
          return <div className={`period-chart-column ${period.total === max ? "is-max" : ""} ${period.total === min ? "is-min" : ""}`} key={period.key}>
            <div className="period-chart-plot"><span className="period-chart-total">{number(period.total)}</span><div className="period-chart-stack" style={{ height: `${Math.max(8, (period.total / max) * 100)}%` }}>
              {LEVELS.filter((level) => period.levels[level.key] > 0).map((level) => <span key={level.key} title={`${level.label}: ${number(period.levels[level.key])}`} style={{ backgroundColor: level.color, flex: `${period.levels[level.key]} 1 0%` }}>{period.levels[level.key] > 1 ? number(period.levels[level.key]) : ""}</span>)}
            </div></div>
            <strong className="period-chart-time">{period.start}<small>{period.end}</small></strong>
            <span className="period-chart-index">{number(periods.indexOf(period) + 1)} নং পিরিয়ড</span>
            <div className="period-chart-tags">{labels.map((label) => <span className={label === "সর্বোচ্চ চাপ" ? "high" : "low"} key={label}>{label}</span>)}</div>
          </div>;
        })}
      </div></div>

      <div className="period-dot-infographic"><div className="period-analysis-section-head"><div><h3>বিন্দুচিত্র</h3><small>প্রতি বিন্দু একটি ক্লাস; বিন্দুর রং ক্লাসের স্তর বোঝায়।</small></div></div>
        {periods.map((period) => <div className={`period-dot-row ${period.total === max ? "is-max" : ""} ${period.total === min ? "is-min" : ""}`} key={period.key}>
          <strong>{period.start}–{period.end}</strong><span className="period-dots">{period.entries.slice(0, 40).map((entry, index) => { const level = LEVELS.find((item) => item.key === levelKey(entry.level))!; return <i key={`${entry.id}-${index}`} title={`${level.label} · ${entry.title}`} style={{ backgroundColor: level.color }}/>; })}{period.total > 40 && <small>+{number(period.total - 40)}</small>}</span><b>{number(period.total)} ক্লাস</b>
        </div>)}
      </div>

      <div className="period-teacher-matrix"><div className="period-analysis-section-head"><div><h3>শিক্ষক × পিরিয়ড</h3><small>প্রতি ঘরে মোট ক্লাস ও স্তরের সংক্ষিপ্ত হিসাব দেওয়া আছে।</small></div></div>
        <div className="period-matrix-scroll"><table><thead><tr><th>শিক্ষক</th>{periods.map((period, index) => <th key={period.key}>{number(index + 1)} নং পিরিয়ড<small>{period.start}–{period.end}</small></th>)}<th>সাপ্তাহিক মোট</th></tr></thead>
          <tbody>{teachers.map((teacher) => {
            const counts = teacherPeriodMap.get(teacher.id);
            const total = periods.reduce((sum, period) => sum + (counts?.get(period.key)?.total ?? 0), 0);
            return <tr key={teacher.id}><th>{teacher.name}</th>{periods.map((period) => {
              const cell = counts?.get(period.key);
              return <td key={period.key}>{cell ? <><strong>{number(cell.total)}</strong><small>{LEVELS.filter((level) => cell.levels[level.key] > 0).map((level) => `${level.short} ${number(cell.levels[level.key])}`).join(" · ")}</small></> : <span className="period-matrix-empty">—</span>}</td>;
            })}<td><strong>{number(total)}</strong></td></tr>;
          })}</tbody>
          <tfoot><tr><th>গ্র্যান্ড টোটাল</th>{periods.map((period) => <td key={period.key}><strong>{number(period.total)}</strong><small>{LEVELS.filter((level) => period.levels[level.key] > 0).map((level) => `${level.short} ${number(period.levels[level.key])}`).join(" · ")}</small></td>)}<td><strong>{number(classes.length)}</strong></td></tr></tfoot>
        </table></div>
      </div>
    </>}
  </section>;
}
