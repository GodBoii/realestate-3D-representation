export function floorTooltip(container, canvas) {
  const tip = document.createElement("div");
  tip.className = "map-floor";
  tip.hidden = true;
  container.append(tip);
  function hide() {
    tip.hidden = true;
    canvas.style.cursor = "";
  }
  canvas.addEventListener("pointerleave", hide);
  canvas.addEventListener("wheel", hide, { passive: true });
  return {
    hide,
    show(x, y, text, clickable) {
      if (tip.textContent !== text) tip.textContent = text;
      tip.hidden = false;
      tip.style.left =
        Math.min(x + 14, container.clientWidth - tip.offsetWidth - 8) + "px";
      tip.style.top = Math.max(8, y - 42) + "px";
      canvas.style.cursor = clickable ? "pointer" : "";
    },
  };
}
