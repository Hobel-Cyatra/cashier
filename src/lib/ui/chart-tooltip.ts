// Charts position tooltips within the chart holder, which can extend past the viewport.
export function fitChartTooltips(holder: HTMLElement) {
  function fit() {
    const { clientWidth: width, clientHeight: height } = document.documentElement;
    if (!width || !height) return;
    for (const tooltip of holder.querySelectorAll<HTMLElement>('[role="tooltip"]')) {
      const rect = tooltip.getBoundingClientRect();
      if (!rect.width || !rect.height) continue;
      const dx = Math.max(8, Math.min(rect.left, width - rect.width - 8)) - rect.left;
      const dy = Math.max(8, Math.min(rect.top, height - rect.height - 8)) - rect.top;
      if (Math.abs(dx) > 0.5)
        tooltip.style.left = `${(parseFloat(tooltip.style.left) || 0) + dx}px`;
      if (Math.abs(dy) > 0.5) tooltip.style.top = `${(parseFloat(tooltip.style.top) || 0) + dy}px`;
    }
  }
  const observer = new MutationObserver(fit);
  observer.observe(holder, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ['style', 'class'],
  });
  window.addEventListener('resize', fit);
  window.addEventListener('scroll', fit, true);
  fit();
  return () => {
    observer.disconnect();
    window.removeEventListener('resize', fit);
    window.removeEventListener('scroll', fit, true);
  };
}
