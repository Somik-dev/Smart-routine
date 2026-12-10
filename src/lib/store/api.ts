import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react";
import type { ClassEntry, Teacher } from "@/lib/models";

export type RoutineData = {
  teachers: Teacher[];
  classes: ClassEntry[];
  role: string;
  department?: string;
  batch?: string;
  teacherId?: string;
  canActivateAdmin?: boolean;
  publicStats?: { teachers: number; classes: number; today: number; hasDemo: boolean };
  todayClasses?: (ClassEntry & { teacherName: string })[];
  todayClassesLimit?: number;
  user: { name: string; email: string } | null;
};

export type Announcement = { id: string; title: string; body: string; category: string; pinned: boolean; department?: string; createdAt: string; isDemo?: boolean };
export type AcademicProgressStatus = "planned" | "in_progress" | "completed";
export type AcademicProgressTopic = { id: string; courseKey: string; department: string; teacherId: string; teacherName: string; course: string; level: string; batch: string; academicSession: string; year: string; section: string; topic: string; status: AcademicProgressStatus; completedAt?: string | null };
export type TeacherClassStatus = { id: string; classId: string; date: string; status: "scheduled" | "in_progress" | "completed" | "cancelled"; roomOverride?: string; reason?: string; startedAt?: string; completedAt?: string; updatedAt?: string };
export type TeacherDashboardAlert = { id: string; title: string; body: string; createdAt: string };
export type TeacherLiveClass = { id: string; title: string; teacherName: string; room: string; start: string; end: string; startedAt?: string };
export type TeacherDashboardData = { classSessions: TeacherClassStatus[]; alerts: TeacherDashboardAlert[]; liveClasses?: TeacherLiveClass[] };
export type DepartmentDashboardSummary = {
  upcoming: { totalCount: number; exams: { id: string; title: string; date: string; start: string; end: string; room: string; batch: string }[] };
  incompleteResults: { examCount: number; missingStudentCount: number; exams: { id: string; title: string; date: string; studentCount: number; recordedCount: number; missingCount: number }[] };
};
export type OperationsStudent = { id: string; name: string; email: string; batch: string };
export type Assignment = { id: string; classId: string; title: string; description: string; dueDate: string };
export type ExamRecord = { id: string; title: string; department?: string; level: string; batch: string; courseId?: string; courseCode?: string; courseName?: string; routineGroupId?: string; programType?: string; program?: string; academicSession?: string; year?: string; section?: string; totalMarks?: number; passMarks?: number; resultsPublishedAt?: string; date: string; start: string; end: string; room: string };
export type PublicExamRoutineEntry = Pick<ExamRecord, "id" | "title" | "department" | "level" | "batch" | "program" | "academicSession" | "year" | "section" | "date" | "start" | "end" | "room" | "courseCode" | "courseName" | "routineGroupId">;
export type PublicClassRoutine = { classes: ClassEntry[]; teachers: { id: string; name: string }[] };
export type Department = { id: string; name: string };
export type DepartmentCourse = { id: string; programType: "honours" | "degree_pass" | "masters"; program: string; level: string; year: string; name: string; courseCode?: string };
export type AcademicSession = { id: string; session: string };
export type DepartmentCatalog = { courses: DepartmentCourse[]; sessions: AcademicSession[] };
export type PublicCourseDirectory = { departments: (Department & { courses: DepartmentCourse[] })[] };
export type ExamResultsPage = {
  exam: { id: string; title: string; department: string; level: string; batch: string; programType: string; program: string; academicSession: string; year: string; section: string; totalMarks: number; passMarks: number };
  students: { id: string; name: string; roll: string; registrationNumber: string; marksObtained: number | null; status: "present" | "absent" | null }[];
  totalCount: number;
  entryCount: number;
  publishedAt: string | null;
  nextCursor: string | null;
};
export type SubmissionRecord = { id: string; assignmentId: string; studentId: string; text: string; submittedAt: string };
export type TeacherPresence = { id: string; teacherId: string; teacherName: string; department?: string; date: string; present: boolean; source?: "routine" | "manual"; classId?: string; classTitle?: string; classStart?: string; classEnd?: string; room?: string; classStatus?: "in_progress" | "completed" | "cancelled"; checkedInAt?: string; classEndedAt?: string; markedByRole?: "teacher" | "department_head" | "admin" };
export type ClassPresence = { id: string; classId: string; date: string; present: boolean };
export type OperationsPageKey = "assignments" | "exams" | "presence" | "classPresence" | "students";
export type OperationsData = {
  assignments: Assignment[];
  exams: ExamRecord[];
  submissions: SubmissionRecord[];
  submissionCounts: Record<string, number>;
  students: OperationsStudent[];
  presence: TeacherPresence[];
  classPresence: ClassPresence[];
  pageInfo: Record<OperationsPageKey, string | null>;
  totals: { assignments: number; exams: number; upcomingExams: number; submissions: number; presence: number; classPresence: number };
};
export type OperationsQueryArgs = { classId?: string; monitorClassId?: string; month?: string; date?: string; cursors?: Partial<Record<OperationsPageKey, string>> };
export type DepartmentHead = { id: string; name: string; email: string; department: string; teacherId?: string; teacherName?: string; activated: boolean };
export type AdminRecordsPage = { records: (ClassEntry | Teacher)[]; totalCount: number; page: number; pageSize: number };
export type AdminRecordsQuery = { kind: "teachers" | "classes"; page?: number; limit?: number; q?: string; department?: string; day?: string; level?: string };
export type StudentRecord = { id: string; name: string; department: string; batch: string; roll: string; programType: string; program: string; subject: string; year: string; academicSession: string; section: string; registrationNumber: string; isDemo: boolean };
export type StudentPage = { students: StudentRecord[]; nextCursor: string | null; totalCount: number };
export type StudentQueryArgs = { cursor?: string; q?: string; academicSession?: string; programType?: string; program?: string; year?: string; section?: string };
export type StudentLookupChallenge = { prompt: string; token: string };
export type StudentLookupInput = { programType: "honours" | "degree_pass" | "masters"; academicSession: string; roll: string; registrationNumber: string; challengeToken: string; challengeAnswer: string };
export type StudentLookupResult = {
  complaintToken: string;
  student: { name: string; department: string; batch: string; roll: string; programType: string; program: string; subject: string; year: string; academicSession: string; section: string; registrationNumber: string; isDemo: boolean };
  classes: { day: number; start: string; end: string; title: string; room: string; roomOverride?: string; status?: "scheduled" | "in_progress" | "completed" | "cancelled"; type: string; teacherName: string; teacherDesignation: string }[];
  departmentClasses: { day: number; start: string; end: string; title: string; batch: string; year: string; section: string; room: string; teacherName: string }[];
  exams: { title: string; date: string; start: string; end: string; room: string }[];
  examResults: { examId: string; title: string; date: string; marksObtained: number; totalMarks: number; passMarks: number; status: "present" | "absent" }[];
  assignments: { id: string; classId: string; title: string; description: string; dueDate: string; teacherName: string }[];
};
export type ImportRowError = { rowNumber: number; message: string };
export type ApiResult = { ok?: boolean; id?: string; activationCode?: string; role?: string; imported?: number; errors?: ImportRowError[]; setupCodes?: { name: string; code: string }[] };

