import { useState, useEffect } from "react";
import { fetchUsers, createUser, deleteUser } from "../api";

const ROLE_LABELS = {
  admin: "Admin",
  analyst: "Analyst",
  store_staff: "Store Staff",
};
const ROLE_COLORS = {
  admin: "badge-admin",
  analyst: "badge-analyst",
  store_staff: "badge-store",
};

export default function UserManagement() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    username: "",
    password: "",
    role: "analyst",
    store_id: "",
  });
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      setUsers(await fetchUsers());
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    setFormError("");
    setSaving(true);
    try {
      await createUser(form);
      setForm({ username: "", password: "", role: "analyst", store_id: "" });
      setShowForm(false);
      await load();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id, username) => {
    if (!window.confirm(`Delete user "${username}"?`)) return;
    try {
      await deleteUser(id);
      await load();
    } catch (err) {
      alert("Delete failed: " + err.message);
    }
  };

  return (
    <div className="card">
      <div className="card-header-row">
        <h2>User Management</h2>
        <button
          className="btn btn-primary btn-sm"
          onClick={() => {
            setShowForm((s) => !s);
            setFormError("");
          }}
        >
          {showForm ? "Cancel" : "+ Add User"}
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleCreate} className="user-form">
          <div className="form-row">
            <div className="form-group">
              <label>Username</label>
              <input
                value={form.username}
                onChange={(e) =>
                  setForm((f) => ({ ...f, username: e.target.value }))
                }
                required
                placeholder="username"
              />
            </div>
            <div className="form-group">
              <label>Password</label>
              <input
                type="password"
                value={form.password}
                onChange={(e) =>
                  setForm((f) => ({ ...f, password: e.target.value }))
                }
                required
                placeholder="password"
              />
            </div>
            <div className="form-group">
              <label>Role</label>
              <select
                value={form.role}
                onChange={(e) =>
                  setForm((f) => ({ ...f, role: e.target.value }))
                }
              >
                <option value="admin">Admin</option>
                <option value="analyst">Analyst</option>
                <option value="store_staff">Store Staff</option>
              </select>
            </div>
            {form.role === "store_staff" && (
              <div className="form-group">
                <label>Store ID</label>
                <input
                  value={form.store_id}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, store_id: e.target.value }))
                  }
                  required
                  placeholder="e.g. STORE001"
                />
              </div>
            )}
            <div className="form-group" style={{ justifyContent: "flex-end" }}>
              <label style={{ visibility: "hidden" }}>x</label>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={saving}
              >
                {saving ? "Saving..." : "Create User"}
              </button>
            </div>
          </div>
          {formError && <div className="upload-result error">{formError}</div>}
        </form>
      )}

      {loading ? (
        <div className="loading">Loading users...</div>
      ) : (
        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>Username</th>
                <th>Role</th>
                <th>Store ID</th>
                <th>Created At</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u, i) => (
                <tr key={u.id}>
                  <td>{i + 1}</td>
                  <td>
                    <strong>{u.username}</strong>
                  </td>
                  <td>
                    <span className={`role-badge ${ROLE_COLORS[u.role]}`}>
                      {ROLE_LABELS[u.role]}
                    </span>
                  </td>
                  <td>{u.store_id || "—"}</td>
                  <td style={{ fontSize: 12, color: "#888" }}>
                    {u.created_at
                      ? new Date(u.created_at).toLocaleString()
                      : "—"}
                  </td>
                  <td>
                    <button
                      className="btn btn-danger btn-sm"
                      onClick={() => handleDelete(u.id, u.username)}
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
