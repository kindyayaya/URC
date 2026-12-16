/* Shared presentation controls. No authentication or data writes. */
(() => {
  const dirty = new WeakSet();
  const formOf = e => e.target instanceof Element ? e.target.closest('dialog form') : null;
  for (const type of ['input', 'change', 'paste']) document.addEventListener(type, e => {
    const form = formOf(e); if (form) dirty.add(form);
  }, true);
  for (const type of ['reset', 'urc:clean']) document.addEventListener(type, e => {
    const form = formOf(e); if (form) dirty.delete(form);
  }, true);
  function requestClose(dialog) {
    if (!dialog?.open || dialog.urcBusy?.()) return;
    const hasDraft = dialog.urcDirty?.() || [...dialog.querySelectorAll('form')].some(f => dirty.has(f));
    if (hasDraft && !window.confirm('尚有未儲存或未送出的內容，確定關閉？')) return;
    for (const form of dialog.querySelectorAll('form')) dirty.delete(form);
    if(dialog.urcClose)dialog.urcClose();else dialog.close();
  }
  function outside(e, dialog) {
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  }
  let pressedBackdrop = null;
  document.addEventListener('pointerdown', e => {
    const d = e.target;
    pressedBackdrop = d instanceof HTMLDialogElement && d.open && e.button === 0 && outside(e,d) ? d : null;
  }, true);
  document.addEventListener('pointercancel', () => { pressedBackdrop = null; }, true);
  document.addEventListener('click', e => {
    const d = pressedBackdrop; pressedBackdrop = null;
    if (d && e.target === d && outside(e,d)) {
      e.preventDefault(); e.stopImmediatePropagation(); requestClose(d); return;
    }
    const b = e.target instanceof Element && e.target.closest('dialog button.close[data-close],dialog button.close[data-dismiss]');
    if (b) { e.preventDefault(); e.stopImmediatePropagation(); requestClose(b.closest('dialog')); }
  }, true);
  document.addEventListener('cancel', e => {
    if (e.target instanceof HTMLDialogElement) { e.preventDefault(); requestClose(e.target); }
  }, true);
  // Clear typed credentials after closing the login dialog (not persisted by these controls).
  document.addEventListener('close', e => {
    if (e.target.id === 'access' && !e.target.open) {
      const p = e.target.querySelector('#player-password'); if (p) p.value = '';
      for (const f of e.target.querySelectorAll('form')) dirty.delete(f);
    }
  }, true);
})();
