/* beneficiaries.js - Phase 5: list, search, register, edit, documents. All permissions are enforced by the server. */
App.register('beneficiaries', (() => {
  const PROVS = ['Sindh', 'Punjab', 'Khyber Pakhtunkhwa', 'Balochistan', 'Gilgit-Baltistan', 'Azad Kashmir', 'Islamabad Capital Territory'];
  const DOCS = ['CNIC Copy', 'Application', 'Medical Report', 'Utility Bill', 'Photo', 'Other'];
  const SOURCES = ['Office', 'Referral', 'Field Visit', 'Phone', 'Other'];
  const MAX_MB = 5;
  let state, data, timer;
  const canEdit = () => Auth.hasRole('Admin', 'Data Entry');
  const canDocs = () => Auth.hasRole('Admin', 'Data Entry', 'Accounts');
  const badge = s => `<span class="badge ${s === 'Active' ? 'b-ok' : 'b-off'}">${esc(s)}</span>`;
  const opts = (arr, sel) => arr.map(x => `<option ${x === sel ? 'selected' : ''}>${esc(x)}</option>`).join('');
  // ---- attachments (shown in Register and Edit, and uploaded right after the record is saved)
  const FTYPES = ['application/pdf', 'image/jpeg', 'image/png'];
  const b64 = fl => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.onerror = () => rej(new Error('Could not read ' + fl.name)); r.readAsDataURL(fl); });
  const attachRow = () => `<div class="att-row" style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-bottom:8px"><select class="aType" style="flex:0 0 190px;border:1.5px solid var(--line);border-radius:10px;padding:8px 10px">${opts(DOCS)}</select><input class="aFile" type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" style="flex:1;min-width:180px"><button type="button" class="btn btn-light btn-sm aDel">Remove</button></div>`;
  const attachBlock = () => `<div class="sec-title"><i data-lucide="paperclip"></i> Attachments (optional)</div><div class="attRows"></div><button type="button" class="btn btn-light btn-sm attAdd"><i data-lucide="plus"></i> Add attachment</button><span class="muted" style="font-size:12px;margin-left:10px">PDF, JPG or PNG, up to ${MAX_MB} MB each. Kept private.</span>`;
  function wireAttach(root) {
    const box = root.querySelector('.attRows');
    box.insertAdjacentHTML('beforeend', attachRow());
    root.querySelector('.attAdd').onclick = () => { box.insertAdjacentHTML('beforeend', attachRow()); };
    box.onclick = e => { const d = e.target.closest('.aDel'); if (d) d.closest('.att-row').remove(); };
  }
  function collectAttach(root) {            // throws BEFORE anything is saved if a file is not acceptable
    const out = [];
    root.querySelectorAll('.att-row').forEach(r => {
      const fl = r.querySelector('.aFile').files[0]; if (!fl) return;
      if (!FTYPES.includes(fl.type)) throw new Error(fl.name + ': only PDF, JPG or PNG files are allowed.');
      if (fl.size > MAX_MB * 1024 * 1024) throw new Error(fl.name + ': larger than ' + MAX_MB + ' MB.');
      out.push({ docType: r.querySelector('.aType').value, file: fl });
    });
    return out;
  }
  async function uploadAll(id, items) {
    const failed = [];
    for (const it of items) {
      try { await API.call('beneficiaries.uploadDocument', { Beneficiary_ID: id, docType: it.docType, fileName: it.file.name, mimeType: it.file.type, base64: await b64(it.file) }); }
      catch (e) { failed.push(it.file.name + ' (' + e.message + ')'); }
    }
    return failed;
  }
  function report(failed, n, what) {
    if (!n) UI.toast(what + '.', 'ok');
    else if (!failed.length) UI.toast(what + ' with ' + n + ' attachment' + (n > 1 ? 's' : '') + '.', 'ok');
    else UI.toast(what + ', but these files were NOT uploaded: ' + failed.join('; ') + '. Open View to try again.', 'err');
  }
  const fmtCnic = v => { const d = String(v).replace(/\D/g, '').slice(0, 13); return d.length > 12 ? d.slice(0, 5) + '-' + d.slice(5, 12) + '-' + d.slice(12) : d.length > 5 ? d.slice(0, 5) + '-' + d.slice(5) : d; };

  async function load() {
    const body = $('#benBody'); body.style.opacity = .5;
    try { data = await API.call('beneficiaries.list', state); drawTable(); }
    catch (e) { App.handleError(e, null); } finally { body.style.opacity = 1; }
  }
  function drawTable() {
    const d = data, pages = Math.max(1, Math.ceil(d.total / d.pageSize));
    const cur = $('#fDist').value; $('#fDist').innerHTML = '<option value="">All districts</option>' + opts(d.districts, state.district);
    $('#benBody').innerHTML = d.rows.map(r => `<tr>
      <td><b>${esc(r.Beneficiary_ID)}</b></td><td><b>${esc(r.Full_Name)}</b>${r.Has_Documents ? ' <i data-lucide="paperclip" title="Has attachments" style="width:14px;height:14px;color:var(--muted)"></i>' : ''}<div class="muted" style="font-size:12px">${esc(r.Father_Husband_Name)}</div></td>
      <td>${esc(r.CNIC)}</td><td>${esc(r.Contact_Number)}</td><td>${esc(r.District)}${r.City ? ', ' + esc(r.City) : ''}</td>
      <td>${esc(r.Family_Size)}</td><td>${badge(r.Status)}</td>
      <td><div class="row-actions"><button class="btn btn-light btn-sm" data-a="view" data-id="${esc(r.Beneficiary_ID)}"><i data-lucide="eye"></i> View</button>
      ${canEdit() ? `<button class="btn btn-light btn-sm" data-a="edit" data-id="${esc(r.Beneficiary_ID)}"><i data-lucide="pencil"></i> Edit</button>` : ''}</div></td></tr>`).join('')
      || '<tr><td colspan="8" class="empty">No beneficiaries found</td></tr>';
    $('#benPager').innerHTML = `<span>${d.total} record(s), page ${d.page} of ${pages}</span>
      <span><button class="btn btn-light btn-sm" id="pPrev" ${d.page <= 1 ? 'disabled' : ''}>Previous</button>
      <button class="btn btn-light btn-sm" id="pNext" ${d.page >= pages ? 'disabled' : ''}>Next</button></span>`;
    $('#pPrev').onclick = () => { state.page--; load(); }; $('#pNext').onclick = () => { state.page++; load(); };
    icons();
  }

  // ---------------- form ----------------
  function form(b) {
    const e = !!b;
    return `<div class="grid2">
      <label class="fld"><span>Full name *</span><input id="bName" value="${esc(b?.Full_Name || '')}" maxlength="100"></label>
      <label class="fld"><span>Father / Husband name *</span><input id="bFather" value="${esc(b?.Father_Husband_Name || '')}" maxlength="100"></label>
      <label class="fld"><span>CNIC * (13 digits)</span><input id="bCnic" inputmode="numeric" placeholder="42101-1234567-1" value="${esc(b?.CNIC || '')}" ${e && !Auth.hasRole('Admin') ? 'readonly' : ''}>
        <div class="hint" id="cnicHint">${e && !Auth.hasRole('Admin') ? 'Only the Admin can change a CNIC.' : ''}</div></label>
      <label class="fld"><span>Contact number</span><input id="bPhone" inputmode="tel" placeholder="03001234567" value="${esc(b?.Contact_Number || '')}"></label>
      <label class="fld"><span>Province *</span><select id="bProv">${opts(PROVS, b?.Province || 'Sindh')}</select></label>
      <label class="fld"><span>District *</span><input id="bDist" value="${esc(b?.District || '')}" maxlength="80"></label>
      <label class="fld"><span>City / Town</span><input id="bCity" value="${esc(b?.City || '')}" maxlength="80"></label>
      <label class="fld"><span>Family size *</span><input id="bFam" type="number" min="1" max="50" value="${esc(b?.Family_Size ?? '')}"></label>
      <label class="fld full"><span>Address</span><textarea id="bAddr" maxlength="300">${esc(b?.Address || '')}</textarea></label>
      <label class="fld"><span>Occupation</span><input id="bOcc" value="${esc(b?.Occupation || '')}" maxlength="100"></label>
      <label class="fld"><span>Monthly income (PKR)</span><input id="bInc" type="number" min="0" value="${esc(b?.Monthly_Income ?? 0)}"></label>
      <label class="fld"><span>Registration date</span><input id="bDate" type="date" max="${new Date().toISOString().slice(0, 10)}" value="${esc(b?.Registration_Date || new Date().toISOString().slice(0, 10))}"></label>
      <label class="fld"><span>Registration source</span><select id="bSrc">${opts(SOURCES, b?.Registration_Source || 'Office')}</select></label>
      ${e ? `<label class="fld"><span>Status</span><select id="bStatus">${opts(['Active', 'Inactive'], b.Status)}</select></label>` : ''}
      <label class="fld full"><span>Remarks</span><textarea id="bRem" maxlength="500">${esc(b?.Remarks || '')}</textarea></label></div>`;
  }
  function collect(isEdit) {
    const o = { Full_Name: $('#bName').value, Father_Husband_Name: $('#bFather').value, Contact_Number: $('#bPhone').value, Province: $('#bProv').value,
      District: $('#bDist').value, City: $('#bCity').value, Address: $('#bAddr').value, Family_Size: Number($('#bFam').value), Occupation: $('#bOcc').value,
      Monthly_Income: Number($('#bInc').value || 0), Registration_Date: $('#bDate').value, Registration_Source: $('#bSrc').value, Remarks: $('#bRem').value };
    if (isEdit) o.Status = $('#bStatus').value;
    return o;
  }
  function wireCnic(exceptId) {
    const i = $('#bCnic'), h = $('#cnicHint'); let t;
    if (i.readOnly) return;
    i.addEventListener('input', () => {
      i.value = fmtCnic(i.value); h.className = 'hint'; h.textContent = ''; clearTimeout(t);
      if (i.value.replace(/\D/g, '').length === 13) t = setTimeout(async () => {
        try { const r = await API.call('beneficiaries.checkCnic', { CNIC: i.value, exceptId });
          if (r.exists) { h.className = 'hint warn'; h.textContent = `Already registered: ${r.Beneficiary_ID} (${r.Full_Name})`; }
          else { h.className = 'hint good'; h.textContent = 'CNIC is available.'; } } catch (e) { /* server re-checks on save */ }
      }, 300);
    });
  }
  function register() {
    const m = UI.modal({ title: 'Register beneficiary', wide: true, okText: 'Register', body: form(null) + attachBlock(), onOk: async api => {
      const p = collect(false); p.CNIC = $('#bCnic').value;
      const items = collectAttach(m.el);                                   // checked first, so nothing is half-saved
      const rec = await API.call('beneficiaries.create', p);
      const failed = await uploadAll(rec.Beneficiary_ID, items);
      api.close(); report(failed, items.length, 'Beneficiary registered'); state.page = 1; await load(); } });
    wireCnic(''); wireAttach(m.el);
  }
  async function edit(id) {
    const b = await API.call('beneficiaries.get', { Beneficiary_ID: id });
    const m = UI.modal({ title: 'Edit ' + b.Beneficiary_ID, wide: true, body: form(b) + attachBlock(), onOk: async api => {
      const p = collect(true); p.Beneficiary_ID = id; if (!$('#bCnic').readOnly && $('#bCnic').value !== b.CNIC) p.CNIC = $('#bCnic').value;
      const items = collectAttach(m.el);
      await API.call('beneficiaries.update', p);
      const failed = await uploadAll(id, items);
      api.close(); report(failed, items.length, 'Saved'); await load(); } });
    wireCnic(id); wireAttach(m.el);
  }

  // ---------------- detail + documents ----------------
  async function view(id) {
    const b = await API.call('beneficiaries.get', { Beneficiary_ID: id });
    const row = (k, v) => `<dt>${k}</dt><dd>${esc(v || '—')}</dd>`;
    const m = UI.modal({ title: `${b.Full_Name} (${b.Beneficiary_ID})`, wide: true, hideFooter: true, body: `
      <dl class="kv">${row('Father / Husband', b.Father_Husband_Name)}${row('CNIC', b.CNIC)}${row('Contact', b.Contact_Number)}
        ${row('Location', [b.City, b.District, b.Province].filter(Boolean).join(', '))}${row('Address', b.Address)}${row('Family size', b.Family_Size)}
        ${row('Occupation', b.Occupation)}${row('Monthly income', 'PKR ' + fmtPKR(b.Monthly_Income))}${row('Registered', b.Registration_Date + ' (' + (b.Registration_Source || '') + ')')}
        ${row('Status', b.Status)}${row('Remarks', b.Remarks)}</dl>
      ${canDocs() ? `<div class="sec-title"><i data-lucide="folder-lock"></i> Private documents</div>
        <div id="docList"><div class="skeleton" style="height:48px"></div></div>
        ${canEdit() ? `<div class="upload-box"><label class="fld"><span>Document type</span><select id="dType">${opts(DOCS)}</select></label>
          <label class="fld"><span>File (PDF, JPG or PNG, max ${MAX_MB} MB)</span><input type="file" id="dFile" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"></label>
          <button class="btn btn-primary" id="dUpload"><i data-lucide="upload"></i> Upload</button></div>` : ''}` : ''}` });
    icons();
    if (!canDocs()) return;
    const loadDocs = async () => {
      try {
        const docs = await API.call('beneficiaries.listDocuments', { Beneficiary_ID: id }, { cache: false });
        $('#docList', m.el).innerHTML = docs.map(d => `<div class="doc-row"><i data-lucide="${d.mimeType === 'application/pdf' ? 'file-text' : 'image'}"></i>
          <span class="nm" title="${esc(d.name)}">${esc(d.name)}</span><span class="muted">${(d.size / 1024).toFixed(0)} KB</span>
          <button class="btn btn-light btn-sm" data-f="${esc(d.id)}">Open</button></div>`).join('') || '<div class="muted" style="font-size:13px;margin-bottom:8px">No documents uploaded yet.</div>';
        icons();
      } catch (e) { $('#docList', m.el).innerHTML = `<div class="form-error">${esc(e.message)}</div>`; }
    };
    $('#docList', m.el).onclick = async e => {
      const btn = e.target.closest('button[data-f]'); if (!btn) return;
      const w = window.open('', '_blank'); btn.disabled = true;                 // open first so the pop-up is not blocked
      try { const d = await API.call('beneficiaries.getDocument', { Beneficiary_ID: id, fileId: btn.dataset.f });
        const bytes = Uint8Array.from(atob(d.base64), c => c.charCodeAt(0));
        const url = URL.createObjectURL(new Blob([bytes], { type: d.mimeType })); if (w) w.location = url; else UI.toast('Allow pop-ups to open documents.', 'err');
      } catch (err) { if (w) w.close(); UI.toast(err.message, 'err'); } finally { btn.disabled = false; }
    };
    const up = $('#dUpload', m.el);
    if (up) up.onclick = async () => {
      const f = $('#dFile', m.el).files[0];
      if (!f) return UI.toast('Choose a file first.', 'err');
      if (f.size > MAX_MB * 1024 * 1024) return UI.toast('File is larger than ' + MAX_MB + ' MB.', 'err');
      if (!['application/pdf', 'image/jpeg', 'image/png'].includes(f.type)) return UI.toast('Only PDF, JPG or PNG allowed.', 'err');
      up.disabled = true;
      try {
        const base64 = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.onerror = rej; r.readAsDataURL(f); });
        await API.call('beneficiaries.uploadDocument', { Beneficiary_ID: id, docType: $('#dType', m.el).value, fileName: f.name, mimeType: f.type, base64 });
        UI.toast('Document uploaded.', 'ok'); $('#dFile', m.el).value = ''; await loadDocs();
      } catch (err) { UI.toast(err.message, 'err'); } finally { up.disabled = false; }
    };
    loadDocs();
  }

  return {
    async render(v) {
      state = { q: '', province: '', district: '', status: '', page: 1, pageSize: 25 };
      v.innerHTML = `<div class="filters">
          <div class="searchbar"><i data-lucide="search"></i><input id="fQ" placeholder="Search name, CNIC, phone, city or ID" autocomplete="off"></div>
          <label class="fld"><span>Province</span><select id="fProv"><option value="">All provinces</option>${opts(PROVS)}</select></label>
          <label class="fld"><span>District</span><select id="fDist"><option value="">All districts</option></select></label>
          <label class="fld"><span>Status</span><select id="fSt"><option value="">All</option><option>Active</option><option>Inactive</option></select></label>
          ${canEdit() ? '<button class="btn btn-primary" id="bAdd"><i data-lucide="user-plus"></i> Register</button>' : ''}</div>
        <div class="table-wrap"><table class="tbl"><thead><tr><th>ID</th><th>Beneficiary</th><th>CNIC</th><th>Contact</th><th>Location</th><th>Family</th><th>Status</th><th>Actions</th></tr></thead>
        <tbody id="benBody"><tr><td colspan="8"><div class="skeleton" style="height:90px"></div></td></tr></tbody></table></div><div class="pager" id="benPager"></div>`;
      icons();
      const apply = () => { state.q = $('#fQ').value; state.province = $('#fProv').value; state.district = $('#fDist').value; state.status = $('#fSt').value; state.page = 1; load(); };
      $('#fQ').oninput = () => { clearTimeout(timer); timer = setTimeout(apply, 350); };
      ['#fProv', '#fDist', '#fSt'].forEach(s => $(s).onchange = apply);
      if ($('#bAdd')) $('#bAdd').onclick = register;
      $('#benBody').onclick = async e => {
        const b = e.target.closest('button[data-a]'); if (!b) return;
        try { b.dataset.a === 'view' ? await view(b.dataset.id) : await edit(b.dataset.id); } catch (err) { App.handleError(err, null); }
      };
      await load();
    },
    refresh() { return load(); },
    destroy() { clearTimeout(timer); }
  };
})());
