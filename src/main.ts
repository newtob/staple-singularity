import "./ui/zod-config";
import "@fontsource/jost/latin-400.css";
import "@fontsource/jost/latin-500.css";
import "@fontsource/jost/latin-600.css";
import "./app.css";
import { mount } from "svelte";
import App from "./ui/App.svelte";

const target = document.getElementById("app");
if (target === null) {
  throw new Error("Missing #app mount point");
}

export const app = mount(App, { target });
