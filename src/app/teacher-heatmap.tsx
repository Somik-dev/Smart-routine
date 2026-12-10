import { DAYS, type ClassEntry, type Teacher } from "@/lib/models";

export default function TeacherHeatmap({ classes, teachers }: { classes: ClassEntry[]; teachers: Teacher[] }) {
  const counts = teachers.map((teacher) => classes.filter((entry) => entry.teacherId === teacher.id).length);
  const average = counts.length ? counts.reduce((sum, value) => sum + value, 0) / counts.length : 0;
  const deviation = counts.length ? Math.sqrt(counts.reduce((sum, value) => sum + (value - average) ** 2, 0) / counts.length) : 0;
  const balance = average ? Math.max(0, Math.round((1 - deviation / average) * 100)) : 0;
  const max = Math.max(1, ...teachers.flatMap((teacher) => DAYS.map((_, day) => classes.filter((entry) => entry.teacherId === teacher.id && entry.day === day).length)));
  return <section className="card teacher-heatmap"><div className="card-head"><div><small>শিক্ষক × দিন</small><h2>কাজের চাপের হিটম্যাপ</h2></div><span className="balance-index">ভারসাম্য সূচক <strong>{new Intl.NumberFormat("bn-BD").format(balance)}%</strong></span></div><p className="muted-text">প্রতি শিক্ষকের সাপ্তাহিক ক্লাসসংখ্যার পার্থক্য থেকে সূচকটি হিসাব করা হয়েছে। ১০০% মানে সমান ক্লাস।</p>{teachers.length ? <div className="heatmap-scroll"><table><thead><tr><th>শিক্ষক</th>{DAYS.map((day) => <th key={day}>{day}</th>)}<th>মোট</th></tr></thead><tbody>{teachers.map((teacher) => <tr key={teacher.id}><th>{teacher.name}</th>{DAYS.map((_, day) => { const count = classes.filter((entry) => entry.teacherId === teacher.id && entry.day === day).length; return <td key={day}><span style={{ backgroundColor: `rgba(49,92,219,${count ? .13 + count / max * .75 : .04})` }}>{new Intl.NumberFormat("bn-BD").format(count)}</span></td>; })}<td><strong>{new Intl.NumberFormat("bn-BD").format(classes.filter((entry) => entry.teacherId === teacher.id).length)}</strong></td></tr>)}</tbody></table></div> : <p className="muted-text">শিক্ষক ও ক্লাস যোগ করলে এখানে হিটম্যাপ দেখা যাবে।</p>}</section>;
}
