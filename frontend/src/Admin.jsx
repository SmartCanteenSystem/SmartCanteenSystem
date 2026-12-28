import {prep} from "./prep.js";
import {PhotoEditor} from "./Personal";
import {X} from "lucide-react";
import React, { useState, useRef, useEffect } from "react";
export default function Admin({ categories, edit, setEdit, mutate, load }) {
  const [photo,setPhoto]=useState(),[working,onWorking]=useState(false);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [conflict, setConflict] = useState(false);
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
      await mutate(url, method, data, row.version);
      setEdit(null);
    } catch (e) {
      setConflict(e.status === 412);
      setError(
        (method === "DELETE" ? "Delete failed. " : "Save failed. ") + e.message,
      );
    } finally {
      setBusy(false);
    }
  }
  async function reloadLatest() {
    setBusy(true);
    const snapshot = await load();
    const latest = snapshot?.[type].find((entry) => entry.id === row.id);
    if (latest) {setPhoto(undefined); setEdit({ type, row: latest });}
    else
      setError(
        snapshot
          ? "This entry was removed. Cancel to return to the menu."
          : "Refresh failed. Your draft is still here. Try again.",
      );
    setBusy(false);
  }
  function submit(e) {
    if (conflict || busy || working) {
      e.preventDefault();
      return;
    }
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    if (dish) {
      data.categoryId = Number(data.categoryId);
      data.available = !!data.available;
      data.vegetarian = !!data.vegetarian;
      data.price = Number(data.price);
      data.prepMinutes = Number(data.prepMinutes);
      if(photo!==undefined)data.photo=photo;
    }
    save(row.id ? "PUT" : "POST", data);
  }
  return (
    <dialog aria-labelledby="title" ref={ref} onCancel={e=>busy?e.preventDefault():setEdit(null)}>
      <button aria-label="Close editor" className="close-x" disabled={busy} onClick={()=>setEdit(null)}><X size={20}/></button>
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
            <PhotoEditor {...{row,photo,working,onWorking}} onPhoto={setPhoto}/>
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
              Preparation time (minutes)
              <input name="prepMinutes" type="number" min="1" max="60" step="1" required defaultValue={prep(row)} />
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
            <label>
              <input
                type="checkbox"
                name="vegetarian"
                defaultChecked={!!row.vegetarian}
              />{" "}
              Vegetarian
            </label>
          </>
        )}
        {error && <p role="alert">{error}</p>}
        {conflict && (
          <button
            type="button"
            className="mt-3"
            onClick={reloadLatest}
            disabled={busy}
          >
            Discard draft and load latest
          </button>
        )}
        <div className="flex gap-2 mt-6 flex-wrap">
          <button className="primary" disabled={busy || conflict || working}>
            Save
          </button>
          <button type="button" disabled={busy} onClick={() => setEdit(null)}>
            Cancel
          </button>
          {row.id && (
            <button
              className="danger"
              type="button"
              disabled={busy || conflict || working}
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
