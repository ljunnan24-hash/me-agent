export function mountVisit(groups, onPick) {
  const host = document.getElementById("visit");
  if (!groups?.length) return;
  const list = host.querySelector(".visit-questions");
  const key = "me-agent-visit-group-v1";
  let index = 0;
  try {
    const last = Number(sessionStorage.getItem(key) ?? -1);
    if (Number.isInteger(last) && last >= -1) index = (last + 1) % groups.length;
  } catch { /* Rotating questions also works without browser storage. */ }

  function render() {
    try { sessionStorage.setItem(key, String(index)); } catch {}
    list.replaceChildren(...groups[index].map(question => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = question;
      button.onclick = () => onPick(question);
      return button;
    }));
  }
  host.querySelector(".visit-refresh").onclick = () => {
    index = (index + 1) % groups.length;
    render();
  };
  render();
  host.hidden = false;
}
