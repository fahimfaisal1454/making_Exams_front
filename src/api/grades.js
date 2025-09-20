import AxiosInstance from "../components/AxiosInstance";


const api = AxiosInstance; // shortcut


export const GradesAPI = {
    // ----- Teacher-specific subjects (use whatever exists on your backend) -----
getMySubjects: (params) => api.get("teacher-subjects/", { params }),      // e.g. returns [{subject:{id,name}, teacher: <id>, ...}]
getClassSubjects: (params) => api.get("class-subjects/", { params }),      // e.g. returns assignment rows per class/section

// ----- Lookups -----
getClasses: () => api.get("class-names/"), // academics.ClassNameViewSet
getSectionsForClass: async (classObj) => ({ data: classObj?.sections || [] }),
getSubjects: (params) => api.get("subjects/", { params }), // expects ?class_name=<id>
getStudents: (params) => api.get("students/", { params }), // expects ?class_name=<id>&section=<id>
getTeachersMe: () => api.get("teachers/me/"), // optional convenience if present


// ----- Grade scale -----
listGradeScales: () => api.get("grade-scales/"),
createGradeScale: (payload) => api.post("grade-scales/", payload),
setActiveScale: (id) => api.patch(`grade-scales/${id}/`, { is_active: true }),


// ----- Exam scheme & exams -----
listSchemes: (params) => api.get("exam-schemes/", { params }),
createScheme: (payload) => api.post("exam-schemes/", payload),
listExams: (params) => api.get("exams/", { params }),
createExam: (payload) => api.post("exams/", payload),
publishExam: (id, flag=true) => api.patch(`exams/${id}/`, { is_published: !!flag }),


// ----- Marks / Grades -----
listMarks: (params) => api.get("grades/", { params }),
saveMark: (payload) => api.post("grades/", payload),
updateMark: (id, payload) => api.patch(`grades/${id}/`, payload),


// ----- Student view -----
myResults: (params) => api.get("grades/my/", { params }), // if available; else listMarks with student filter
};


export default GradesAPI;