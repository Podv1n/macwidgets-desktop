import { createRoot } from "react-dom/client";
import "./styles.css";
import "./settings.css";
import WidgetHost from "./WidgetHost";
import Gallery from "./Gallery";

const hash = location.hash.replace(/^#/, "");
const [route, arg] = hash.split("/");

if (route === "settings") {
  document.body.classList.add("settings-body");
}

createRoot(document.getElementById("root")!).render(
  route === "settings" ? <Gallery initialWidget={arg} /> : <WidgetHost id={arg ?? ""} />
);
