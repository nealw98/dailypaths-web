// Sends the "Share your experience" form (templates/submit.mjs) to the
// article-submit function. The article is kept private until the editor publishes it.
(() => {
  const form = document.querySelector('[data-submit-form]');
  if (!form) return;
  const status = form.querySelector('[role="status"]');
  const button = form.querySelector('button[type="submit"]');
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    button.disabled = true;
    status.textContent = 'Sending your article…';
    const field = name => form.elements[name].value;
    try {
      const response = await fetch(form.dataset.endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + form.dataset.key, apikey: form.dataset.key },
        body: JSON.stringify({ title: field('title'), name: field('name'), email: field('email'), text: field('text'), website: field('website'), consent: form.elements.consent.checked }),
        signal: AbortSignal.timeout(20000),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'We could not send your article. Please try again.');
      form.reset();
      status.textContent = data.message || 'Thank you. Your article was sent.';
      status.tabIndex = -1;
      status.focus();
    } catch (error) {
      status.textContent = error.name === 'TimeoutError' ? 'That took too long. Please try again.' : (error.message || 'Check your connection and try again.');
    } finally {
      button.disabled = false;
    }
  });
})();
