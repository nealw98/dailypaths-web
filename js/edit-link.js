// "Edit this page" button. It only appears for someone who has signed in to
// the article editor (/editor/) in this browser, so readers never see it.
(function () {
  var me = document.currentScript;
  if (!me) return;
  var entry = me.getAttribute('data-entry');
  var editor = me.getAttribute('data-editor') || '/editor/';
  var signedIn = me.hasAttribute('data-always');
  try { signedIn = signedIn || !!localStorage.getItem('decap-cms-user'); } catch (e) { /* storage blocked */ }
  if (!entry || !signedIn) return;
  var parts = entry.split('/');
  var a = document.createElement('a');
  a.href = editor + '#/collections/' + parts[0] + '/entries/' + parts[1];
  a.textContent = 'Edit this page';
  a.className = 'dp-edit-link';
  a.setAttribute('style', 'position:fixed;right:16px;bottom:16px;z-index:1000;background:#3a6b5c;color:#fff;' +
    'padding:12px 18px;border-radius:999px;font:600 15px/1 system-ui,-apple-system,sans-serif;text-decoration:none;' +
    'box-shadow:0 4px 14px rgba(0,0,0,.18)');
  document.body.appendChild(a);
})();
