import React, { useState, useRef, useEffect } from "react";
export default function Admin({ categories, edit, setEdit, mutate }) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const ref = useRef();
  useEffect(() => {
    ref.current.showModal();
  }, []);
  const { type, row = {} } = edit;
  const dish = type === "items";
  const url = type + (row.id ? "/" + row.id : "");
  async function save(method, data) {
    setBusy(true);
    setError("");
    try {
      await mutate(url, method, data);
      setEdit(null);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  function submit(e) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    if (dish) {
      data.categoryId = Number(data.categoryId);
      data.available = !!data.available;
      data.price = Number(data.price);
    }
    save(row.id ? "PUT" : "POST", data);
  }
  return (
    <dialog aria-labelledby="title" ref={ref} onCancel={() => setEdit(null)}>
      <form onSubmit={submit}>
        <h2 id="title">
          {row.id ? "Edit" : "New"} {dish ? "item" : "category"}
        </h2>
        <label>
          Name
          <input
            name="name"
            required
            maxLength={dish ? 100 : 60}
            defaultValue={row.name}
          />
        </label>
        {dish && (
          <>
            <label>
              Category
              <select name="categoryId" defaultValue={row.categoryId} required>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Price in rupees
              <input
                name="price"
                type="number"
                min=".01"
                max="999999.99"
                step=".01"
                required
                defaultValue={row.price}
              />
            </label>
            <label>
              Description
              <input
                name="description"
                maxLength={300}
                defaultValue={row.description}
              />
            </label>
            <label>
              <input
                type="checkbox"
                name="available"
                defaultChecked={row.available ?? true}
              />{" "}
              Available
            </label>
          </>
        )}
        {error && <p role="alert">{error}</p>}
        <div className="flex gap-2 mt-6 flex-wrap">
          <button className="primary" disabled={busy}>
            Save
          </button>
          <button type="button" disabled={busy} onClick={() => setEdit(null)}>
            Cancel
          </button>
          {row.id && (
            <button
              className="danger"
              type="button"
              disabled={busy}
              onClick={() =>
                confirm("Delete " + row.name + "?") && save("DELETE")
              }
            >
              Delete
            </button>
          )}
        </div>
      </form>
    </dialog>
  );
}
