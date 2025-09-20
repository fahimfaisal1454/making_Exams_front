// FILE: src/pages/Admin/ResultManager.jsx
import React, { useEffect, useState } from "react";
import GradesAPI from "../../api/grades";
import { toast } from "react-hot-toast";

const Box = ({ title, children }) => (
  <div className="bg-white rounded-2xl shadow p-4 border border-gray-100">
    <div className="font-semibold mb-3 text-gray-700">{title}</div>
    {children}
  </div>
);

export default function ResultManager() {
  const [classes, setClasses] = useState([]);
  const [classId, setClassId] = useState("");

  const [schemes, setSchemes] = useState([]);
  const [exams, setExams] = useState([]);

  const [loading, setLoading] = useState(false);
  const [newScheme, setNewScheme] = useState({ name: "", order: 1, is_active: true });
  const [newExam, setNewExam] = useState({ label: "", scheme: "" });

  // Load classes
  useEffect(() => {
    (async () => {
      try {
        const { data } = await GradesAPI.getClasses();
        setClasses(Array.isArray(data) ? data : data?.results || []);
      } catch (e) {
        console.error(e);
        toast.error("Failed to load classes");
      }
    })();
  }, []);

  // Load schemes & exams when class changes
  useEffect(() => {
    (async () => {
      if (!classId) {
        setSchemes([]);
        setExams([]);
        return;
      }
      try {
        const [s, e] = await Promise.all([
          GradesAPI.listSchemes({ class_name: classId }),
          GradesAPI.listExams({ class_name: classId }),
        ]);
        setSchemes(s.data?.results || s.data || []);
        setExams(e.data?.results || e.data || []);
      } catch (err) {
        console.error(err);
        toast.error("Failed to load schemes/exams");
      }
    })();
  }, [classId]);

  const createScheme = async () => {
    if (!classId || !newScheme.name) return toast.error("Choose class & scheme name");
    setLoading(true);
    try {
      const { data } = await GradesAPI.createScheme({ class_name: classId, ...newScheme });
      setSchemes((prev) => [data, ...prev]);
      setNewScheme({ name: "", order: 1, is_active: true });
      toast.success("Scheme created");
    } catch (e) {
      console.error(e);
      toast.error(e?.response?.data?.detail || "Create failed");
    } finally {
      setLoading(false);
    }
  };

  const createExam = async () => {
    if (!classId || !newExam.scheme || !newExam.label)
      return toast.error("Class, scheme, label required");
    setLoading(true);
    try {
      const { data } = await GradesAPI.createExam({ class_name: classId, ...newExam });
      setExams((prev) => [data, ...prev]);
      setNewExam((v) => ({ label: "", scheme: v.scheme }));
      toast.success("Exam created");
    } catch (e) {
      console.error(e);
      toast.error(e?.response?.data?.detail || "Create failed");
    } finally {
      setLoading(false);
    }
  };

  const publishExam = async (examId, flag) => {
    setLoading(true);
    try {
      await GradesAPI.publishExam(examId, flag);
      setExams((prev) => prev.map((x) => (x.id === examId ? { ...x, is_published: flag } : x)));
      toast.success(flag ? "Published" : "Unpublished");
    } catch (e) {
      console.error(e);
      toast.error("Publish failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="text-2xl font-bold">Result Manager</div>

      <Box title="Select Class">
        <select
          className="select select-bordered w-full"
          value={classId}
          onChange={(e) => setClassId(e.target.value)}
        >
          <option value="">— Choose Class —</option>
          {classes.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </Box>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Box title="Create Exam Scheme">
          <div className="space-y-2">
            <input
              className="input input-bordered w-full"
              placeholder="e.g. Class Test / First Term / Half Yearly / Final"
              value={newScheme.name}
              onChange={(e) => setNewScheme((v) => ({ ...v, name: e.target.value }))}
            />
            <div className="flex gap-2 items-center">
              <label className="text-sm">Order</label>
              <input
                className="input input-bordered w-28"
                type="number"
                min={1}
                value={newScheme.order}
                onChange={(e) => setNewScheme((v) => ({ ...v, order: +e.target.value }))}
              />
              <label className="flex items-center gap-2 ml-2">
                <input
                  type="checkbox"
                  checked={newScheme.is_active}
                  onChange={(e) => setNewScheme((v) => ({ ...v, is_active: e.target.checked }))}
                />
                <span className="text-sm">active</span>
              </label>
              <button className="btn btn-primary ml-auto" disabled={loading} onClick={createScheme}>
                Save
              </button>
            </div>
            <div className="text-xs text-gray-500">
              Tip: Use different schemes for Class 1–5 vs 6–10 if needed.
            </div>
          </div>
        </Box>

        <Box title="Create Exam">
          <div className="space-y-2">
            <select
              className="select select-bordered w-full"
              value={newExam.scheme}
              onChange={(e) => setNewExam((v) => ({ ...v, scheme: e.target.value }))}
            >
              <option value="">— Pick Scheme —</option>
              {schemes.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <input
              className="input input-bordered w-full"
              placeholder="Exam label (e.g. Half Yearly 2025)"
              value={newExam.label}
              onChange={(e) => setNewExam((v) => ({ ...v, label: e.target.value }))}
            />
            <button className="btn btn-primary" disabled={loading} onClick={createExam}>
              Create Exam
            </button>
          </div>
        </Box>
      </div>

      <Box title="Exams (Publish control)">
        <div className="overflow-x-auto">
          <table className="table">
            <thead>
              <tr>
                <th>Label</th>
                <th>Scheme</th>
                <th>Published</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {exams.map((x) => (
                <tr key={x.id}>
                  <td>{x.label}</td>
                  <td>
                    {x.scheme_name ||
                      schemes.find((s) => String(s.id) === String(x.scheme))?.name ||
                      "—"}
                  </td>
                  <td>
                    <span
                      className={`px-2 py-0.5 rounded-full text-xs ${
                        x.is_published
                          ? "bg-green-100 text-green-700"
                          : "bg-yellow-100 text-yellow-700"
                      }`}
                    >
                      {x.is_published ? "Published" : "Draft"}
                    </span>
                  </td>
                  <td className="space-x-2">
                    <button
                      className="btn btn-sm"
                      onClick={() => publishExam(x.id, !x.is_published)}
                      disabled={loading}
                    >
                      {x.is_published ? "Unpublish" : "Publish"}
                    </button>
                  </td>
                </tr>
              ))}
              {!exams.length && (
                <tr>
                  <td colSpan={4} className="text-center text-sm text-gray-500 py-6">
                    No exams yet. Create one above.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Box>
    </div>
  );
}
