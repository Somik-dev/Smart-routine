import SearchableSelect from "./searchable-select";
import type { Teacher } from "@/lib/models";
import type { Department } from "@/lib/store/api";

export default function TeacherProfileFields({ teacher, departments = [] }: { teacher?: Teacher; departments?: Department[] }) {
  return <>
    <label>শিক্ষকের নাম *<input name="name" minLength={2} defaultValue={teacher?.name} required/></label>
    <div className="form-row"><label>পদবী *<input name="designation" defaultValue={teacher?.designation} required/></label><label>বিভাগ *<SearchableSelect name="department" defaultValue={teacher?.department ?? ""} required><option value="">বিভাগ বাছুন</option>{departments.map((department) => <option key={department.id} value={department.name}>{department.name}</option>)}</SearchableSelect></label></div>
    <div className="form-row"><label>শিক্ষক কোড<input name="code" defaultValue={teacher?.code} placeholder="যেমন: ENG-01"/></label><label>ব্যাচ<input name="batch" defaultValue={teacher?.batch}/></label><label>PDS নম্বর<input name="pds" defaultValue={teacher?.pds}/></label></div>
    <div className="form-row"><label>ফোন<input name="phone" defaultValue={teacher?.phone}/></label><label>জেলা<input name="district" defaultValue={teacher?.district} placeholder="জেলার নাম"/></label></div>
    <div className="form-row"><label>চাকরিতে যোগদানের তারিখ<input name="joiningDate" type="date" defaultValue={teacher?.joiningDate}/></label><label>বর্তমান পদায়ন<input name="postingInfo" defaultValue={teacher?.postingInfo} placeholder="পদ / কর্মস্থলের তথ্য"/></label></div>
    <div className="form-row"><label>কর্মস্থলের অবস্থা<SearchableSelect name="employmentStatus" defaultValue={teacher?.employmentStatus ?? "active"}><option value="active">কর্মরত</option><option value="leave">ছুটিতে</option><option value="newly_joined">নবযোগদান</option></SearchableSelect></label><label>ছবির URL<input name="imageUrl" type="url" defaultValue={teacher?.imageUrl}/></label></div>
    <div className="form-row"><label>ছুটির শুরু<input name="leaveFrom" type="date" defaultValue={teacher?.leaveFrom}/></label><label>ছুটির শেষ<input name="leaveTo" type="date" defaultValue={teacher?.leaveTo}/></label></div>
    <label>ছুটির কারণ<input name="leaveReason" maxLength={400} defaultValue={teacher?.leaveReason}/></label>
    <div className="form-row"><label>জন্ম তারিখ<input name="birthDate" type="date" defaultValue={teacher?.birthDate}/></label><label>PRL তারিখ<input name="prlDate" type="date" defaultValue={teacher?.prlDate}/></label></div>
  </>;
}
