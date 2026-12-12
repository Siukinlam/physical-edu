/**
 * Lightweight shared topbar Lab Switcher popover controller across all Physical Edu labs.
 * Zero dependencies; safely coexists with each lab's own app controller.
 */
(function () {
  'use strict';

  function initSwitcher() {
    var btn = document.getElementById('btn-lab-switcher');
    var pop = document.getElementById('lab-switcher-popover');
    if (!btn || !pop) return;

    function setOpen(open) {
      pop.hidden = !open;
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    }

    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      var next = pop.hidden;
      var shortcuts = document.getElementById('shortcuts-popover');
      var btnShort = document.getElementById('btn-shortcuts-help');
      if (next && shortcuts && !shortcuts.hidden) {
        shortcuts.hidden = true;
        if (btnShort) btnShort.setAttribute('aria-expanded', 'false');
      }
      setOpen(next);
    });

    document.addEventListener('click', function (e) {
      if (!pop.hidden && !pop.contains(e.target) && e.target !== btn) {
        setOpen(false);
      }
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !pop.hidden) {
        setOpen(false);
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initSwitcher);
  } else {
    initSwitcher();
  }
})();
