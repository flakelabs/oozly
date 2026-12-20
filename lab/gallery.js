import { replayExamples } from "./interactions.js";
let loading;
function template() {
  if (!loading)
    loading = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "./examples.js";
      script.onload = () => resolve(window.oozlyExample);
      script.onerror = () => {
        loading = undefined;
        script.remove();
        reject(new Error("Example failed to load"));
      };
      document.head.append(script);
    });
  return loading;
}
for (const article of document.querySelectorAll(".tests article")) {
  const bar = document.createElement("div");
  bar.className = "example-actions";
  bar.innerHTML =
    '<button>Replay</button><button>Copy HTML</button><a href="https://github.com/flakelabs/oozly/blob/main/lab/interactions.js">Source ↗</a>';
  const [play, copy] = bar.querySelectorAll("button");
  article.append(bar);
  play.onclick = replayExamples[article.id];
  copy.onclick = async () => {
    copy.disabled = true;
    const output = article.querySelector("output");
    try {
      const text = (await template()).replace("__example__", article.id);
      try {
        await navigator.clipboard.writeText(text);
        output.textContent = "HTML copied";
      } catch {
        const dialog = document.querySelector("#fallback");
        dialog.querySelector("h2").textContent = "Copy this HTML";
        const textarea = dialog.querySelector("textarea");
        textarea.value = text;
        dialog.showModal();
        textarea.select();
      }
    } catch {
      output.textContent = "Couldn’t load the example. Try again.";
    } finally {
      copy.disabled = false;
    }
  };
}
