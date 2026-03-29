import { useState } from "react";

export default function FilterBar({ onSearch }) {
  const [filters, setFilters] = useState({
    store_id: "",
    sku: "",
    product_name: "",
    date_from: "",
    date_to: "",
  });

  const handleChange = (e) => {
    setFilters((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSearch = () => onSearch(filters);

  const handleClear = () => {
    const cleared = {
      store_id: "",
      sku: "",
      product_name: "",
      date_from: "",
      date_to: "",
    };
    setFilters(cleared);
    onSearch(cleared);
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter") handleSearch();
  };

  return (
    <div className="card">
      <h2>Search & Filter</h2>
      <div className="filters">
        <div className="filter-group">
          <label>Store ID</label>
          <input
            name="store_id"
            value={filters.store_id}
            onChange={handleChange}
            onKeyDown={handleKeyDown}
            placeholder="e.g. STORE001"
          />
        </div>
        <div className="filter-group">
          <label>SKU</label>
          <input
            name="sku"
            value={filters.sku}
            onChange={handleChange}
            onKeyDown={handleKeyDown}
            placeholder="e.g. SKU-123"
          />
        </div>
        <div className="filter-group">
          <label>Product Name</label>
          <input
            name="product_name"
            value={filters.product_name}
            onChange={handleChange}
            onKeyDown={handleKeyDown}
            placeholder="e.g. Milk"
          />
        </div>
        <div className="filter-group">
          <label>Date From</label>
          <input
            type="date"
            name="date_from"
            value={filters.date_from}
            onChange={handleChange}
          />
        </div>
        <div className="filter-group">
          <label>Date To</label>
          <input
            type="date"
            name="date_to"
            value={filters.date_to}
            onChange={handleChange}
          />
        </div>
        <div className="filter-actions">
          <button className="btn btn-primary" onClick={handleSearch}>
            Search
          </button>
          <button className="btn btn-secondary" onClick={handleClear}>
            Clear
          </button>
        </div>
      </div>
    </div>
  );
}
