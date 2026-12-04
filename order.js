(() => {
  const section = document.querySelector('#order');
  const get = id => section.querySelector('#order-' + id);
  const form = get('form');
  const builder = get('builder');
  const receiptPanel = get('receipt');
  const start = get('start');
  const next = get('next');
  const back = get('back');
  const retry = get('retry');
  const error = get('error');
  const steps = [...form.querySelectorAll('[data-order-step]')];
  const progress = [...form.querySelectorAll('.order-progress li')];
  const rubles = new Intl.NumberFormat('ru-RU');
  const money = amount => rubles.format(amount) + ' ₽';
  const draftKey = 'made-by-neex:order-v1';
  const orderEndpoint = document.querySelector('meta[name="order-api-url"]')?.content || 'api/orders';
  const referencePicks = [...document.querySelectorAll('.reference-pick')];
  const referenceParam = new URLSearchParams(location.search).get('reference');
  const savedFields = ['business', 'brief', 'blocks', 'deadline', 'examples', 'materials'];
  let catalog;
  let step = 0;
  let receipt;
  let submission;
  let retryKey;
  let busy = false;
  let customBlocks = false;
  let invalidField;

  function showError(text = '', field) {
    if (invalidField !== field && invalidField) {
      invalidField.removeAttribute('aria-invalid');
      invalidField.removeAttribute('aria-describedby');
    }
    invalidField = field;
    if (field) {
      field.setAttribute('aria-invalid', 'true');
      field.setAttribute('aria-describedby', error.id);
    }
    error.textContent = text;
    error.hidden = !text;
  }

  function readDraft() {
    try { return JSON.parse(localStorage.getItem(draftKey)) || {}; }
    catch { return {}; }
  }

  function persist() {
    const {name, telegram, whatsapp, ...draft} = readForm();
    try {
      const referenceApplied = readDraft().referenceApplied || referenceParam;
      localStorage.setItem(draftKey, JSON.stringify(receipt ? {receipt, retryKey, referenceApplied} : {
        ...draft, step, customBlocks, referenceApplied,
      }));
    } catch { /* The form stays usable when storage is unavailable. */ }
  }

  function readForm() {
    const data = new FormData(form);
    const values = Object.fromEntries([...savedFields, 'name', 'telegram', 'whatsapp'].map(key => [key, data.get(key).trim()]));
    return {
      ...values, kind: data.get('kind'), options: data.getAll('options'),
      references: data.getAll('references'), priority: data.has('priority'),
    };
  }

  function drawCatalog(draft) {
    const kindList = get('kinds');
    for (const [id, item] of Object.entries(catalog.kinds)) {
      const label = document.createElement('label');
      label.innerHTML = '<input type="radio" name="kind"><span><strong></strong><small></small></span><span class="order-price"></span>';
      const field = label.querySelector('input');
      field.value = id;
      field.checked = id === (catalog.kinds[draft.kind] ? draft.kind : 'landing');
      label.querySelector('strong').textContent = item.label;
      label.querySelector('small').textContent = item.scope;
      label.querySelector('.order-price').textContent = 'от ' + money(item.price);
      kindList.append(label);
    }

    for (const [id, item] of Object.entries(catalog.options)) {
      const row = document.createElement('div');
      row.className = 'order-option';
      row.innerHTML = '<label><input type="checkbox" name="options"><span></span><span class="order-price"></span></label><button type="button" aria-expanded="false">?</button><p hidden></p>';
      const field = row.querySelector('input');
      field.value = id;
      field.checked = Array.isArray(draft.options) && draft.options.includes(id);
      field.nextElementSibling.textContent = item.label;
      row.querySelector('.order-price').textContent = '+' + money(item.price);
      const help = row.querySelector('button');
      const description = row.querySelector('p');
      description.id = 'order-option-' + id;
      description.textContent = item.description;
      help.setAttribute('aria-controls', description.id);
      help.setAttribute('aria-label', 'Что входит: ' + item.label);
      help.addEventListener('click', () => {
        description.hidden = !description.hidden;
        help.setAttribute('aria-expanded', String(!description.hidden));
      });
      get('options').append(row);
    }

    const refs = new Set(Array.isArray(draft.references) ? draft.references : []);
    if (draft.references == null) {
      for (const pick of referencePicks) {
        if (pick.getAttribute('aria-pressed') === 'true') refs.add(pick.dataset.referenceId);
      }
    }
    if (referenceParam && draft.referenceApplied !== referenceParam) refs.add(referenceParam);
    for (const [id, title] of Object.entries(catalog.references)) {
      const row = document.createElement('div');
      row.className = 'order-reference';
      row.innerHTML = '<label><input type="checkbox" name="references"><span></span></label>';
      const field = row.querySelector('input');
      field.value = id;
      field.checked = refs.has(id);
      field.nextElementSibling.textContent = title;
      const pick = referencePicks.find(item => item.dataset.referenceId === id);
      const link = pick?.closest('.catalog-item').querySelector('.reference-source').cloneNode(true);
      if (link) {
        link.className = '';
        link.textContent = 'Посмотреть';
        link.setAttribute('aria-label', 'Посмотреть ' + title);
        row.append(link);
      }
      get('references').append(row);
    }
    form.elements.priority.checked = draft.priority === true;
    for (const key of savedFields) {
      if (typeof draft[key] === 'string') form.elements[key].value = draft[key];
    }
    customBlocks = draft.customBlocks === true;
    if (!customBlocks) form.elements.blocks.value = catalog.kinds[readForm().kind].blocks;
  }

  function renderQuote() {
    const data = readForm();
    const kind = catalog.kinds[data.kind];
    const lines = [[kind.label, kind.price]];
    for (const id of data.options) {
      const item = catalog.options[id];
      lines.push([item.label, item.price]);
    }
    const subtotal = lines.reduce((total, [, price]) => total + price, 0);
    const surcharge = data.priority ? Math.round(subtotal * catalog.priorityPercent / 100) : 0;
    if (surcharge) lines.push(['Приоритет +' + catalog.priorityPercent + '%', surcharge]);
    const total = subtotal + surcharge;
    get('line-items').replaceChildren(...lines.map(([label, price]) => {
      const line = document.createElement('div');
      const title = document.createElement('dt');
      const amount = document.createElement('dd');
      title.textContent = label;
      amount.textContent = money(price);
      line.append(title, amount);
      return line;
    }));
    const eta = data.priority ? '5 дней' : '1,5–2 недели';
    get('total').value = money(total);
    get('mobile-total').textContent = 'Смета ' + money(total) + ' · ' + eta;
    get('eta').textContent = eta + ' с согласованной даты начала';
    get('reference-count').textContent = data.references.length ? '· ' + data.references.length : '';
  }

  function showStep(index, focus) {
    step = index;
    steps.forEach((panel, position) => { panel.hidden = position !== index; });
    progress.forEach((item, position) => {
      if (position === index) item.setAttribute('aria-current', 'step');
      else item.removeAttribute('aria-current');
    });
    back.hidden = index === 0;
    next.textContent = index === steps.length - 1 ? 'Отправить заявку' : 'Далее';
    showError();
    if (focus) {
      const heading = steps[index].querySelector('h3');
      heading.focus({preventScroll: true});
      builder.scrollIntoView({block: 'start'});
    }
    persist();
  }

  const statuses = {
    sent: 'Заявка отправлена. Я отвечу по указанному контакту в течение двух рабочих дней.',
    local: 'Заявка сохранена в локальной версии. Доставка в Telegram пока не настроена.',
    rejected: 'Заявка сохранена. Telegram отклонил уведомление. Можно повторить отправку.',
    unknown: 'Заявка сохранена. Подтверждение доставки в Telegram не получено.',
    partial: 'Заявка сохранена и доставлена в Telegram.',
  };

  function showReceipt(focus) {
    builder.hidden = true;
    start.hidden = true;
    receiptPanel.hidden = false;
    const canRetry = receipt.delivery === 'rejected' && !!retryKey;
    const status = receipt.delivery === 'rejected' && !canRetry
      ? 'Заявка сохранена. Telegram отклонил уведомление. Напишите нам в Telegram и укажите номер заявки.'
      : statuses[receipt.delivery];
    get('receipt-details').textContent =
      '№ ' + receipt.number + ' · ' + money(receipt.total) + '. ' + status;
    retry.hidden = !canRetry;
    if (focus) {
      receiptPanel.querySelector('h3').focus({preventScroll: true});
      receiptPanel.scrollIntoView();
    }
  }

  async function openOrder() {
    start.disabled = true;
    get('start-status').textContent = '';
    try {
      if (!catalog) {
        const response = await fetch('order-catalog.json');
        if (!response.ok) throw new Error();
        catalog = await response.json();
        const draft = readDraft();
        drawCatalog(draft);
        receipt = draft.receipt;
        retryKey = /^[a-f0-9]{32}$/.test(draft.retryKey) ? draft.retryKey : undefined;
        step = Number.isInteger(draft.step) && draft.step >= 0 && draft.step < steps.length ? draft.step : 0;
      }
      if (receipt) {
        showReceipt(true);
        return;
      }
      start.hidden = true;
      builder.hidden = false;
      renderQuote();
      showStep(step, true);
    } catch {
      get('start-status').textContent = 'Конструктор не загрузился. Проверьте подключение и попробуйте снова.';
    } finally { start.disabled = false; }
  }

  function validateStep(data) {
    const fail = (name, text) => {
      const field = form.elements[name];
      showError(text, field);
      field.focus();
      return false;
    };
    if (step === 1 && !data.brief) return fail('brief', 'Опишите задачу в нескольких словах.');
    if (step !== 2) return true;
    if (!data.name) return fail('name', 'Укажите имя.');
    if (!data.telegram && !data.whatsapp) return fail('telegram', 'Оставьте Telegram или WhatsApp.');
    if (data.telegram && !/^(?:@|(?:https:\/\/)?t\.me\/)?[A-Za-z][A-Za-z0-9_]{4,31}\/?$/.test(data.telegram)) {
      return fail('telegram', 'Проверьте имя пользователя или ссылку Telegram.');
    }
    if (data.whatsapp && !/^[1-9][0-9]{7,14}$/.test(data.whatsapp.replace(/[\s()+-]/g, ''))) {
      return fail('whatsapp', 'Укажите номер WhatsApp с кодом страны.');
    }
    return true;
  }

  async function sendOrder(data) {
    if (busy || (receipt && !retryKey)) return;
    const button = receipt ? retry : next;
    const label = button.textContent;
    let timeout;
    busy = next.disabled = back.disabled = retry.disabled = true;
    button.textContent = 'Отправляю…';
    showError();
    try {
      const body = receipt ? '{"retry":true}' : JSON.stringify({
        ...data, confirmation_url: form.elements.confirmation_url?.value || '',
      });
      if (!receipt && submission?.body !== body) {
        const bytes = crypto.getRandomValues(new Uint8Array(16));
        const key = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
        submission = {body, key};
      }
      const controller = new AbortController();
      timeout = setTimeout(() => controller.abort(), 25000);
      const key = receipt ? retryKey : submission.key;
      const response = await fetch(orderEndpoint, {
        method: 'POST',
        headers: {'Content-Type': 'application/json', 'Idempotency-Key': key},
        body,
        signal: controller.signal,
      });
      if (!(response.headers.get('content-type') || '').includes('application/json')) throw new Error();
      const result = await response.json();
      if (!response.ok) {
        if (receipt) get('receipt-details').textContent = '№ ' + receipt.number + '. ' + result.error;
        else showError(result.error);
        return;
      }
      receipt = result;
      retryKey = result.delivery === 'rejected' ? key : undefined;
      persist();
      showReceipt(true);
    } catch {
      const text = 'Не удалось подтвердить отправку. Повторите попытку. Если сайт открыт внутри Telegram, попробуйте открыть его в обычном браузере.';
      if (receipt) get('receipt-details').textContent = '№ ' + receipt.number + '. ' + text;
      else showError(text);
    } finally {
      clearTimeout(timeout);
      button.textContent = label;
      busy = next.disabled = back.disabled = retry.disabled = false;
    }
  }

  start.addEventListener('click', openOrder);
  form.addEventListener('input', event => {
    if (event.target.name === 'blocks') customBlocks = true;
    if (event.target.name === 'kind' && !customBlocks) form.elements.blocks.value = catalog.kinds[event.target.value].blocks;
    showError();
    renderQuote();
    persist();
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    const data = readForm();
    if (!validateStep(data)) return;
    if (step < steps.length - 1) showStep(step + 1, true);
    else sendOrder(data);
  });
  back.addEventListener('click', () => showStep(step - 1, true));
  retry.addEventListener('click', () => sendOrder());
  get('reset').addEventListener('click', () => {
    if (busy) return;
    receipt = submission = retryKey = undefined;
    form.reset();
    form.querySelector('[name="kind"][value="landing"]').checked = true;
    for (const field of form.querySelectorAll('[type="checkbox"]')) field.checked = false;
    for (const key of [...savedFields, 'name', 'telegram', 'whatsapp']) form.elements[key].value = '';
    customBlocks = false;
    form.elements.blocks.value = catalog.kinds.landing.blocks;
    receiptPanel.hidden = true;
    builder.hidden = false;
    renderQuote();
    showStep(0, true);
  });

  if (location.hash === '#order' && readDraft().receipt) openOrder();
})();
