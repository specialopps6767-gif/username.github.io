// Luxxe booking form. Change prices here: [Small, Medium, Large]
const PRICES = { full: [150, 170, 200], interior: [80, 90, 100], exterior: [60, 80, 90] };
const DRAFT = 'luxxe-draft';

(() => {
    const form = document.getElementById('wizard');
    const $ = (s, c = document) => c.querySelector(s);
    const $$ = (s, c = document) => [...c.querySelectorAll(s)];
    const el = name => form.elements.namedItem(name);
    const steps = $$('.step', form);
    const next = $('#next'), back = $('#back'), error = $('#error');
    const store = {
        get: k => { try { return sessionStorage.getItem(k); } catch { return null; } },
        set: (k, v) => { try { sessionStorage.setItem(k, v); } catch {} }
    };
    let step = 0, busy = false;

    // Tap-to-choose buttons that fill in the matching field
    const chipSets = [];
    function chips(box, field, options, after) {
        options.forEach(([value, label]) => {
            const c = document.createElement('button');
            c.type = 'button'; c.className = 'chip'; c.textContent = label; c.dataset.value = value;
            c.onclick = () => { field.value = value; after?.(value); field.dispatchEvent(new Event('input', { bubbles: true })); };
            $(box).append(c);
        });
        chipSets.push([box, field]);
    }
    const syncChips = () => chipSets.forEach(([box, field]) => $$('.chip', $(box)).forEach(c => c.setAttribute('aria-pressed', c.dataset.value === field.value)));
    const options = (list, values) => { $(list).textContent = ''; values.forEach(v => $(list).append(new Option(v, v))); };

    const MODELS = {
        Toyota: ['Corolla', 'Yaris', 'Camry', 'RAV4', 'HiLux', 'Kluger', 'LandCruiser', 'Prado'],
        Mazda: ['Mazda2', 'Mazda3', 'CX-3', 'CX-5', 'CX-9', 'BT-50'],
        Ford: ['Ranger', 'Everest', 'Focus', 'Mustang'],
        Hyundai: ['i30', 'Kona', 'Tucson', 'Santa Fe'],
        Kia: ['Cerato', 'Seltos', 'Sportage', 'Sorento', 'Carnival'],
        Mitsubishi: ['ASX', 'Outlander', 'Pajero', 'Triton'],
        Nissan: ['X-Trail', 'Qashqai', 'Navara', 'Patrol'],
        Holden: ['Commodore', 'Cruze', 'Colorado'],
        Subaru: ['Impreza', 'Forester', 'Outback', 'XV']
    };
    const SUBURBS = { 'Canning Vale': '6155', 'Gosnells': '6110', 'Thornlie': '6108', 'Armadale': '6112', 'Harrisdale': '6112', 'Piara Waters': '6112', 'Southern River': '6110', 'Byford': '6122', 'Kelmscott': '6111', 'Huntingdale': '6110', 'Maddington': '6109', 'Cannington': '6107', 'Kenwick': '6107', 'Forrestdale': '6112', 'Seville Grove': '6112', 'Haynes': '6112', 'Willetton': '6155', 'Langford': '6147' };
    const postcode = s => { if (SUBURBS[s]) el('Postcode').value = SUBURBS[s]; };
    for (let y = new Date().getFullYear() + 1; y >= 1990; y--) el('Year').append(new Option(y, y));
    options('#suburbs', Object.keys(SUBURBS));
    chips('#makeChips', el('Make'), Object.keys(MODELS).map(m => [m, m]));
    chips('#suburbChips', el('Suburb'), Object.keys(SUBURBS).slice(0, 8).map(s => [s, s]), postcode);
    chips('#timeChips', el('Preferred time'), ['Morning', 'Midday', 'Afternoon', 'Flexible'].map(v => [v, v]));
    el('Preferred time').closest('label').hidden = true;
    el('Suburb').addEventListener('input', () => postcode(el('Suburb').value));
    const showModels = () => options('#models', MODELS[el('Make').value] || []);
    el('Make').addEventListener('input', showModels);

    // Exterior-only bookings don't need the interior extras
    const extras = () => {
        const outside = serviceKey() === 'exterior';
        $('#addons').hidden = outside;
        if (outside) $$('[data-addon]').forEach(c => c.checked = false);
    };
    const addons = () => $$('[data-addon]:checked').map(c => c.dataset.addon).join(', ');

    const serviceKey = () => $('[name=Service]:checked')?.dataset.key;
    const sizeIndex = () => $('[name="Vehicle size"]:checked')?.dataset.i;
    const price = () => serviceKey() && sizeIndex() ? '$' + PRICES[serviceKey()][sizeIndex()] : '';
    const niceDate = v => v ? new Date(v + 'T00:00').toLocaleDateString('en-AU', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) : '';

    function prices() {
        const k = serviceKey(), i = sizeIndex();
        $$('[data-price]').forEach(t => t.textContent = i ? '$' + PRICES[t.dataset.price][i] : 'From $' + PRICES[t.dataset.price][0]);
        $$('[data-size]').forEach(t => t.textContent = k ? '$' + PRICES[k][t.dataset.size] : '');
        extras();
        syncChips();
        $('#running').textContent = price() ? 'Base price: ' + price() + (addons() ? ' + extras to be quoted' : '') : '';
    }

    // Dates from tomorrow onwards, in the visitor's own time zone
    const t = new Date(); t.setDate(t.getDate() + 1);
    const min = [t.getFullYear(), String(t.getMonth() + 1).padStart(2, '0'), String(t.getDate()).padStart(2, '0')].join('-');
    $$('input[type=date]', form).forEach(d => d.min = min);
    const days = Array.from({ length: 14 }, (_, i) => {
        const d = new Date(t); d.setDate(d.getDate() + i);
        const iso = [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
        return [iso, d.toLocaleDateString('en-AU', { weekday: 'short', day: 'numeric', month: 'short' })];
    });
    chips('#dateChips', el('Preferred date'), days);
    el('Preferred date').closest('label').firstChild.textContent = 'Preferred date';

    function problem(field) {
        const v = field.value.trim();
        if (field.required && field.type === 'radio') return field.validity.valueMissing ? 'Please choose an option.' : '';
        if (field.required && !v) return 'Please fill in ' + (field.closest('label')?.firstChild.textContent.trim().toLowerCase() || 'this field') + '.';
        if (field.name === 'Mobile' && !/^(\+?61|0)4\d{8}$/.test(v.replace(/[\s()-]/g, ''))) return 'Enter an Australian mobile number, like 04xx xxx xxx.';
        if (!field.validity.valid) return field.dataset.error || 'Please check the ' + field.name.toLowerCase() + '.';
        return '';
    }

    function valid(i) {
        error.textContent = '';
        $$('[aria-invalid]', steps[i]).forEach(f => f.removeAttribute('aria-invalid'));
        for (const f of $$('input:not([type=hidden]):not([type=file]), select, textarea', steps[i])) {
            const msg = problem(f);
            if (msg) {
                show(i);
                error.textContent = msg;
                f.setAttribute('aria-invalid', 'true');
                f.focus();
                return false;
            }
        }
        return true;
    }

    function show(i, focus) {
        step = i;
        steps.forEach((s, n) => { s.hidden = n !== i; s.classList.toggle('enter', n === i); });
        $('#stepLabel').textContent = `Step ${i + 1} of ${steps.length}: ${steps[i].dataset.title}`;
        $('#fill').style.width = (i + 1) / steps.length * 100 + '%';
        back.hidden = i === 0;
        next.textContent = i === steps.length - 1 ? 'Send booking request' : 'Continue';
        error.textContent = '';
        if (i === steps.length - 1) summary();
        store.set(DRAFT + '-step', i);
        if (focus) { $('h2', steps[i]).focus({ preventScroll: true }); $('.book-main').scrollIntoView(); }
    }

    function condition() {
        el('Add-ons').value = addons() || 'None';
        el('Condition').value = $$('[data-cond]:checked').map(c => c.dataset.cond).join(', ') || 'Nothing ticked';
    }

    function summary() {
        condition();
        const v = n => el(n).value.trim();
        const photos = $$('#files input').length;
        const groups = [
            ['Service', 0, [['Service', v('Service')], ['Base price', price()]]],
            ['Vehicle', 1, [['Size', v('Vehicle size')], ['Car', `${v('Year')} ${v('Make')} ${v('Model')}`]]],
            ['Extras and condition', 2, [['Extras', v('Add-ons')], ['Condition', v('Condition')], ['Other', v('Other requirements') || 'None'], ['Photos', photos ? photos + ' attached' : 'None']]],
            ['Time and place', 3, [['Preferred', niceDate(v('Preferred date')) + ', ' + v('Preferred time')], ['Alternative', niceDate(v('Alternative date')) || 'None'], ['Type', v('Service type')], ['Area', v('Suburb') + ' ' + v('Postcode')]]],
            ['Your details', 4, [['Name', v('Name')], ['Mobile', v('Mobile')], ['Email', v('email')], ['Notes', v('Special requests') || 'None']]]
        ];
        const box = $('#summary');
        box.textContent = '';
        groups.forEach(([title, i, rows]) => {
            const s = document.createElement('div'); s.className = 'sum';
            const head = document.createElement('header');
            const h = document.createElement('h3'); h.textContent = title;
            const edit = document.createElement('button'); edit.type = 'button'; edit.textContent = 'Edit';
            edit.setAttribute('aria-label', 'Edit ' + title);
            edit.onclick = () => show(i, true);
            head.append(h, edit);
            const dl = document.createElement('dl');
            rows.forEach(([k, val]) => {
                const dt = document.createElement('dt'); dt.textContent = k;
                const dd = document.createElement('dd'); dd.textContent = val;
                dl.append(dt, dd);
            });
            s.append(head, dl); box.append(s);
        });
    }

    // Shrink photos so up to four fit within the 10 MB email limit
    async function shrink(file, n) {
        const url = URL.createObjectURL(file);
        try {
            const img = new Image(); img.src = url; await img.decode();
            const k = Math.min(1, 1600 / Math.max(img.width, img.height));
            const c = document.createElement('canvas'); c.width = img.width * k; c.height = img.height * k;
            c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
            const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.8));
            return new File([blob], `car-photo-${n}.jpg`, { type: 'image/jpeg' });
        } finally { URL.revokeObjectURL(url); }
    }

    $('#picker').addEventListener('change', async e => {
        const chosen = [...e.target.files];
        busy = true; next.disabled = true;
        $('#thumbs').textContent = ''; $('#files').textContent = '';
        let n = 0, failed = 0;
        for (const file of chosen.slice(0, 4)) {
            try {
                const small = await shrink(file, n + 1);
                const input = document.createElement('input'); input.type = 'file'; input.name = 'attachment' + (n + 1);
                const dt = new DataTransfer(); dt.items.add(small); input.files = dt.files;
                $('#files').append(input);
                const img = new Image(); img.alt = 'Your photo ' + (n + 1); img.src = URL.createObjectURL(small);
                $('#thumbs').append(img);
                n++;
            } catch { failed++; }
        }
        $('#photoMsg').textContent = `${n} photo(s) ready.` + (failed ? ` ${failed} couldn't be read. Try a JPG or PNG.` : '') + (chosen.length > 4 ? ' Only the first 4 are included.' : '');
        busy = false; next.disabled = false;
    });

    back.addEventListener('click', () => show(step - 1, true));

    const fingerprint = () => ['Service', 'Vehicle size', 'Make', 'Model', 'Preferred date', 'Preferred time', 'Mobile'].map(n => el(n).value).join('|');

    form.addEventListener('submit', e => {
        if (busy) return e.preventDefault();
        if (step < steps.length - 1) {
            e.preventDefault();
            if (valid(step)) show(step + 1, true);
            return;
        }
        for (let i = 0; i < steps.length - 1; i++) if (!valid(i)) return e.preventDefault();
        if (location.protocol === 'file:') {
            e.preventDefault();
            error.textContent = 'Sending only works once this page is online.';
            return;
        }
        if (store.get('luxxe-sent') === fingerprint()) {
            e.preventDefault();
            error.textContent = "You've already sent this request. To change it, text 0461 594 295.";
            return;
        }
        condition();
        const v = n => el(n).value.trim();
        const link = new URL('reply.html', location.href);
        link.hash = new URLSearchParams({ n: v('Name'), m: v('Mobile'), e: v('email'), s: v('Service') + (addons() ? ' with ' + addons().toLowerCase() : ''), p: price() + (addons() ? ' plus extras' : ''), d: niceDate(v('Preferred date')), t: v('Preferred time') });
        el('Base price').value = price();
        el('Reply to this booking').value = link.href;
        el('_next').value = location.origin + location.pathname + '?sent=1#book';
        el('_subject').value = `Booking request: ${v('Name')}, ${v('Service')}, ${niceDate(v('Preferred date'))}`;
        store.set('luxxe-pending', fingerprint());
        busy = true; next.disabled = true; next.textContent = 'Sending…';
    });

    // Keep answers if the page is refreshed (photos have to be re-added)
    const fields = () => $$('input:not([type=hidden]):not([type=file]), select, textarea', form);
    const save = () => store.set(DRAFT, JSON.stringify(fields().map(f => f.type === 'radio' || f.type === 'checkbox' ? f.checked : f.value)));
    form.addEventListener('input', () => { save(); prices(); });
    form.addEventListener('change', () => { save(); prices(); });
    try {
        const saved = JSON.parse(store.get(DRAFT));
        if (saved) fields().forEach((f, i) => { if (f.type === 'radio' || f.type === 'checkbox') f.checked = saved[i]; else f.value = saved[i]; });
    } catch {}
    showModels();

    // Coming back with the browser's Back button
    addEventListener('pageshow', e => { if (e.persisted) { busy = false; next.disabled = false; show(step); } });

    // Back from sending: show the thank-you message
    if (new URLSearchParams(location.search).has('sent')) {
        const p = store.get('luxxe-pending');
        if (p) store.set('luxxe-sent', p);
        try { ['luxxe-pending', DRAFT, DRAFT + '-step'].forEach(k => sessionStorage.removeItem(k)); } catch {}
        form.reset();
        form.hidden = true; $('.progress').hidden = true; $('#sent').hidden = false;
        history.replaceState(null, '', location.pathname + '#book');
        return;
    }

    prices();
    let start = Number(store.get(DRAFT + '-step')) || 0;
    for (let i = 0; i < start; i++) if (!valid(i)) { start = i; break; }
    show(start);
})();
