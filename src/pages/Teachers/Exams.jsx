// FILE: src/pages/Teachers/Exams.jsx
import React, { useEffect, useMemo, useState } from "react";
import { GradesAPI } from "../../api/grades";
import { toast } from "react-hot-toast";

/** Small select wrapper */
function Select({ value, onChange, children, className = "" }) {
  return (
    <select
      className={`select select-bordered ${className}`}
      value={value}
      onChange={onChange}
    >
      {children}
    </select>
  );
}

/** Compute letter/gp from active scale bands */
function gradeFromScale(percent, scale) {
  if (!scale?.bands?.length || isNaN(percent)) return { letter: "—", gp: "—" };
  const s = Math.max(0, Math.min(100, percent));
  const band = scale.bands.find(
    (b) => s >= parseFloat(b.min_percent) && s <= parseFloat(b.max_percent)
  );
  return band ? { letter: band.letter, gp: band.gp } : { letter: "—", gp: "—" };
}

/** One student row with dynamic exam columns */
function MarkRow({
  st,
  exams,
  marksForStudent,          // { [examId]: score }
  onChange,                 // (examId, value) =>
  onSaveRow,                // () => save all exams for this student
  saving,
  scale,
}) {
  const name =
    st.name || `${st.first_name || ""} ${st.last_name || ""}`.trim() || "—";

  // totals
  const entered = exams
    .map((ex) => parseFloat(marksForStudent?.[ex.id]))
    .filter((n) => !isNaN(n));
  const totalObtained = entered.reduce((a, b) => a + b, 0);
  const percentAvg =
    exams.length > 0 ? (totalObtained / (exams.length * 100)) * 100 : NaN;
  const { letter, gp } = gradeFromScale(percentAvg, scale);

  return (
    <tr>
      <td className="whitespace-nowrap">{st.roll || st.id}</td>
      <td className="whitespace-nowrap">{name}</td>

      {exams.map((ex) => (
        <td key={ex.id}>
          <input
            type="number"
            min={0}
            max={100}
            step={0.5}
            value={marksForStudent?.[ex.id] ?? ""}
            onChange={(e) => onChange(ex.id, e.target.value)}
            className="input input-bordered w-24"
          />
        </td>
      ))}

      <td className="whitespace-nowrap">{exams.length * 100}</td>
      <td className="whitespace-nowrap">{isNaN(totalObtained) ? "—" : totalObtained}</td>
      <td className="whitespace-nowrap">{gp}</td>
      <td>
        <button className="btn btn-sm" disabled={saving} onClick={onSaveRow}>
          {saving ? "Saving..." : "Save"}
        </button>
      </td>
    </tr>
  );
}

