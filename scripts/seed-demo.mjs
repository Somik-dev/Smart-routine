import { MongoClient } from "mongodb";

if (!process.env.MONGODB_URI || !process.env.MONGODB_DB) throw new Error("Set MONGODB_URI and MONGODB_DB");
const client = new MongoClient(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 10000 });
const database = client.db(process.env.MONGODB_DB);
const label = "[ডেমো] ";
const yearOptions = ["একাদশ", "দ্বাদশ", "১ম বর্ষ", "২য় বর্ষ", "৩য় বর্ষ", "৪র্থ বর্ষ", "১ম পর্ব", "শেষ বর্ষ"];
const yearFromBatch = (batch) => yearOptions.find((year) => batch.includes(year)) ?? "১ম বর্ষ";

async function upsert(collection, key, data) {
  await database.collection(collection).updateOne({ demoKey: key }, { $set: { ...data, demoKey: key, isDemo: true } }, { upsert: true });
  return (await database.collection(collection).findOne({ demoKey: key }))._id.toString();
}

try {
  await client.connect();
  const teachers = [
    { key: "t1", name: "মো. আরিফুল ইসলাম", designation: "সহকারী অধ্যাপক", department: "গণিত", batch: "৩৫তম বিসিএস", birthDate: "1981-02-11", prlDate: "2040-02-10" },
    { key: "t2", name: "সাবিনা ইয়াসমিন", designation: "প্রভাষক", department: "ইংরেজি", batch: "৩৮তম বিসিএস", birthDate: "1984-06-19", prlDate: "2043-06-18" },
    { key: "t3", name: "মাহমুদুল হাসান", designation: "সহকারী অধ্যাপক", department: "পদার্থবিজ্ঞান", batch: "৩৬তম বিসিএস", birthDate: "1982-09-04", prlDate: "2041-09-03" },
    { key: "t4", name: "নাজমা আক্তার", designation: "প্রভাষক", department: "বাংলা", batch: "৪০তম বিসিএস", birthDate: "1987-04-15", prlDate: "2046-04-14" },
    { key: "t5", name: "রেজাউল করিম", designation: "সহকারী অধ্যাপক", department: "হিসাববিজ্ঞান", batch: "৩৪তম বিসিএস", birthDate: "1980-12-02", prlDate: "2039-12-01" },
    { key: "t6", name: "ফারহানা রহমান", designation: "প্রভাষক", department: "রাষ্ট্রবিজ্ঞান", batch: "৪১তম বিসিএস", birthDate: "1988-10-20", prlDate: "2047-10-19" },
  ];
  const teacherIds = {};
  for (const teacher of teachers) teacherIds[teacher.key] = await upsert("teachers", teacher.key, { name: label + teacher.name, designation: teacher.designation, department: teacher.department, batch: teacher.batch, pds: `DEMO-${teacher.key.toUpperCase()}`, email: `${teacher.key}@example.invalid`, phone: "", imageUrl: "", birthDate: teacher.birthDate, prlDate: teacher.prlDate });

  const classes = [
    [0,"09:00","10:00","উচ্চতর গণিত","অনার্স","অনার্স ১ম বর্ষ","১০১","t1","theory"],
    [0,"10:00","11:00","ইংরেজি সাহিত্য","মাস্টার্স","মাস্টার্স শেষ বর্ষ","১০২","t2","theory"],
    [0,"11:00","12:00","পদার্থবিজ্ঞান ল্যাব","অনার্স","অনার্স ১ম বর্ষ","ল্যাব-১","t3","lab"],
    [0,"12:00","13:00","বাংলা প্রথম পত্র","একাদশ","একাদশ বিজ্ঞান","১০৪","t4","theory"],
    [1,"09:00","10:00","ইংরেজি ভাষা","ডিগ্রি","ডিগ্রি ১ম বর্ষ","১০২","t2","theory"],
    [1,"10:00","11:00","ক্যালকুলাস","অনার্স","অনার্স ১ম বর্ষ","১০১","t1","theory"],
    [1,"11:00","12:00","হিসাববিজ্ঞান","দ্বাদশ","দ্বাদশ ব্যবসায় শিক্ষা","২০১","t5","theory"],
    [1,"12:00","13:00","রাষ্ট্রবিজ্ঞান","নন-মেজর","নন-মেজর ১ম বর্ষ","২০২","t6","theory"],
    [2,"09:00","10:00","ব্যবহারিক পদার্থবিদ্যা","অনার্স","অনার্স ১ম বর্ষ","ল্যাব-১","t3","practical"],
    [2,"10:00","11:00","বাংলা সাহিত্য","অনার্স","অনার্স ২য় বর্ষ","১০৪","t4","theory"],
    [2,"11:00","12:00","ইংরেজি ব্যাকরণ","মাস্টার্স","মাস্টার্স শেষ বর্ষ","১০২","t2","theory"],
    [2,"12:00","13:00","উচ্চতর গণিত","একাদশ","একাদশ বিজ্ঞান","১০১","t1","theory"],
    [3,"09:00","10:00","বীজগণিত","অনার্স","অনার্স ১ম বর্ষ","১০১","t1","theory"],
    [3,"10:00","11:00","পদার্থবিজ্ঞান ল্যাব","অনার্স","অনার্স ১ম বর্ষ","ল্যাব-১","t3","lab"],
    [3,"11:00","12:00","ব্যবসায় সংগঠন","ডিগ্রি","ডিগ্রি ১ম বর্ষ","২০১","t5","theory"],
    [3,"12:00","13:00","পৌরনীতি","দ্বাদশ","দ্বাদশ মানবিক","২০২","t6","theory"],
    [4,"09:00","10:00","বাংলা দ্বিতীয় পত্র","একাদশ","একাদশ বিজ্ঞান","১০৪","t4","theory"],
    [4,"10:00","11:00","সাধারণ ইংরেজি","নন-মেজর","নন-মেজর ১ম বর্ষ","১০২","t2","theory"],
    [4,"11:00","12:00","ত্রিকোণমিতি","একাদশ","একাদশ বিজ্ঞান","১০১","t1","theory"],
    [4,"12:00","13:00","প্র্যাকটিক্যাল পরীক্ষা","অনার্স","অনার্স ১ম বর্ষ","ল্যাব-১","t3","practical"],
  ];
  const classIds = {};
  for (const [index, row] of classes.entries()) {
    const [day,start,end,title,level,batch,room,teacher,type] = row;
    classIds[index] = await upsert("classes", `class-${index}`, { day,start,end,title:label+title,level,batch,academicSession:"2022-2023",year:yearFromBatch(batch),section:"A",room,teacherId:teacherIds[teacher],type });
  }

  const students = [
    ["s1","শিক্ষার্থী ১","গণিত","অনার্স ১ম বর্ষ"], ["s2","শিক্ষার্থী ২","গণিত","অনার্স ১ম বর্ষ"], ["s3","শিক্ষার্থী ৩","গণিত","অনার্স ১ম বর্ষ"], ["s4","শিক্ষার্থী ৪","গণিত","অনার্স ১ম বর্ষ"],
    ["s5","শিক্ষার্থী ৫","ইংরেজি","ডিগ্রি ১ম বর্ষ"], ["s6","শিক্ষার্থী ৬","ইংরেজি","ডিগ্রি ১ম বর্ষ"], ["s7","শিক্ষার্থী ৭","গণিত","একাদশ বিজ্ঞান"], ["s8","শিক্ষার্থী ৮","গণিত","একাদশ বিজ্ঞান"],
  ];
  const studentIds = {};
  for (const [index,[key,name,department,batch]] of students.entries()) {
    const honours = batch.includes("অনার্স");
    const program = honours ? "Honours" : "B.A.";
    const year = batch.includes("২য়") ? "২য় বর্ষ" : batch.includes("৩য়") ? "৩য় বর্ষ" : "১ম বর্ষ";
    studentIds[key] = await upsert("students", key, { name:label+name,email:"",userId:null,department,batch,roll:String(101+index),programType:honours?"honours":"degree_pass",program,subject:honours?department:program,year,academicSession:"2022-2023",section:"A",registrationNumber:`DEMO-${key.toUpperCase()}`,isDemo:true });
  }
  const assignments = [
    ["a1",0,"গণিত অনুশীলনী","প্রথম অধ্যায়ের ১–১০ নম্বর প্রশ্নের সমাধান লিখুন।"],
    ["a2",2,"ল্যাব রিপোর্ট","পরীক্ষার পর্যবেক্ষণ ও ফলাফল জমা দিন।"],
    ["a3",5,"ক্যালকুলাস সমস্যা","নির্ধারিত পাঁচটি সমস্যা সমাধান করুন।"],
  ];
  const today = new Date(); const due = new Date(today.getTime()+14*86400000).toISOString().slice(0,10);
  const assignmentIds = {};
  for (const [key,index,title,description] of assignments) assignmentIds[key] = await upsert("assignments",key,{classId:classIds[index],title:label+title,description,dueDate:due,createdBy:"demo",createdAt:today});
  await upsert("submissions","sub1",{assignmentId:assignmentIds.a1,studentId:studentIds.s1,text:"[ডেমো] সমাধানের নমুনা জমা।",submittedAt:today});
  await upsert("submissions","sub2",{assignmentId:assignmentIds.a1,studentId:studentIds.s2,text:"[ডেমো] গণিত অনুশীলনী সম্পন্ন।",submittedAt:today});
  const examDate = new Date(today.getTime()+7*86400000).toISOString().slice(0,10);
  await upsert("exams","exam1",{title:label+"গণিত প্রথম ইনকোর্স",department:"গণিত",level:"অনার্স",batch:"অনার্স ১ম বর্ষ",date:examDate,start:"10:00",end:"11:00",room:"১০১",createdAt:today});
  await upsert("exams","exam2",{title:label+"ইংরেজি প্রথম ইনকোর্স",department:"ইংরেজি",level:"ডিগ্রি",batch:"ডিগ্রি ১ম বর্ষ",date:examDate,start:"12:00",end:"13:00",room:"১০২",createdAt:today});
  for (const [index,key,present] of [[0,"s1",true],[1,"s2",true],[2,"s3",false],[3,"s4",true]]) await upsert("attendance",`attendance-${index}`,{classId:classIds[0],studentId:studentIds[key],date:new Date(today.getTime()-3*86400000).toISOString().slice(0,10),present,markedBy:"demo",updatedAt:today});
  await upsert("teacher_presence","presence1",{userId:teacherIds.t1,date:today.toISOString().slice(0,10),present:true,updatedAt:today});
  await upsert("teacher_presence","presence2",{userId:teacherIds.t2,date:today.toISOString().slice(0,10),present:true,updatedAt:today});
  await upsert("teacher_class_presence","class-presence1",{classId:classIds[0],date:new Date(today.getTime()-3*86400000).toISOString().slice(0,10),present:true,markedBy:"demo",updatedAt:today});
  await upsert("teacher_class_presence","class-presence2",{classId:classIds[2],date:new Date(today.getTime()-3*86400000).toISOString().slice(0,10),present:true,markedBy:"demo",updatedAt:today});
  await upsert("teacher_class_presence","class-presence3",{classId:classIds[4],date:new Date(today.getTime()-2*86400000).toISOString().slice(0,10),present:false,markedBy:"demo",updatedAt:today});
  await upsert("announcements","notice1",{title:label+"সাপ্তাহিক রুটিন প্রকাশ",body:"নমুনা সাপ্তাহিক ক্লাস রুটিন ওয়েবসাইটে দেখা যাচ্ছে। বাস্তব রুটিন যোগ হলে এই ঘোষণাটি বদলে দিন।",category:"ক্লাস",pinned:true,createdAt:today});
  await upsert("announcements","notice2",{title:label+"ইনকোর্স পরীক্ষার প্রস্তুতি",body:"ইনকোর্স পরীক্ষার নমুনা রুটিন পরীক্ষা পেজে দেওয়া হয়েছে।",category:"পরীক্ষা",pinned:false,createdAt:new Date(today.getTime()-86400000)});
  await upsert("announcements","notice3",{title:label+"শিক্ষার্থী উপস্থিতি",body:"শিক্ষার্থী ও শিক্ষক account তৈরি করে ব্যাচ নির্ধারণের পর উপস্থিতি নেওয়া যাবে।",category:"সাধারণ",pinned:false,createdAt:new Date(today.getTime()-2*86400000)});
  console.log("Demo data ready: 6 teachers, 20 classes, 8 students, 3 assignments, 2 exams, 3 announcements, attendance and presence records.");
} finally { await client.close(); }
