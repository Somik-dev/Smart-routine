export const DAYS = ["রবিবার", "সোমবার", "মঙ্গলবার", "বুধবার", "বৃহস্পতিবার", "শুক্রবার", "শনিবার"] as const;
export const LEVELS = ["অনার্স", "মাস্টার্স", "ডিগ্রি", "নন-মেজর", "একাদশ", "দ্বাদশ"] as const;
export const ACADEMIC_YEARS = ["একাদশ", "দ্বাদশ", "১ম বর্ষ", "২য় বর্ষ", "৩য় বর্ষ", "৪র্থ বর্ষ", "১ম পর্ব", "শেষ বর্ষ"] as const;
export const programLevelLabel = (level: string) => level === "একাদশ" ? "HSC · একাদশ" : level === "দ্বাদশ" ? "HSC · দ্বাদশ" : level;

export type Teacher = {
  id: string;
  name: string;
  designation: string;
  department: string;
  code?: string;
  batch?: string;
  district?: string;
  joiningDate?: string;
  postingInfo?: string;
  employmentStatus?: "active" | "leave" | "newly_joined";
  leaveFrom?: string;
  leaveTo?: string;
  leaveReason?: string;
  pds?: string;
  email?: string;
  phone?: string;
  imageUrl?: string;
  birthDate?: string;
  prlDate?: string;
  activated?: boolean;
};

export type ClassEntry = {
  id: string;
  day: number;
  start: string;
  end: string;
  title: string;
  level: string;
  batch: string;
  academicSession?: string;
  courseId?: string;
  programType?: "honours" | "degree_pass" | "masters";
  program?: string;
  year?: string;
  section?: string;
  room: string;
  teacherId: string;
  type: "theory" | "lab" | "practical";
};

export function minutes(time: string) {
  const [hour, minute] = time.split(":").map(Number);
  return hour * 60 + minute;
}

export function clashes(a: ClassEntry, b: ClassEntry) {
  const sameTeacher = a.teacherId === b.teacherId;
  const sameRoom = a.room.trim().toLocaleLowerCase() === b.room.trim().toLocaleLowerCase();
  const aSection = String(a.section ?? "").trim().toLocaleLowerCase();
  const bSection = String(b.section ?? "").trim().toLocaleLowerCase();
  const sameSection = aSection === bSection || aSection === "সকল" || bSection === "সকল";
  const sameCohort = a.level === b.level && a.batch.trim().toLocaleLowerCase() === b.batch.trim().toLocaleLowerCase() && a.academicSession === b.academicSession && a.year === b.year && sameSection;
  return a.day === b.day && minutes(a.start) < minutes(b.end) && minutes(b.start) < minutes(a.end) &&
    (sameTeacher || sameRoom || sameCohort);
}

export function bangladeshNow(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Dhaka", weekday: "short", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }).formatToParts(date);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "0";
  const day = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(get("weekday"));
  const clockParts = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Dhaka", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h12" }).formatToParts(date);
  const clockValue = (type: string) => clockParts.find((part) => part.type === type)?.value ?? "00";
  const banglaDigits = (value: string) => value.replace(/\d/g, (digit) => "০১২৩৪৫৬৭৮৯"[Number(digit)]);
  const hour24 = Number(get("hour"));
  const period = hour24 < 4 || hour24 >= 19 ? "রাত" : hour24 < 12 ? "সকাল" : hour24 < 16 ? "দুপুর" : "বিকেল";
  const clock12 = `${banglaDigits(clockValue("hour"))}:${banglaDigits(clockValue("minute"))}:${banglaDigits(clockValue("second"))} ${period}`;
  return { day, minute: Number(get("hour")) * 60 + Number(get("minute")), clock: `${get("hour")}:${get("minute")}:${get("second")}`, clock12 };
}

export function bangladeshDate(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Dhaka", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(date);
  const get = (type: string) => Number(parts.find((part) => part.type === type)?.value);
  return { year: get("year"), month: get("month"), day: get("day") };
}

export function ageYears(birthDate: string, now = new Date()) {
  const [year, month, day] = birthDate.split("-").map(Number);
  const today = bangladeshDate(now);
  return today.year - year - (today.month < month || (today.month === month && today.day < day) ? 1 : 0);
}

export function daysUntil(date: string, now = new Date()) {
  const [year, month, day] = date.split("-").map(Number);
  const today = bangladeshDate(now);
  return Math.round((Date.UTC(year, month - 1, day) - Date.UTC(today.year, today.month - 1, today.day)) / 86400000);
}

export function serviceDuration(joiningDate: string, now = new Date()) {
  const [year, month, day] = joiningDate.split("-").map(Number);
  if (!Number.isInteger(year) || year < 1 || !Number.isInteger(month) || month < 1 || month > 12 || !Number.isInteger(day) || day < 1 || day > new Date(Date.UTC(year, month, 0)).getUTCDate()) return null;
  const today = bangladeshDate(now);
  let totalMonths = (today.year - year) * 12 + today.month - month;
  if (today.day < day) totalMonths -= 1;
  if (totalMonths < 0) return null;
  return { years: Math.floor(totalMonths / 12), months: totalMonths % 12 };
}