function withPin(pin?: string) {
  return pin ? { "x-edit-pin": pin } : undefined;
}

export const routineApi = createApi({
  reducerPath: "routineApi",
  baseQuery: fetchBaseQuery({ baseUrl: "/api" }),
  tagTypes: ["AppData", "Announcements", "Operations", "PublicExamRoutine", "PublicClassRoutine", "Departments", "DepartmentHeads", "DepartmentCatalog", "PublicCourseDirectory", "Students", "ExamResults", "AcademicProgress", "TeacherDashboard", "DepartmentDashboard"],
  endpoints: (build) => ({
    getAppData: build.query<RoutineData, string>({ query: (view) => ({ url: "/data", params: { view } }), providesTags: ["AppData"] }),
    getAdminRecords: build.query<AdminRecordsPage, AdminRecordsQuery>({ query: ({ kind, ...params }) => ({ url: "/admin-records", params: { kind, ...params } }), providesTags: ["AppData"] }),
    getDepartments: build.query<Department[], void>({ query: () => "/departments", providesTags: ["Departments"] }),
    getDepartmentCatalog: build.query<DepartmentCatalog, void>({ query: () => "/department-catalog", providesTags: ["DepartmentCatalog"] }),
    getPublicCourseDirectory: build.query<PublicCourseDirectory, void>({ query: () => "/public-course-directory", providesTags: ["PublicCourseDirectory"] }),
    saveDepartmentCatalogItem: build.mutation<ApiResult, { kind: "course" | "session"; id?: string; data: object }>({ query: ({ id, ...body }) => ({ url: "/department-catalog", method: id ? "PATCH" : "POST", body: id ? { ...body, id } : body }), invalidatesTags: ["DepartmentCatalog", "PublicCourseDirectory", "AppData", "Operations", "PublicClassRoutine", "PublicExamRoutine"] }),
    deleteDepartmentCatalogItem: build.mutation<ApiResult, { kind: "course" | "session"; id: string }>({ query: (body) => ({ url: "/department-catalog", method: "DELETE", body }), invalidatesTags: ["DepartmentCatalog", "PublicCourseDirectory", "AppData", "Operations", "PublicClassRoutine", "PublicExamRoutine"] }),
    createDepartment: build.mutation<Department, { name: string; pin: string }>({
      query: ({ pin, ...body }) => ({ url: "/departments", method: "POST", headers: withPin(pin), body }),
      invalidatesTags: ["Departments"],
    }),
    updateDepartment: build.mutation<Department, { id: string; name: string; pin: string }>({
      query: ({ pin, ...body }) => ({ url: "/departments", method: "PATCH", headers: withPin(pin), body }),
      invalidatesTags: ["Departments", "AppData", "DepartmentHeads", "Students", "Operations", "Announcements", "PublicExamRoutine", "PublicClassRoutine"],
    }),
    deleteDepartment: build.mutation<ApiResult, { id: string; pin: string }>({
      query: ({ pin, ...body }) => ({ url: "/departments", method: "DELETE", headers: withPin(pin), body }),
      invalidatesTags: ["Departments"],
    }),
    getPublicClassRoutine: build.query<PublicClassRoutine, void>({ query: () => "/class-routine", providesTags: ["PublicClassRoutine"] }),
    createRoutineRecord: build.mutation<ApiResult, { kind: "teacher" | "class"; data: object; pin?: string }>({
      query: ({ pin, ...body }) => ({ url: "/data", method: "POST", headers: withPin(pin), body }),
      invalidatesTags: ["AppData", "PublicClassRoutine"],
    }),
    updateRoutineRecord: build.mutation<ApiResult, { kind: "teacher" | "class"; id: string; data: object; pin?: string }>({
      query: ({ pin, ...body }) => ({ url: "/data", method: "PATCH", headers: withPin(pin), body }),
      invalidatesTags: ["AppData", "PublicClassRoutine"],
    }),
    deleteRoutineRecord: build.mutation<ApiResult, { kind: "teacher" | "class"; id: string; pin?: string }>({
      query: ({ pin, ...body }) => ({ url: "/data", method: "DELETE", headers: withPin(pin), body }),
      invalidatesTags: ["AppData", "PublicClassRoutine"],
    }),
    rotateTeacherSetupCode: build.mutation<ApiResult, { id: string; pin: string }>({
      query: ({ id, pin }) => ({ url: "/data", method: "PATCH", headers: withPin(pin), body: { kind: "teacher-code", id } }),
      invalidatesTags: ["AppData"],
    }),
    getAnnouncements: build.query<Announcement[], void>({ query: () => "/announcements", providesTags: ["Announcements"] }),
    getPublicExamRoutine: build.query<PublicExamRoutineEntry[], void>({ query: () => "/exam-routine", providesTags: ["PublicExamRoutine"] }),
    saveAnnouncement: build.mutation<ApiResult, { id?: string; data: Omit<Announcement, "id" | "createdAt" | "isDemo">; pin: string }>({
      query: ({ id, data, pin }) => ({ url: "/announcements", method: id ? "PATCH" : "POST", headers: withPin(pin), body: id ? { id, data } : data }),
      invalidatesTags: ["Announcements"],
    }),
    deleteAnnouncement: build.mutation<ApiResult, { id: string; pin: string }>({
      query: ({ id, pin }) => ({ url: "/announcements", method: "DELETE", headers: withPin(pin), body: { id } }),
      invalidatesTags: ["Announcements"],
    }),
    getOperations: build.query<OperationsData, OperationsQueryArgs>({
      query: ({ classId, monitorClassId, month, date, cursors = {} } = {}) => ({
        url: "/operations",
        params: {
          ...(classId ? { classId } : {}),
          ...(monitorClassId ? { monitorClassId } : {}),
          ...(month ? { month } : {}),
          ...(date ? { date } : {}),
          ...Object.fromEntries(Object.entries(cursors).map(([key, value]) => [`${key}Cursor`, value])),
        },
      }),
      providesTags: ["Operations"],
    }),
    saveOperation: build.mutation<ApiResult, { kind: string; data: object; pin?: string }>({
      query: ({ pin, ...body }) => ({ url: "/operations", method: "POST", headers: withPin(pin), body }),
      invalidatesTags: ["Operations", "PublicExamRoutine", "DepartmentDashboard"],
    }),
    updateOperation: build.mutation<ApiResult, { kind: string; id: string; data: object; pin?: string }>({
      query: ({ pin, ...body }) => ({ url: "/operations", method: "PATCH", headers: withPin(pin), body }),
      invalidatesTags: ["Operations", "PublicExamRoutine", "DepartmentDashboard"],
    }),
    deleteOperation: build.mutation<ApiResult, { kind: string; id: string; pin?: string }>({
      query: ({ pin, ...body }) => ({ url: "/operations", method: "DELETE", headers: withPin(pin), body }),
      invalidatesTags: ["Operations", "PublicExamRoutine", "DepartmentDashboard"],
    }),
    getExamResults: build.query<ExamResultsPage, { examId: string; cursor?: string; q?: string }>({
      query: ({ examId, cursor, q }) => ({ url: "/exam-results", params: { examId, ...(cursor ? { cursor } : {}), ...(q ? { q } : {}) } }),
      keepUnusedDataFor: 0,
      providesTags: ["ExamResults"],
    }),
    saveExamResults: build.mutation<ApiResult, { examId: string; rows: object[]; pin?: string; refresh?: boolean }>({
      query: ({ examId, rows, pin }) => ({ url: "/exam-results", method: "POST", headers: withPin(pin), body: { examId, rows } }),
      invalidatesTags: (_result, _error, arg) => arg.refresh === false ? ["DepartmentDashboard"] : ["ExamResults", "DepartmentDashboard"],
    }),
    setExamResultsPublication: build.mutation<ApiResult, { examId: string; action: "publish" | "unpublish"; pin?: string }>({
      query: ({ pin, ...body }) => ({ url: "/exam-results", method: "PATCH", headers: withPin(pin), body }),
      invalidatesTags: ["ExamResults", "Operations", "DepartmentDashboard"],
    }),
    getAcademicProgress: build.query<AcademicProgressTopic[], void>({
      query: () => "/academic-progress",
      providesTags: ["AcademicProgress"],
    }),
    createAcademicProgressTopic: build.mutation<ApiResult, { classId: string; topic: string; pin?: string }>({
      query: ({ pin, ...body }) => ({ url: "/academic-progress", method: "POST", headers: withPin(pin), body }),
      invalidatesTags: ["AcademicProgress"],
    }),
    updateAcademicProgressTopic: build.mutation<ApiResult, { id: string; status: AcademicProgressStatus; pin?: string }>({
      query: ({ pin, ...body }) => ({ url: "/academic-progress", method: "PATCH", headers: withPin(pin), body }),
      invalidatesTags: ["AcademicProgress"],
    }),
    deleteAcademicProgressTopic: build.mutation<ApiResult, { id: string; pin?: string }>({
      query: ({ pin, ...body }) => ({ url: "/academic-progress", method: "DELETE", headers: withPin(pin), body }),
      invalidatesTags: ["AcademicProgress"],
    }),
    getTeacherDashboard: build.query<TeacherDashboardData, void>({ query: () => "/teacher-dashboard", providesTags: ["TeacherDashboard"] }),
    getDepartmentDashboard: build.query<DepartmentDashboardSummary, void>({ query: () => "/department-dashboard", providesTags: ["DepartmentDashboard"] }),
    updateTeacherDashboard: build.mutation<ApiResult, { kind: "class-status"; classId: string; date: string; action: "start" | "finish" | "cancel" | "room-change"; room?: string; reason?: string } | { kind: "leave"; leaveFrom: string; leaveTo: string; leaveReason: string }>({
      query: (body) => ({ url: "/teacher-dashboard", method: "POST", body }),
      invalidatesTags: ["TeacherDashboard", "AppData", "AcademicProgress", "Operations"],
    }),
    getDepartmentHeads: build.query<DepartmentHead[], void>({ query: () => "/members", providesTags: ["DepartmentHeads"] }),
    createDepartmentHead: build.mutation<ApiResult, { teacherId: string; department: string; pin: string }>({
      query: ({ pin, ...body }) => ({ url: "/members", method: "POST", headers: withPin(pin), body }),
      invalidatesTags: ["DepartmentHeads"],
    }),
    rotateDepartmentHeadCode: build.mutation<ApiResult, { id: string; pin: string }>({
      query: ({ id, pin }) => ({ url: "/members", method: "PATCH", headers: withPin(pin), body: { id } }),
      invalidatesTags: ["DepartmentHeads"],
    }),
    updateDepartmentHead: build.mutation<ApiResult, { id: string; teacherId?: string; department?: string; pin: string }>({
      query: ({ pin, ...body }) => ({ url: "/members", method: "PATCH", headers: withPin(pin), body: { ...body, action: "update" } }),
      invalidatesTags: ["DepartmentHeads", "DepartmentDashboard", "AppData"],
    }),
    deleteDepartmentHead: build.mutation<ApiResult, { id: string; pin: string }>({
      query: ({ id, pin }) => ({ url: "/members", method: "DELETE", headers: withPin(pin), body: { id } }),
      invalidatesTags: ["DepartmentHeads", "DepartmentDashboard", "AppData"],
    }),
    getStudents: build.query<StudentPage, StudentQueryArgs>({
      query: ({ cursor, ...filters } = {}) => ({
        url: "/students",
        params: { ...Object.fromEntries(Object.entries(filters).filter(([, value]) => !!value)), ...(cursor ? { cursor } : {}) },
      }),
      keepUnusedDataFor: 5,
      providesTags: ["Students"],
    }),
    getStudentLookupChallenge: build.query<StudentLookupChallenge, void>({
      query: () => "/students/lookup",
      keepUnusedDataFor: 0,
    }),
    lookupStudent: build.mutation<StudentLookupResult, StudentLookupInput>({
      query: (body) => ({ url: "/students/lookup", method: "POST", body }),
    }),
    createStudent: build.mutation<ApiResult, object>({ query: (body) => ({ url: "/students", method: "POST", body }), invalidatesTags: ["Students", "DepartmentDashboard"] }),
    updateStudent: build.mutation<ApiResult, { id: string; data: object }>({ query: ({ id, data }) => ({ url: "/students", method: "PATCH", body: { id, data } }), invalidatesTags: ["Students", "DepartmentDashboard", "ExamResults"] }),
    deleteStudent: build.mutation<ApiResult, { id: string }>({ query: (body) => ({ url: "/students", method: "DELETE", body }), invalidatesTags: ["Students", "DepartmentDashboard", "ExamResults"] }),
    importRecords: build.mutation<ApiResult, { kind: "teachers" | "classes" | "students"; rows: object[]; pin?: string }>({
      query: ({ pin, ...body }) => ({ url: "/data/import", method: "POST", headers: withPin(pin), body }),
      invalidatesTags: ["AppData", "PublicClassRoutine", "Students", "Operations", "DepartmentDashboard"],
    }),
    activateAdmin: build.mutation<ApiResult, { code: string }>({ query: (body) => ({ url: "/activate-admin", method: "POST", body }), invalidatesTags: ["AppData"] }),
    claimRoleProfile: build.mutation<ApiResult, { activationCode: string }>({ query: (body) => ({ url: "/profile/claim", method: "POST", body }), invalidatesTags: ["AppData", "Students", "DepartmentHeads"] }),
  }),
});

