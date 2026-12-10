/* auth.js - Phase 4 version. Needs api.js first. Token is kept in sessionStorage (cleared when the tab closes).
   Real security is enforced by the server; hasRole() is only a UI hint. */
const Auth = {
  async login(email, password) {
    const d = await API.call('login', { email, password });
    sessionStorage.setItem('icms_token', d.token);
    sessionStorage.setItem('icms_user', JSON.stringify(d.user));
    sessionStorage.setItem('icms_timeout', String(d.expiresInMinutes || 60));
    return d.user;
  },
  async logout() { try { await API.call('logout'); } catch (e) { /* ignore */ } sessionStorage.clear(); },
  user() { try { return JSON.parse(sessionStorage.getItem('icms_user')); } catch (e) { return null; } },
  timeoutMinutes() { return Number(sessionStorage.getItem('icms_timeout') || 60); },
  isLoggedIn() { return !!sessionStorage.getItem('icms_token'); },
  hasRole(...roles) { const u = this.user(); return !!u && roles.includes(u.Role); }
};
