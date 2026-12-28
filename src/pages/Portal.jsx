import { useEffect, useState } from "react";

/* Hosts a portal inside React. Each portal draws into #app and signs out with a full page load. */
export default function Portal({ load }) {
  const [error, setError] = useState("");

  useEffect(() => {
    import("exceljs")
      .then(m => { window.ExcelJS = m.default; return load(); })
      .catch(e => setError(e.message));
  }, [load]);

  return (
    <>
      {error && <div className="alert bad">{error}</div>}
      <div id="app">
        <div className="boot"><div className="boot-in"><div className="boot-logo" /><div className="sk" /><div className="sk s" /></div></div>
      </div>
    </>
  );
}
