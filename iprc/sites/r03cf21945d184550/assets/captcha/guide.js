(() => {
  const button = document.getElementById('copy-guide');
  const source = document.getElementById('guide-source');
  const label = button.textContent;
  let timer;
  button.addEventListener('click', async () => {
    clearTimeout(timer);
    try {
      await navigator.clipboard.writeText(source.value);
      button.textContent = '已复制';
      source.hidden = true;
    } catch {
      button.textContent = '请手动复制';
      source.hidden = false;
      source.focus();
      source.select();
    }
    timer = setTimeout(() => { button.textContent = label; }, 2400);
  });
})();