export function apiErrorMessage(error: unknown, fallback: string) {
  if (error && typeof error === "object") {
    const value = error as { data?: unknown; message?: unknown };
    if (value.data && typeof value.data === "object" && "error" in value.data && typeof value.data.error === "string") return value.data.error;
    if (typeof value.message === "string") return value.message;
  }
  return fallback;
}

export const {
  useGetAppDataQuery,
  useGetAdminRecordsQuery,
  useGetDepartmentsQuery,
  useGetDepartmentCatalogQuery,
  useGetPublicCourseDirectoryQuery,
  useSaveDepartmentCatalogItemMutation,
  useDeleteDepartmentCatalogItemMutation,
  useCreateDepartmentMutation,
  useUpdateDepartmentMutation,
  useDeleteDepartmentMutation,
  useGetPublicClassRoutineQuery,
  useCreateRoutineRecordMutation,
  useUpdateRoutineRecordMutation,
  useDeleteRoutineRecordMutation,
  useRotateTeacherSetupCodeMutation,
  useGetAnnouncementsQuery,
  useGetPublicExamRoutineQuery,
  useSaveAnnouncementMutation,
  useDeleteAnnouncementMutation,
  useGetOperationsQuery,
  useSaveOperationMutation,
  useUpdateOperationMutation,
  useDeleteOperationMutation,
  useGetExamResultsQuery,
  useSaveExamResultsMutation,
  useSetExamResultsPublicationMutation,
  useGetAcademicProgressQuery,
  useCreateAcademicProgressTopicMutation,
  useUpdateAcademicProgressTopicMutation,
  useDeleteAcademicProgressTopicMutation,
  useGetTeacherDashboardQuery,
  useGetDepartmentDashboardQuery,
  useUpdateTeacherDashboardMutation,
  useGetDepartmentHeadsQuery,
  useCreateDepartmentHeadMutation,
  useRotateDepartmentHeadCodeMutation,
  useUpdateDepartmentHeadMutation,
  useDeleteDepartmentHeadMutation,
  useGetStudentsQuery,
  useGetStudentLookupChallengeQuery,
  useLookupStudentMutation,
  useCreateStudentMutation,
  useUpdateStudentMutation,
  useDeleteStudentMutation,
  useImportRecordsMutation,
  useActivateAdminMutation,
  useClaimRoleProfileMutation,
} = routineApi;
