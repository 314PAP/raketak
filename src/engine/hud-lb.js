export function createLeaderboardUi({ doc, sim, firebaseLb }) {
  const el = (id) => doc.getElementById(id);
  const lbList = el('lb-list');
  const btnLbLocal = el('btn-lb-local');
  const btnLbOnline = el('btn-lb-online');
  const nameInput = el('player-name-input');
  const btnFbSubmit = el('btn-fb-submit');
  const fbStatus = el('fb-status');
  let lbMode = 'local';

  function setStatus(msg, isError = false) {
    if (!fbStatus) return;
    fbStatus.textContent = msg || '';
    fbStatus.classList.toggle('hidden', !msg);
    fbStatus.classList.toggle('err', Boolean(isError));
  }

  function render(rows) {
    if (!lbList) return;
    lbList.innerHTML = '';
    const list = Array.isArray(rows) ? rows : [];
    if (list.length === 0) {
      const empty = doc.createElement('div');
      empty.className = 'lb-empty';
      empty.textContent = lbMode === 'online' ? 'Zatím žádné online výsledky.' : 'Odehráním hry uložíš místní záznam.';
      lbList.appendChild(empty);
      return;
    }
    list.slice(0, 10).forEach((row, idx) => {
      const r = doc.createElement('div');
      r.className = 'lb-row';
      const label = doc.createElement('span');
      const nick = row.name ? `${row.name} · ` : '';
      label.textContent = `${idx + 1}. ${nick}${row.ship || 'Valkýra'} · V${row.wave || 1}`;
      const val = doc.createElement('strong');
      val.textContent = Number(row.score || 0).toLocaleString('cs-CZ');
      r.append(label, val);
      lbList.appendChild(r);
    });
  }

  async function refreshOnline(force = false) {
    if (!firebaseLb) return;
    setStatus('Načítám online Top 10...');
    try {
      const top = await firebaseLb.fetchTopScores(force);
      if (lbMode === 'online') render(top);
      setStatus('');
    } catch {
      if (lbMode === 'online') render([]);
      setStatus('Online žebříček je momentálně nedostupný.', true);
    }
  }

  function setTab(mode) {
    lbMode = mode === 'online' ? 'online' : 'local';
    btnLbLocal?.classList.toggle('active', lbMode === 'local');
    btnLbOnline?.classList.toggle('active', lbMode === 'online');
  }

  btnLbLocal?.addEventListener('click', () => {
    setTab('local');
    setStatus('');
    render(sim.state.leaderboard);
  });

  btnLbOnline?.addEventListener('click', () => {
    setTab('online');
    refreshOnline(false);
  });

  nameInput?.addEventListener('change', () => sim.setPlayerName(nameInput.value));

  btnFbSubmit?.addEventListener('click', async () => {
    if (!firebaseLb) return;
    const rawName = nameInput ? nameInput.value : sim.state.playerName;
    sim.setPlayerName(rawName);
    setStatus('Přihlašuji a ukládám rekord...');
    btnFbSubmit.disabled = true;
    try {
      const res = await firebaseLb.signInAndSubmit({
        name: rawName,
        score: sim.state.score,
        wave: sim.state.wave,
        ship: sim.state.ship?.name || 'Valkýra',
      });
      if (!res?.ok) {
        setStatus(res?.reason || 'Uložení se nezdařilo.', true);
      } else {
        setTab('online');
        render(res.top);
        setStatus('Rekord uložen do Online Top 10!');
      }
    } catch {
      setStatus('Chyba při ukládání do Firebase.', true);
    } finally {
      btnFbSubmit.disabled = false;
    }
  });

  return {
    syncOnGameOver(st) {
      if (nameInput && !nameInput.value && st.playerName) nameInput.value = st.playerName;
      if (lbMode === 'online') refreshOnline(false);
      else render(st.leaderboard);
    },
  };
}
