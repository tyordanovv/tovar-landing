/**
 * Pilot application form. With PUBLIC_FORM_ENDPOINT set, it posts JSON there and
 * confirms only after a 2xx response. Without an endpoint it prepares an email
 * the visitor can send or copy; it never claims a message was sent.
 */
export function initPilotForm() {
  const form = document.querySelector<HTMLFormElement>('[data-pilot-form]');
  if (!form) return;
  const box = form.parentElement!;
  const done = box.querySelector<HTMLElement>('[data-done]')!;
  const endpoint = form.dataset.endpoint || '';
  const email = (form.querySelector('.pform__alt a') as HTMLAnchorElement | null)?.textContent?.trim() || '';

  const fields: [string, () => boolean][] = [
    ['p-name', () => (form.elements.namedItem('name') as HTMLInputElement).value.trim().length > 1],
    ['p-email', () => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test((form.elements.namedItem('email') as HTMLInputElement).value.trim())],
    ['p-company', () => (form.elements.namedItem('company') as HTMLInputElement).value.trim().length > 1],
    ['p-fleet', () => (form.elements.namedItem('fleet') as HTMLSelectElement).value !== ''],
    ['p-role', () => !!form.querySelector('input[name="role"]:checked')],
    ['p-consent', () => (form.elements.namedItem('consent') as HTMLInputElement).checked],
  ];
  const check = (id: string, ok: boolean) => {
    const err = document.getElementById(`${id}-err`);
    if (err) err.hidden = ok;
    document.getElementById(id)?.setAttribute('aria-invalid', String(!ok));
    return ok;
  };
  const validate = () => {
    let firstBad: string | null = null;
    for (const [id, test] of fields) if (!check(id, test()) && !firstBad) firstBad = id;
    return firstBad;
  };
  // Re-check a field as soon as the visitor fixes it.
  form.addEventListener('input', (e) => {
    const t = e.target as HTMLElement;
    const id = t.getAttribute('name') === 'role' ? 'p-role' : t.id;
    const f = fields.find(([fid]) => fid === id);
    if (f && document.getElementById(`${id}-err`)?.hidden === false) check(id, f[1]());
  });

  const data = () => {
    const fd = new FormData(form);
    return {
      name: String(fd.get('name') || '').trim(),
      email: String(fd.get('email') || '').trim(),
      company: String(fd.get('company') || '').trim(),
      fleet: String(fd.get('fleet') || ''),
      role: String(fd.get('role') || ''),
      lanes: String(fd.get('lanes') || '').trim(),
    };
  };
  const show = (title: string, text: string, mail?: { body: string; subject: string }) => {
    done.querySelector('[data-done-title]')!.textContent = title;
    done.querySelector('[data-done-text]')!.textContent = text;
    const mailBox = done.querySelector<HTMLElement>('[data-done-mail]')!;
    mailBox.hidden = !mail;
    if (mail) {
      done.querySelector('[data-done-body]')!.textContent = mail.body;
      (done.querySelector('[data-done-link]') as HTMLAnchorElement).href =
        `mailto:${email}?subject=${encodeURIComponent(mail.subject)}&body=${encodeURIComponent(mail.body)}`;
    }
    form.hidden = true;
    done.hidden = false;
    done.focus();
  };

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const bad = validate();
    if (bad) {
      const el = document.getElementById(bad);
      (el?.matches('fieldset') ? el.querySelector<HTMLInputElement>('input') : el)?.focus();
      return;
    }
    const d = data();
    const subject = `Pilot application: ${d.company}`;
    const body = [
      `Name: ${d.name}`, `Email: ${d.email}`, `Company: ${d.company}`, `Fleet: ${d.fleet}`,
      `Role: ${d.role}`, `Main lanes: ${d.lanes || 'not given'}`, '', 'I agree that Tovar may contact me about the pilot.',
    ].join('\n');

    if (!endpoint) {
      show('Your application is ready to send', `Send it from your email app, or copy the text and email it to ${email}.`, { body, subject });
      return;
    }
    const submit = form.querySelector<HTMLButtonElement>('.pform__submit')!;
    submit.setAttribute('aria-busy', 'true');
    submit.querySelector('span')!.textContent = 'Sending…';
    try {
      const res = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ ...d, _subject: subject }) });
      if (!res.ok) throw new Error(String(res.status));
      show('Application sent', `Thanks, ${d.name.split(' ')[0]}. We will reply to ${d.email} about the next pilot slot.`);
    } catch {
      show('We could not send the form', `Nothing was sent. Email the application to ${email} instead; the text is ready below.`, { body, subject });
    } finally {
      submit.removeAttribute('aria-busy');
      submit.querySelector('span')!.textContent = 'Apply for the pilot';
    }
  });

  done.querySelector('[data-again]')?.addEventListener('click', () => { done.hidden = true; form.hidden = false; form.querySelector<HTMLInputElement>('#p-name')?.focus(); });
  done.querySelector('[data-copy]')?.addEventListener('click', async (e) => {
    const btn = e.currentTarget as HTMLButtonElement;
    const label = btn.querySelector('span')!;
    try {
      await navigator.clipboard.writeText(`To: ${email}\n\n${done.querySelector('[data-done-body]')!.textContent}`);
      label.textContent = 'Copied';
    } catch {
      label.textContent = 'Select the text above to copy it';
    }
    setTimeout(() => { label.textContent = 'Copy text'; }, 2400);
  });
}
