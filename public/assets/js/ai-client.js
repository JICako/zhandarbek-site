/* Ортақ ЖИ клиенті (тек оқытушы құралдары): «ЖИ арқылы тексеру» (ai-check.js) және «ЖИ арқылы тест құру» (test-assign.js).
   Баптау: portal_aicheck_cfg_v1 — Тапсырмалар → «ЖИ арқылы тексеру» → ⚙ (OpenRouter / Anthropic / OpenAI-үйлесімді / Ollama).
   OpenRouter кілті енгізілмесе, voice-config.js кілті қолданылады. */
(function () {
  'use strict';
  if (window.PortalAI) return;
  const CFG = 'portal_aicheck_cfg_v1';
  const DEF = { openrouter: 'deepseek/deepseek-v3.2', anthropic: 'claude-sonnet-5-5', openai: 'gpt-4o-mini', ollama: 'llama3.1' };
  const read = () => { try { return JSON.parse(localStorage.getItem(CFG)) || {}; } catch (e) { return {}; } };
  const cfg = () => Object.assign({ prov: 'openrouter', key: '', model: '', base: 'https://openrouter.ai/api/v1', ollama: 'http://localhost:11434' }, read());
  const loadVoice = () => window.VOICE_CONFIG ? Promise.resolve(window.VOICE_CONFIG) : new Promise(res => { const s = document.createElement('script'); s.src = 'assets/js/data/voice-config.js'; s.onload = () => res(window.VOICE_CONFIG || null); s.onerror = () => res(null); document.body.appendChild(s); });

  /* messages: [{role:'user', content}], opt: { system, maxTokens, temperature, json, timeout } → мәтін */
  async function call(messages, opt) {
    opt = opt || {};
    const c = cfg(), ctl = new AbortController(), ms = opt.timeout || 90000, timer = setTimeout(() => ctl.abort(), ms);
    const sys = opt.system || '', max = opt.maxTokens || 1500, temp = opt.temperature ?? 0.2;
    try {
      if (c.prov === 'anthropic') {
        if (!c.key) throw new Error('Anthropic API кілті енгізілмеген (Тапсырмалар → ЖИ арқылы тексеру → ⚙)');
        const r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', signal: ctl.signal, headers: { 'content-type': 'application/json', 'x-api-key': c.key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' }, body: JSON.stringify({ model: c.model || DEF.anthropic, max_tokens: max, system: sys, messages }) });
        const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error((j.error && j.error.message) || 'HTTP ' + r.status);
        return (j.content || []).map(x => x.text || '').join('');
      }
      if (c.prov === 'ollama') {
        const r = await fetch(c.ollama.replace(/\/$/, '') + '/api/chat', { method: 'POST', signal: ctl.signal, headers: { 'content-type': 'application/json' }, body: JSON.stringify(Object.assign({ model: c.model || DEF.ollama, stream: false, messages: [{ role: 'system', content: sys }, ...messages] }, opt.json ? { format: 'json' } : {})) });
        const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'HTTP ' + r.status); return (j.message && j.message.content) || '';
      }
      let base = c.base, key = c.key, model = c.model;
      if (c.prov === 'openrouter') { const v = await loadVoice(); base = 'https://openrouter.ai/api/v1'; key = c.key || (v && v.key) || ''; model = c.model || (v && v.model) || DEF.openrouter; }
      if (!key) throw new Error('API кілті жоқ (Тапсырмалар → ЖИ арқылы тексеру → ⚙ баптауда енгізіңіз)');
      const r = await fetch(base.replace(/\/$/, '') + '/chat/completions', { method: 'POST', signal: ctl.signal, headers: { 'content-type': 'application/json', authorization: 'Bearer ' + key, 'X-Title': 'InfoQadam portal' }, body: JSON.stringify({ model: model || DEF.openai, temperature: temp, max_tokens: max, messages: [{ role: 'system', content: sys }, ...messages] }) });
      const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error((j.error && (j.error.message || j.error)) || 'HTTP ' + r.status);
      return ((j.choices || [])[0] || {}).message ? j.choices[0].message.content : '';
    } catch (e) {
      if (e.name === 'AbortError') throw new Error(`ЖИ уақытында жауап бермеді (${Math.round(ms / 1000)} с)`);
      if (e instanceof TypeError) throw new Error('ЖИ қызметіне қосылу мүмкін болмады (интернетті тексеріңіз).');
      throw e;
    } finally { clearTimeout(timer); }
  }
  /* Жауаптан JSON нысанын алу */
  function json(txt) {
    const m = String(txt || '').replace(/```json|```/g, '').match(/\{[\s\S]*\}/);
    if (!m) throw new Error('ЖИ жауабын оқу мүмкін болмады');
    return JSON.parse(m[0]);
  }
  window.PortalAI = { call, json, cfg, DEF };
})();
