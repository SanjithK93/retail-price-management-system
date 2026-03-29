import { useState, useEffect, useRef, useCallback } from "react";
import { fetchPrices, updatePrice, deletePrice } from "../api";

const PAGE_SIZE = 50;

export default function PricingTable({ filters, refreshKey, user }) {
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [editId, setEditId] = useState(null);
  const [editData, setEditData] = useState({});
  const [saveError, setSaveError] = useState("");
  const [prefetching, setPrefetching] = useState(false);

  const cache = useRef({});
  const getCacheKey = (f) => JSON.stringify(f);

  const loadPage = useCallback(
    async (pageNum, currentFilters, forceRefresh = false) => {
      const key = getCacheKey(currentFilters);
      if (!forceRefresh && cache.current[key]?.[pageNum]) {
        const cached = cache.current[key][pageNum];
        setRows(cached.data);
        setTotal(cached.total);
        setTotalPages(cached.totalPages);
        return;
      }
      setLoading(true);
      try {
        const res = await fetchPrices(currentFilters, pageNum, PAGE_SIZE);
        if (!cache.current[key]) cache.current[key] = {};
        cache.current[key][pageNum] = res;
        setRows(res.data);
        setTotal(res.total);
        setTotalPages(res.totalPages);
      } catch (err) {
        if (err.message === "SESSION_EXPIRED") window.location.reload();
        console.error(err);
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  const prefetchNext = useCallback(async (currentFilters, tp) => {
    const key = getCacheKey(currentFilters);
    const pagesToFetch = [];
    for (let p = 2; p <= Math.min(tp, 4); p++) {
      if (!cache.current[key]?.[p]) pagesToFetch.push(p);
    }
    if (!pagesToFetch.length) return;
    setPrefetching(true);
    for (const p of pagesToFetch) {
      try {
        const res = await fetchPrices(currentFilters, p, PAGE_SIZE);
        if (!cache.current[key]) cache.current[key] = {};
        cache.current[key][p] = res;
      } catch (_) {}
    }
    setPrefetching(false);
  }, []);

  useEffect(() => {
    cache.current = {};
    setPage(1);
    setEditId(null);
    setSaveError("");
    loadPage(1, filters).then(() => {
      setTimeout(() => {
        const key = getCacheKey(filters);
        const tp = cache.current[key]?.[1]?.totalPages || 0;
        if (tp > 1) prefetchNext(filters, tp);
      }, 100);
    });
  }, [filters, refreshKey, loadPage, prefetchNext]);

  useEffect(() => {
    if (page === 1) return;
    loadPage(page, filters);
  }, [page]); // eslint-disable-line

  const handlePageChange = (newPage) => {
    setEditId(null);
    setSaveError("");
    setPage(newPage);
  };

  const startEdit = (row) => {
    setEditId(row.id);
    setSaveError("");
    setEditData({
      store_id: row.store_id,
      sku: row.sku,
      product_name: row.product_name,
      price: row.price,
      date: row.date,
    });
  };
  const cancelEdit = () => {
    setEditId(null);
    setSaveError("");
  };
  const handleEditChange = (field, value) =>
    setEditData((prev) => ({ ...prev, [field]: value }));

  const saveEdit = async (id) => {
    setSaveError("");
    try {
      const updated = await updatePrice(id, editData);
      setRows((prev) => prev.map((r) => (r.id === id ? updated : r)));
      const key = getCacheKey(filters);
      if (cache.current[key]?.[page]) {
        cache.current[key][page].data = cache.current[key][page].data.map(
          (r) => (r.id === id ? updated : r),
        );
      }
      setEditId(null);
    } catch (err) {
      setSaveError(err.message);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Delete this record?")) return;
    try {
      await deletePrice(id);
      cache.current = {};
      await loadPage(page, filters, true);
      const key = getCacheKey(filters);
      const tp = cache.current[key]?.[page]?.totalPages || 0;
      if (tp > 1) prefetchNext(filters, tp);
    } catch (err) {
      alert("Delete failed: " + err.message);
    }
  };

  const canEdit = user?.role === "admin" || user?.role === "analyst";
  const canDelete = user?.role === "admin";

  const from = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const to = Math.min(page * PAGE_SIZE, total);

  return (
    <div className="card">
      <h2>Pricing Records</h2>
      <div className="table-info">
        {loading ? "Loading..." : `Showing ${from}–${to} of ${total} records`}
        {prefetching && (
          <span className="prefetch-note">
            {" "}
            · Loading next pages in background...
          </span>
        )}
      </div>
      {saveError && (
        <div className="upload-result error" style={{ marginBottom: 8 }}>
          {saveError}
        </div>
      )}

      <div className="table-wrapper">
        <table>
          <thead>
            <tr>
              <th>#</th>
              <th>Store ID</th>
              <th>SKU</th>
              <th>Product Name</th>
              <th>Price</th>
              <th>Date</th>
              <th>Uploaded At</th>
              {(canEdit || canDelete) && <th>Actions</th>}
            </tr>
          </thead>
          <tbody>
            {loading && rows.length === 0 && (
              <tr>
                <td colSpan={8} className="loading">
                  Loading data...
                </td>
              </tr>
            )}
            {!loading && rows.length === 0 && (
              <tr>
                <td colSpan={8} className="empty">
                  No records found
                </td>
              </tr>
            )}
            {rows.map((row, idx) => (
              <tr key={row.id} className={editId === row.id ? "editing" : ""}>
                <td>{(page - 1) * PAGE_SIZE + idx + 1}</td>
                {editId === row.id ? (
                  <>
                    <td>
                      <input
                        value={editData.store_id}
                        onChange={(e) =>
                          handleEditChange("store_id", e.target.value)
                        }
                      />
                    </td>
                    <td>
                      <input
                        value={editData.sku}
                        onChange={(e) =>
                          handleEditChange("sku", e.target.value)
                        }
                      />
                    </td>
                    <td>
                      <input
                        value={editData.product_name}
                        onChange={(e) =>
                          handleEditChange("product_name", e.target.value)
                        }
                      />
                    </td>
                    <td>
                      <input
                        type="number"
                        step="0.01"
                        value={editData.price}
                        onChange={(e) =>
                          handleEditChange("price", e.target.value)
                        }
                      />
                    </td>
                    <td>
                      <input
                        type="date"
                        value={editData.date}
                        onChange={(e) =>
                          handleEditChange("date", e.target.value)
                        }
                      />
                    </td>
                    <td style={{ fontSize: 12, color: "#888" }}>
                      {row.uploaded_at}
                    </td>
                    <td>
                      <div className="action-btns">
                        <button
                          className="btn btn-success btn-sm"
                          onClick={() => saveEdit(row.id)}
                        >
                          Save
                        </button>
                        <button
                          className="btn btn-secondary btn-sm"
                          onClick={cancelEdit}
                        >
                          Cancel
                        </button>
                      </div>
                    </td>
                  </>
                ) : (
                  <>
                    <td>{row.store_id}</td>
                    <td>{row.sku}</td>
                    <td>{row.product_name}</td>
                    <td>{parseFloat(row.price).toFixed(2)}</td>
                    <td>{row.date}</td>
                    <td style={{ fontSize: 12, color: "#888" }}>
                      {row.uploaded_at}
                    </td>
                    {(canEdit || canDelete) && (
                      <td>
                        <div className="action-btns">
                          {canEdit && (
                            <button
                              className="btn btn-secondary btn-sm"
                              onClick={() => startEdit(row)}
                            >
                              Edit
                            </button>
                          )}
                          {canDelete && (
                            <button
                              className="btn btn-danger btn-sm"
                              onClick={() => handleDelete(row.id)}
                            >
                              Delete
                            </button>
                          )}
                        </div>
                      </td>
                    )}
                  </>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="pagination">
          <button onClick={() => handlePageChange(1)} disabled={page === 1}>
            « First
          </button>
          <button
            onClick={() => handlePageChange(page - 1)}
            disabled={page === 1}
          >
            ‹ Prev
          </button>
          <span className="page-info">
            Page {page} of {totalPages}
          </span>
          <button
            onClick={() => handlePageChange(page + 1)}
            disabled={page === totalPages}
          >
            Next ›
          </button>
          <button
            onClick={() => handlePageChange(totalPages)}
            disabled={page === totalPages}
          >
            Last »
          </button>
        </div>
      )}
    </div>
  );
}