export default function Exams() {
  // lookups
  const [classes, setClasses] = useState([]);
  const [classId, setClassId] = useState("");

  const [sections, setSections] = useState([]);
  const [sectionId, setSectionId] = useState("");

  const [subjects, setSubjects] = useState([]);
  const [subjectId, setSubjectId] = useState("");

  // exams (columns)
  const [exams, setExams] = useState([]);

  // data
  const [students, setStudents] = useState([]);
  // marks[studentId][examId] = value
  const [marks, setMarks] = useState({});
  // markIds[studentId][examId] = existing entry id
  const [markIds, setMarkIds] = useState({});
  const [savingRow, setSavingRow] = useState(null);

  // whoami (teacher)
  const [me, setMe] = useState(null);
  // active grade scale
  const [scale, setScale] = useState(null);

  /** -------- load current teacher -------- */
  useEffect(() => {
    (async () => {
      try {
        const { data } = await GradesAPI.getTeachersMe();
        setMe(data);
      } catch {
        // not fatal
      }
    })();
  }, []);

  /** -------- load active grade scale (for GP/letter) -------- */
  useEffect(() => {
    (async () => {
      try {
        const { data } =
          (await GradesAPI.listGradeScales?.({})) ??
          (await GradesAPI.listGradeScales());
        const list = data?.results || data || [];
        const active = list.find((x) => x.is_active) || list[0] || null;
        setScale(active || null);
      } catch {
        // ok
      }
    })();
  }, []);

  /** -------- classes -------- */
  useEffect(() => {
    (async () => {
      try {
        const { data } = await GradesAPI.getClasses();
        setClasses(data?.results || data || []);
      } catch (e) {
        console.error(e);
        toast.error("Failed to load classes");
      }
    })();
  }, []);

  /** -------- sections for selected class -------- */
  useEffect(() => {
    (async () => {
      if (!classId) {
        setSections([]);
        setSectionId("");
        return;
      }
      const obj = (classes || []).find((c) => String(c.id) === String(classId));
      try {
        const { data } = await GradesAPI.getSectionsForClass(obj);
        setSections(data || []);
      } catch {
        setSections(obj?.sections || []);
      }
    })();
  }, [classId, classes]);

  /** -------- subjects (teacher-only) for class/section -------- */
  useEffect(() => {
    (async () => {
      if (!classId) {
        setSubjects([]);
        setSubjectId("");
        return;
      }

      const normalize = (arr = []) =>
        arr.length && arr[0]?.subject ? arr.map((a) => a.subject) : arr;
      const dedupe = (arr) => {
        const m = new Map();
        arr.forEach((s) => s?.id && m.set(String(s.id), s));
        return Array.from(m.values());
      };

      let list = [];

      // 1) subjects?mine=true (preferred)
      try {
        const r1 = await GradesAPI.getSubjects({
          class_name: classId,
          section: sectionId || undefined,
          mine: true,
          teacher: me?.id || undefined,
        });
        list = normalize(r1.data?.results || r1.data || []);
      } catch (_) {}

      // 2) teacher-subjects/
      if (!list.length && GradesAPI.getMySubjects) {
        try {
          const r2 = await GradesAPI.getMySubjects({
            class_name: classId,
            section: sectionId || undefined,
          });
          list = normalize(r2.data?.results || r2.data || []);
        } catch (_) {}
      }

      // 3) class-subjects?teacher=
      if (!list.length && GradesAPI.getClassSubjects) {
        try {
          const r3 = await GradesAPI.getClassSubjects({
            class_name: classId,
            section: sectionId || undefined,
            teacher: me?.id || undefined,
          });
          list = normalize(r3.data?.results || r3.data || []);
        } catch (_) {}
      }

      // 4) fallback: all subjects for class
      if (!list.length) {
        try {
          const r4 = await GradesAPI.getSubjects({ class_name: classId });
          list = normalize(r4.data?.results || r4.data || []);
        } catch (_) {}
      }

      // If any item has teacher info, keep only this teacher's
      if (me?.id) {
        const TID = String(me.id);
        list = list.filter((s) => {
          const t =
            s.teacher?.id ?? s.teacher_id ?? s.assigned_teacher ?? s.teacher;
          return !t || String(t) === TID;
        });
      }

      setSubjects(dedupe(list));
      if (subjectId && !list.find((s) => String(s.id) === String(subjectId))) {
        setSubjectId("");
      }
    })();
  }, [classId, sectionId, me]);

  /** -------- exams for class -> columns -------- */
  useEffect(() => {
    (async () => {
      if (!classId) {
        setExams([]);
        return;
      }
      try {
        const { data } = await GradesAPI.listExams({ class_name: classId });
        const list = data?.results || data || [];
        // keep a stable order by "order" or "name"
        list.sort((a, b) =>
          (a.order ?? 999) - (b.order ?? 999) || String(a.name).localeCompare(String(b.name))
        );
        setExams(list);
      } catch (e) {
        console.error(e);
        toast.error("Failed to load exams");
      }
    })();
  }, [classId]);

  /** -------- students for class+section -------- */
  useEffect(() => {
    (async () => {
      if (!classId || !sectionId) {
        setStudents([]);
        return;
      }
      try {
        const { data } = await GradesAPI.getStudents({
          class_name: classId,
          section: sectionId,
        });
        setStudents(data?.results || data || []);
      } catch (e) {
        console.error(e);
        toast.error("Failed to load students");
      }
    })();
  }, [classId, sectionId]);

  /** -------- load existing marks for ALL exams/subject -------- */
  useEffect(() => {
    (async () => {
      if (!classId || !sectionId || !subjectId) {
        setMarks({});
        setMarkIds({});
        return;
      }
      try {
        // We intentionally DO NOT filter by exam to load all exam entries
        const { data } = await GradesAPI.listMarks({
          class_name: classId,
          section: sectionId,
          subject: subjectId,
        });
        const list = data?.results || data || [];
        const m = {};
        const mid = {};
        list.forEach((row) => {
          const sid = row.student;
          const exid = row.exam || row.exam_id;
          if (!sid || !exid) return;
          if (!m[sid]) m[sid] = {};
          if (!mid[sid]) mid[sid] = {};
          m[sid][exid] = row.score ?? row.marks ?? "";
          mid[sid][exid] = row.id;
        });
        setMarks(m);
        setMarkIds(mid);
      } catch (e) {
        console.error(e);
        // allow fresh input
        setMarks({});
        setMarkIds({});
      }
    })();
  }, [classId, sectionId, subjectId]);

  /** change a cell */
  const changeCell = (studentId, examId, val) =>
    setMarks((prev) => ({
      ...prev,
      [studentId]: { ...(prev[studentId] || {}), [examId]: val },
    }));

  /** save one row (all exam cells that have a number) */
  const saveRow = async (st) => {
    if (!classId || !sectionId || !subjectId)
      return toast.error("Select class, section and subject first");

    const row = marks[st.id] || {};
    const entries = exams
      .map((ex) => ({
        examId: ex.id,
        score: parseFloat(row[ex.id]),
      }))
      .filter((x) => !isNaN(x.score));

    if (!entries.length) return toast.error("No valid scores to save");

    setSavingRow(st.id);

    let ok = 0,
      fail = 0;
    for (const { examId, score } of entries) {
      try {
        const existingId = markIds?.[st.id]?.[examId];
        if (existingId) {
          await GradesAPI.updateMark(existingId, { score, marks: score });
        } else {
          const { data } = await GradesAPI.saveMark({
            exam: examId,
            class_name: classId,
            section: sectionId,
            subject: subjectId,
            student: st.id,
            score,              // some backends use `score`
            marks: score,       // others use `marks` → send both to avoid 400
          });
          setMarkIds((prev) => ({
            ...prev,
            [st.id]: { ...(prev[st.id] || {}), [examId]: data?.id },
          }));
        }
        ok++;
      } catch (e) {
        console.error(e?.response?.data || e);
        fail++;
      }
    }

    if (ok) toast.success(`Saved ${ok} entr${ok === 1 ? "y" : "ies"} for ${st.roll || st.id}`);
    if (fail) toast.error(`${fail} failed`);

    setSavingRow(null);
  };

  const headers = useMemo(() => {
    // Excel-like header order
    // roll | name | [exams...] | total marks | obtained marks | grade point | save
    return [
      { key: "roll", label: "roll" },
      { key: "name", label: "name" },
      ...exams.map((e) => ({ key: `exam_${e.id}`, label: e.name?.toLowerCase() || "exam" })),
      { key: "total", label: "total marks" },
      { key: "obtained", label: "obtained marks" },
      { key: "gp", label: "grade point" },
      { key: "actions", label: "" },
    ];
  }, [exams]);

  return (
    <div className="space-y-4">
      <div className="text-2xl font-bold">Exams / Mark Entry</div>

      {/* Filters: Class, Section, Subject (teacher-filtered) */}
      <div className="grid md:grid-cols-4 gap-3">
        <Select value={classId} onChange={(e) => setClassId(e.target.value)}>
          <option value="">Class</option>
          {classes.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </Select>

        <Select value={sectionId} onChange={(e) => setSectionId(e.target.value)}>
          <option value="">Section</option>
          {sections.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </Select>

        <Select value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
          <option value="">Subject (only mine)</option>
          {subjects.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </Select>

        <div className="flex items-center text-sm text-gray-500">
          Enter scores out of 100
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto bg-white rounded-2xl shadow border border-gray-100">
        <table className="table">
          <thead>
            <tr>
              {headers.map((h) => (
                <th key={h.key} className="capitalize">
                  {h.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {students.map((st) => (
              <MarkRow
                key={st.id}
                st={st}
                exams={exams}
                marksForStudent={marks[st.id]}
                onChange={(examId, v) => changeCell(st.id, examId, v)}
                onSaveRow={() => saveRow(st)}
                saving={savingRow === st.id}
                scale={scale}
              />
            ))}
            {!students.length && (
              <tr>
                <td colSpan={headers.length} className="text-center text-sm text-gray-500 py-6">
                  Choose Class, Section and Subject to load students.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="text-xs text-gray-500">
        Columns follow the active exam set for the selected class. Grade point is
        calculated from the average % across those exams using the active grade
        scale.
      </div>
    </div>
  );
}
