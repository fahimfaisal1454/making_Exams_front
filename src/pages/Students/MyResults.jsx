// FILE: src/pages/Students/MyResults.jsx
import React, { useEffect, useMemo, useState } from "react";
import GradesAPI from "../../api/grades";
import { toast } from "react-hot-toast";

export default function MyResults() {
  const [exams, setExams] = useState([]);
  const [examId, setExamId] = useState("");
  const [rows, setRows] = useState([]); // [{subject_name, score, letter, gp}]
  const [loading, setLoading] = useState(false);

  // Load published exams relevant to this student
  useEffect(() => {
    (async () => {
      try {
        const { data } = await GradesAPI.listExams({
          published_only: true,
          my_class: true, // backend may ignore if unsupported
        });
        setExams(data?.results || data || []);
      } catch (e) {
        console.error(e);
        toast.error("Failed to load exams");
      }
    })();
  }, []);

  // Load my grades for the selected exam
  useEffect(() => {
    (async () => {
      if (!examId) {
        setRows([]);
        return;
      }
      setLoading(true);
      try {
        // Preferred: dedicated endpoint /api/grades/my/?exam_id=<id>
        const { data } = await GradesAPI.myResults({ exam_id: examId });
        setRows(data?.results || data || []);
      } catch (e1) {
        try {
          // Fallback: generic list filtered to me
          const { data } = await GradesAPI.listMarks({
            exam: examId,
            exam_id: examId,
            mine: true,
          });
          setRows(data?.results || data || []);
        } catch (e2) {
          console.error(e1 || e2);
          toast.error("Failed to load results");
          setRows([]);
        }
      } finally {
        setLoading(false);
      }
    })();
  }, [examId]);

  const avgGP = useMemo(() => {
    const gps = rows
      .map((r) => parseFloat(r.gp ?? r.GP ?? r.grade_point))
      .filter((v) => !isNaN(v));
    if (!gps.length) return "0.00";
    return (gps.reduce((a, b) => a + b, 0) / gps.length).toFixed(2);
  }, [rows]);

  return (
    <div className="space-y-4">
      <div className="text-2xl font-bold">My Results</div>

      <select
        className="select select-bordered"
        value={examId}
        onChange={(e) => setExamId(e.target.value)}
      >
        <option value="">— Select Published Exam —</option>
        {exams.map((x) => (
          <option key={x.id} value={x.id}>
            {x.label || x.name}
          </option>
        ))}
      </select>

      <div className="overflow-x-auto">
        <table className="table">
          <thead>
            <tr>
              <th>Subject</th>
              <th>Score</th>
              <th>Grade</th>
              <th>GP</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={4} className="py-6 text-center text-sm text-gray-500">
                  Loading...
                </td>
              </tr>
            ) : rows.length ? (
              rows.map((r, idx) => (
                <tr key={idx}>
                  <td>{r.subject_name || r.subject_label || r.subject}</td>
                  <td>{r.score ?? r.marks ?? "—"}</td>
                  <td>{r.letter ?? r.grade ?? "—"}</td>
                  <td>{r.gp ?? r.GP ?? r.grade_point ?? "—"}</td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={4} className="py-6 text-center text-sm text-gray-500">
                  {examId ? "No results yet for this exam." : "Choose an exam to view results."}
                </td>
              </tr>
            )}
          </tbody>
          <tfoot>
            <tr>
              <td className="font-semibold" colSpan={3}>
                Average GP
              </td>
              <td className="font-bold">{avgGP}</td>
            </tr>
          </tfoot>
        </table>
      </div>

      <div className="text-xs text-gray-500">
        Results appear only after the admin publishes the exam.
      </div>
    </div>
  );
}
