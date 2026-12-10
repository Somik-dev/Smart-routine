"use client";

import SearchableSelect from "./searchable-select";

import { useEffect, useRef, useState } from "react";
import { ACADEMIC_YEARS, LEVELS, programLevelLabel } from "@/lib/models";

const isHscYear = (year: string) => year === "একাদশ" || year === "দ্বাদশ";
const defaultYear = (level: string) => level === "মাস্টার্স" ? "১ম পর্ব" : level === "একাদশ" ? "একাদশ" : level === "দ্বাদশ" ? "দ্বাদশ" : "১ম বর্ষ";

export default function RoutineLevelFields({ defaultLevel = "অনার্স", defaultAcademicYear = "", hscOnly = false }: { defaultLevel?: string; defaultAcademicYear?: string; hscOnly?: boolean }) {
  const initialYear = defaultLevel === "একাদশ" || defaultLevel === "দ্বাদশ" ? defaultLevel : defaultAcademicYear || defaultYear(defaultLevel);
  const [level, setLevel] = useState(defaultLevel);
  const [academicYear, setAcademicYear] = useState(initialYear);
  const levelSelectRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const form = levelSelectRef.current?.form;
    if (!form) return;
    const resetFields = () => {
      setLevel(defaultLevel);
      setAcademicYear(initialYear);
    };
    form.addEventListener("reset", resetFields);
    return () => form.removeEventListener("reset", resetFields);
  }, [defaultLevel, initialYear]);

  function changeLevel(nextLevel: string) {
    setLevel(nextLevel);
    if (nextLevel === "একাদশ" || nextLevel === "দ্বাদশ") setAcademicYear(nextLevel);
    else if (isHscYear(academicYear)) setAcademicYear(defaultYear(nextLevel));
  }

  const availableLevels = hscOnly ? LEVELS.filter((item) => item === "একাদশ" || item === "দ্বাদশ") : LEVELS;
  return <>
    <label>স্তর *<SearchableSelect ref={levelSelectRef} name="level" value={level} onChange={(event) => changeLevel(event.target.value)}>{availableLevels.map((item) => <option key={item} value={item}>{programLevelLabel(item)}</option>)}</SearchableSelect></label>
    <label>বর্ষ *{level === "একাদশ" || level === "দ্বাদশ"
      ? <><input value={`${level} · HSC`} readOnly aria-label="HSC বর্ষ"/><input type="hidden" name="year" value={level}/></>
      : <SearchableSelect name="year" value={academicYear} onChange={(event) => setAcademicYear(event.target.value)} required>{ACADEMIC_YEARS.map((item) => <option key={item} value={item}>{item}</option>)}</SearchableSelect>}
    </label>
  </>;
}
