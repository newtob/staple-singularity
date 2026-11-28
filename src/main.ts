import { mount } from "svelte";
import App from "./App.svelte";

const target = document.getElementById("app");
if (target === null) {
  throw new Error("Missing #app mount point");
}

export const app = mount(App, { target });
