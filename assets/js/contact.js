/* Contact form: validate, save the enquiry to DRVN's Google Sheet, then show the full-screen thank-you.
   The Sheet side is a small Google Apps Script web app (see DRVN_Enquiries_AppsScript.gs). Until its URL is set
   below, the form falls back to the old behaviour: a pre-filled email to hello@drvn.social. */
(() => {
  const ENDPOINT = 'https://script.google.com/macros/s/AKfycbzi_KRjV0JlIdyn-ZRDWlhXXZrSLH-GX1IRANON8fQAZK-tK-5B08Q2X80_gfIAq4_XTg/exec';   // Google Apps Script web app (DRVN Website Enquiries sheet)
  const f = document.getElementById('cform'); if (!f) return;
  const err = document.getElementById('cformErr'), btn = f.querySelector('[type=submit]');
  const thanks = document.getElementById('cthanks'), thanksName = document.getElementById('cthanksName');
  const opened = Date.now();
  // wording typical of people selling to us rather than buying (keep in step with PITCH_RE in the Sheet's Apps Script)
  const PITCH = /white[\s-]?label|outsourc|backlink|guest post|\bseo services\b|first page of google|own the domain|domain name|qualified (meetings|appointments|calls)|meetings in your first|for agencies|agency owners|b2b growth|growth engine|cold (email|outreach)|appointment setting|offshore|virtual assistants?\b|app development services|book(ing)? (more )?meetings for you/i;
  // spam trap: a field people never see, which bots fill in
  const hp = document.createElement('div'); hp.className = 'cform__hp'; hp.setAttribute('aria-hidden', 'true');
  hp.innerHTML = '<label>Leave this empty<input type="text" name="company_url" tabindex="-1" autocomplete="off"></label>';
  f.appendChild(hp);

  const showThanks = first => {
    if (first) thanksName.textContent = `Thanks for your enquiry, ${first}.`;
    thanks.hidden = false; document.documentElement.classList.add('is-thanks');
    requestAnimationFrame(() => requestAnimationFrame(() => thanks.classList.add('is-on')));
    thanks.tabIndex = -1; thanks.focus({ preventScroll: true });   // screen readers land on the message; no focus ring on a button
    f.reset();
  };
  // someone has started filling in the form: lets Meta retarget people who began an enquiry but never sent it
  let started = false;
  f.addEventListener('focusin', () => {
    if (started) return; started = true;
    if (window.fbq) fbq('trackCustom', 'StartEnquiry');
    if (typeof gtag === 'function') { gtag('config', 'G-N9BXJ3H8LM', { send_page_view: false }); gtag('event', 'form_start', { send_to: 'G-N9BXJ3H8LM', form_id: 'cform' }); }
  });
  const setBusy = on => { f.classList.toggle('is-busy', on); btn.disabled = on; btn.setAttribute('aria-busy', String(on)); };

  f.addEventListener('submit', async e => {
    e.preventDefault();
    if (f.classList.contains('is-busy')) return;
    const d = new FormData(f), miss = [];
    if (!d.get('name')?.trim()) miss.push('your name');
    if (!d.get('business')?.trim()) miss.push('your business name');
    if (!d.get('budget')) miss.push('your monthly investment');
    const em = d.get('email')?.trim(); if (!em || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) miss.push('a valid email');
    if (!d.get('consent')) miss.push('consent to be contacted');
    const bf = f.querySelector('.bfield'); if (bf) { bf.classList.toggle('is-bad', !d.get('budget')); if (!d.get('budget')) bf.open = true; }
    f.querySelectorAll('[required]').forEach(i => i.closest('.field, .cform__consent')?.classList.toggle('is-bad', i.type === 'radio' ? false : i.type === 'checkbox' ? !i.checked : !i.value.trim()));
    if (miss.length) { err.textContent = 'Please add ' + miss.join(', ') + '.'; err.hidden = false; return; }
    err.hidden = true;
    const first = String(d.get('name')).trim().split(/\s+/)[0];
    const services = d.getAll('services');
    // where they first landed this visit (keeps fbclid / gclid / utm when they reach this page via a case study)
    let land = ''; try { land = sessionStorage.getItem('drvn-land') || ''; } catch (x) {}
    const page = land && land !== location.href ? location.href + ' | landed: ' + land : location.href;
    const business = d.get('business')?.trim();

    if (!ENDPOINT) {   // not connected to the Sheet yet: hand over to the visitor's email app, as before
      if (window.fbq) fbq('track', 'Lead');
      if (typeof gtag === 'function') { gtag('event', 'conversion', {send_to: 'AW-11467728870/sj3gCMiN8bEdEObPntwq'}); gtag('config', 'G-N9BXJ3H8LM', { send_page_view: false }); gtag('event', 'generate_lead', { send_to: 'G-N9BXJ3H8LM', form_id: 'cform', services: services.join(', ') }); }
      const lines = [
        `Name: ${d.get('name')}${d.get('role') ? ' (' + d.get('role') + ')' : ''}`,
        `Business: ${d.get('business')}`, d.get('website') && `Website/social: ${d.get('website')}`,
        d.get('industry') && `Industry: ${d.get('industry')}`, d.get('budget') && `Monthly investment: ${d.get('budget')}`,
        `Email: ${em}`, d.get('phone') && `Phone: ${d.get('phone')}`,
        services.length && `Interested in: ${services.join(', ')}`, '', d.get('message') || ''
      ].filter(x => x !== false && x !== null && x !== undefined && x !== '' || x === '');
      location.href = `mailto:hello@drvn.social?subject=${encodeURIComponent('New enquiry: ' + (d.get('business') || d.get('name')))}&body=${encodeURIComponent(lines.join('\n'))}`;
      showThanks(first); return;
    }

    // bots: filled the hidden field, or submitted faster than a person could type. Pretend it worked, save nothing.
    if (d.get('company_url') || Date.now() - opened < 3000) { showThanks(first); return; }
    const eventId = 'lead-' + Date.now() + '-' + Math.random().toString(36).slice(2, 10);
    // sales pitches (agencies, domain sellers, outsourcers...) still reach the Sheet, but aren't counted as leads by the ads,
    // so Meta and Google don't learn to find more of them
    const pitch = PITCH.test([d.get('message'), d.get('website')].join(' '));
    const payload = {
      name: d.get('name'), role: d.get('role'), business, website: d.get('website'),
      industry: d.get('industry'), budget: d.get('budget'), email: em, phone: d.get('phone'),
      services, message: d.get('message'), consent: !!d.get('consent'), page, hp: d.get('company_url') || '',
      // for Meta's Conversions API (sent from the Sheet script): one shared ID so the browser pixel and the server count this lead once
      eid: eventId, pitch, ua: navigator.userAgent, fbp: (document.cookie.match(/(?:^|;\s*)_fbp=([^;]+)/) || [])[1] || ''
    };
    setBusy(true);
    try {
      // text/plain keeps this a "simple" request, which Apps Script accepts from another site without extra setup
      const r = await fetch(ENDPOINT, { method: 'POST', body: JSON.stringify(payload), headers: { 'Content-Type': 'text/plain;charset=utf-8' } });
      const j = await r.json();
      if (!j.ok) throw new Error(j.error || 'not saved');
      if (window.fbq && !pitch) fbq('track', 'Lead', {}, { eventID: eventId });
      if (typeof gtag === 'function' && !pitch) { gtag('event', 'conversion', {send_to: 'AW-11467728870/sj3gCMiN8bEdEObPntwq'}); gtag('config', 'G-N9BXJ3H8LM', { send_page_view: false }); gtag('event', 'generate_lead', { send_to: 'G-N9BXJ3H8LM', form_id: 'cform', services: services.join(', ') }); }   // only once the enquiry is definitely saved
      showThanks(first);
    } catch (x) {
      err.innerHTML = 'Sorry, that didn’t send. Please try again, or email us at <a href="mailto:hello@drvn.social">hello@drvn.social</a>.';
      err.hidden = false;
    } finally { setBusy(false); }
  });
  f.addEventListener('input', e => e.target.closest('.is-bad')?.classList.remove('is-bad'));
  f.addEventListener('change', e => e.target.closest('.is-bad')?.classList.remove('is-bad'));
  // show the chosen budget on the closed bar
  f.addEventListener('change', e => { if (e.target.name === 'budget') { const v = f.querySelector('.bfield__v'); if (v) v.textContent = e.target.closest('.svc').textContent.trim(); setTimeout(() => { const bf = f.querySelector('.bfield'); if (bf) bf.open = false; }, 350); } });
  addEventListener('keydown', e => { if (e.key === 'Escape' && thanks && !thanks.hidden) location.href = '/'; });
})();
