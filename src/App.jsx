import Login from "./pages/Login.jsx";
import Portal from "./pages/Portal.jsx";

const PORTALS = {
  "/admin": () => import("./portals/admin.js"),
  "/vp": () => import("./portals/vp.js"),
  "/teacher": () => import("./portals/teacher.js"),
};

export default function App() {
  const load = PORTALS[location.pathname.replace(/\/$/, "")];
  return load ? <Portal load={load} /> : <Login />;
}
