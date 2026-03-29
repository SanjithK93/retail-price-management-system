import { useState, useRef } from "react";
import { uploadCSV } from "../api";

export default function UploadSection({ onUploadSuccess, user }) {
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const fileRef = useRef();

  const handleUpload = async () => {
    if (!file) return;
    setLoading(true);
    setResult(null);
    try {
      const res = await uploadCSV(file);
      if (res.error && !res.inserted) {
        setResult({ type: "error", message: res.error, errors: res.errors });
      } else {
        setResult({
          type: "success",
          message: `Successfully uploaded ${res.inserted} record(s).${res.skipped > 0 ? ` Skipped ${res.skipped} invalid row(s).` : ""}`,
          errors: res.errors,
        });
        setFile(null);
        if (fileRef.current) fileRef.current.value = "";
        onUploadSuccess();
      }
    } catch (err) {
      setResult({ type: "error", message: "Upload failed: " + err.message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="card">
      <h2>Upload Pricing CSV</h2>
      {user?.role === "store_staff" && (
        <div className="info-banner">
          You are uploading as <strong>{user.username}</strong>. Only records
          for store <strong>{user.store_id}</strong> will be accepted.
        </div>
      )}
      <div className="upload-area">
        <input
          ref={fileRef}
          type="file"
          accept=".csv"
          onChange={(e) => {
            setFile(e.target.files[0]);
            setResult(null);
          }}
        />
        <button
          className="btn btn-primary"
          onClick={handleUpload}
          disabled={!file || loading}
        >
          {loading ? "Uploading..." : "Upload"}
        </button>
        <span style={{ fontSize: 12, color: "#888" }}>
          Columns required: Store ID, SKU, Product Name, Price, Date
        </span>
      </div>
      {result && (
        <div className={`upload-result ${result.type}`}>
          <div>{result.message}</div>
          {result.errors && result.errors.length > 0 && (
            <ul>
              {result.errors.slice(0, 5).map((e, i) => (
                <li key={i}>{e}</li>
              ))}
              {result.errors.length > 5 && (
                <li>...and {result.errors.length - 5} more</li>
              )}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
