/* users.js - Admin panel: create users and set their passwords. Only the Admin can do this (enforced on the server). */
App.register('users', (() => {
  const ROLES = ['Admin', 'Data Entry', 'Accounts', 'Management'];
  let rows = [];
  const badge = s => `<span class="badge ${s === 'Active' ? 'b-ok' : s === 'Locked' ? 'b-lock' : 'b-off'}">${esc(s)}</span>`;
  const me = () => Auth.user();

  function table() {
    $('#usersBody').innerHTML = rows.map(u => `<tr>
      <td><b>${esc(u.Full_Name)}</b><div class="muted" style="font-size:12px">${esc(u.User_ID)}</div></td>
      <td>${esc(u.Email)}</td><td><span class="badge b-role">${esc(u.Role)}</span></td><td>${badge(u.Status)}</td>
      <td class="muted">${esc(u.Last_Login_At || 'Never')}</td>
      <td><div class="row-actions">
        ${u.User_ID !== me().User_ID ? `
        <button class="btn btn-light btn-sm" data-a="pw" data-id="${esc(u.User_ID)}"><i data-lucide="key-round"></i> Set password</button>
        <button class="btn btn-light btn-sm" data-a="role" data-id="${esc(u.User_ID)}"><i data-lucide="pencil"></i> Edit</button>
        <button class="btn btn-light btn-sm" data-a="unlock" data-id="${esc(u.User_ID)}"><i data-lucide="unlock"></i> Unlock</button>
        <button class="btn ${u.Status === 'Active' ? 'btn-danger' : 'btn-light'} btn-sm" data-a="toggle" data-id="${esc(u.User_ID)}">${u.Status === 'Active' ? 'Deactivate' : 'Activate'}</button>`
        : '<span class="muted" style="font-size:12px">This is you</span>'}
      </div></td></tr>`).join('') || '<tr><td colspan="6" class="empty">No users</td></tr>';
    icons();
  }
  async function refresh() { rows = await API.call('users.list'); table(); }

  function userForm(u) {
    return `<label class="fld"><span>Full name</span><input id="uName" value="${esc(u?.Full_Name || '')}"></label>
      ${u ? '' : `<label class="fld"><span>Email (Admins must use Gmail)</span><input id="uEmail" type="email" autocomplete="off"></label>`}
      <label class="fld"><span>Role</span><select id="uRole">${ROLES.map(r => `<option ${u?.Role === r ? 'selected' : ''}>${r}</option>`).join('')}</select></label>
      ${u ? '' : `<label class="fld"><span>Password (min 10 characters, letters + numbers)</span><input id="uPw" type="text" autocomplete="off"></label>`}`;
  }

  function add() {
    UI.modal({ title: 'Add user', okText: 'Create user', body: userForm(null), onOk: async api => {
      await API.call('users.create', { Full_Name: $('#uName').value, Email: $('#uEmail').value, Role: $('#uRole').value, password: $('#uPw').value });
      api.close(); UI.toast('User created. Share the password with them privately.', 'ok'); await refresh(); } });
  }
  function edit(u) {
    UI.modal({ title: 'Edit user', body: userForm(u), onOk: async api => {
      await API.call('users.update', { User_ID: u.User_ID, Full_Name: $('#uName').value, Role: $('#uRole').value });
      api.close(); UI.toast('User updated.', 'ok'); await refresh(); } });
  }
  function setPw(u) {
    UI.modal({ title: 'Set password: ' + u.Full_Name, okText: 'Set password', body: `<label class="fld"><span>New password (min 10 characters, letters + numbers)</span><input id="rPw" type="text" autocomplete="off"></label>
      <p class="muted" style="font-size:12px;margin:0">The user will be signed out of all devices.</p>`, onOk: async api => {
      await API.call('users.resetPassword', { User_ID: u.User_ID, newPassword: $('#rPw').value });
      api.close(); UI.toast('Password set.', 'ok'); } });
  }

  return {
    async render(v) {
      v.innerHTML = `<div class="page-head"><div class="muted" style="font-size:13px">Only the Administrator creates accounts and sets passwords.</div>
        <button class="btn btn-primary" id="uAdd"><i data-lucide="user-plus"></i> Add user</button></div>
        <div class="table-wrap"><table class="tbl"><thead><tr><th>User</th><th>Email</th><th>Role</th><th>Status</th><th>Last login</th><th>Actions</th></tr></thead>
        <tbody id="usersBody"><tr><td colspan="6"><div class="skeleton" style="height:90px"></div></td></tr></tbody></table></div>`;
      icons(); $('#uAdd').onclick = add;
      $('#usersBody').onclick = async e => {
        const b = e.target.closest('button[data-a]'); if (!b) return;
        const u = rows.find(x => x.User_ID === b.dataset.id); if (!u) return;
        try {
          if (b.dataset.a === 'pw') setPw(u);
          else if (b.dataset.a === 'role') edit(u);
          else if (b.dataset.a === 'unlock') { await API.call('users.unlock', { User_ID: u.User_ID }); UI.toast('Unlocked.', 'ok'); }
          else if (b.dataset.a === 'toggle') {
            const to = u.Status === 'Active' ? 'Inactive' : 'Active';
            if (await UI.confirm(`${to === 'Inactive' ? 'Deactivate' : 'Activate'} ${u.Full_Name}?`)) { await API.call('users.update', { User_ID: u.User_ID, Status: to }); await refresh(); }
          }
        } catch (err) { UI.toast(err.message, 'err'); }
      };
      await refresh();
    },
    refresh() { return refresh(); }
  };
})());
