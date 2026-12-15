(function () {
  const confirmInput = document.querySelector('[data-confirm-tail]');
  if (confirmInput) {
    const expected = confirmInput.getAttribute('data-confirm-tail');
    const button = document.querySelector('[data-confirm-button]');
    const hint = document.querySelector('[data-confirm-hint]');
    const update = () => {
      const ok = confirmInput.value.trim().toLowerCase() === expected.toLowerCase();
      if (button) button.classList.toggle('disabled', !ok);
      if (hint) hint.textContent = ok ? '尾号匹配，可以继续核对迁移清单。' : `请输入目标地址最后 8 位：${expected}`;
    };
    confirmInput.addEventListener('input', update);
    if (button) {
      button.addEventListener('click', (event) => {
        if (button.classList.contains('disabled')) event.preventDefault();
      });
    }
    update();
  }

  const selectable = document.querySelectorAll('[data-migrate-check]');
  const countNode = document.querySelector('[data-selected-count]');
  if (selectable.length && countNode) {
    const updateCount = () => {
      let count = 0;
      selectable.forEach((input) => { if (input.checked) count += Number(input.dataset.count || 1); });
      countNode.textContent = String(count);
    };
    selectable.forEach((input) => input.addEventListener('change', updateCount));
    updateCount();
  }


  document.querySelectorAll('[data-tabs]').forEach((tabs) => {
    const scope = tabs.closest('section') || document;
    tabs.querySelectorAll('[data-tab]').forEach((tab) => {
      tab.addEventListener('click', () => {
        const name = tab.getAttribute('data-tab');
        tabs.querySelectorAll('[data-tab]').forEach((item) => item.classList.toggle('active', item === tab));
        scope.querySelectorAll('[data-tab-pane]').forEach((pane) => {
          pane.hidden = pane.getAttribute('data-tab-pane') !== name;
        });
      });
    });
  });

  document.querySelectorAll('[data-copy]').forEach((button) => {
    button.addEventListener('click', async () => {
      const text = button.getAttribute('data-copy') || '';
      try {
        await navigator.clipboard.writeText(text);
        const old = button.textContent;
        button.textContent = '已复制';
        setTimeout(() => { button.textContent = old; }, 1200);
      } catch (_) {
        button.textContent = '复制失败';
      }
    });
  });
})();
