export default function DayProgress({ total, completed, running }: { total: number; completed: number; running: number }) {
  const percent = total ? Math.round((completed / total) * 100) : 0;
  const remaining = Math.max(0, total - completed - running);

  return <section className="card day-progress-card" aria-labelledby="day-progress-title">
    <div className="day-progress-heading">
      <div><small>আজকের অগ্রগতি</small><h2 id="day-progress-title">ক্লাস সম্পন্ন</h2></div>
      <strong>{new Intl.NumberFormat("bn-BD").format(percent)}%</strong>
    </div>
    <progress className="day-progress-bar" value={percent} max={100} aria-label={`আজকের ${total}টি ক্লাসের মধ্যে ${completed}টি সম্পন্ন`}>{percent}%</progress>
    <div className="day-progress-summary">
      <span>সম্পন্ন <b>{new Intl.NumberFormat("bn-BD").format(completed)} / {new Intl.NumberFormat("bn-BD").format(total)}</b></span>
      <span>{new Intl.NumberFormat("bn-BD").format(running)} চলছে · {new Intl.NumberFormat("bn-BD").format(remaining)} বাকি</span>
    </div>
  </section>;
}
